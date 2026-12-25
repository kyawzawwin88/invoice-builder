import { ObjectId } from "mongodb";
import { duplicateWarnings, findDuplicate } from "./duplicates";
import { englishText } from "./problem";
import { FIELD_ERRORS } from "./messages/field-errors";
import { SYNC_ERRORS } from "./messages/sync-errors";
import { toValues } from "./service";
import { mapRecord, SYNC_FIELDS, type ExternalRecord, type Mapping, type SyncValues } from "./sync-mapping";
import type { ProviderAdapter } from "./sync-providers";
import type { SyncDeps } from "./sync-service-types";
import type { Conflict, LinkDoc, RecordError } from "./sync-store";
import type { CustomerDoc } from "./store";
import { EMPTY_VALUES, validateCustomer, type FieldErrors, type FieldValues } from "./validation";

/** A run stores its reasons, so they are English. */
const joined = (errors: FieldErrors): string =>
  Object.values(errors)
    .map((problem) => englishText(FIELD_ERRORS, problem))
    .join("; ");

type Counts = { created: number; updated: number; linked: number; unchanged: number; conflicts: number; failed: number };

/** What one run shares between records. */
interface RunState extends Pick<SyncDeps, "customers" | "store"> {
  ownerId: string;
  provider: ProviderAdapter["id"];
  adapter: ProviderAdapter;
  now: () => Date;
  docs: CustomerDoc[];
  byId: Map<string, CustomerDoc>;
  links: Map<string, LinkDoc>;
  claimed: Set<string>;
  counts: Counts;
  conflicts: Conflict[];
  errors: RecordError[];
}

/** Three-way merge of one field: the provider value, the local value, and the value at the last sync. */
function mergeField(base: string, local: string, remote: string): { next: string; apply: boolean; conflict: boolean } {
  if (remote === base) {
    return { next: base, apply: false, conflict: false };
  }
  if (local === base) {
    return { next: remote, apply: true, conflict: false };
  }
  if (local === remote) {
    return { next: remote, apply: false, conflict: false };
  }
  return { next: base, apply: false, conflict: true };
}

/** Compares a linked record with its customer, field by field. */
function mergeLinked(record: ExternalRecord, link: LinkDoc, local: FieldValues, wanted: SyncValues) {
  const next: SyncValues = { ...link.values };
  const apply: Partial<FieldValues> = {};
  const found: Conflict[] = [];
  for (const field of SYNC_FIELDS) {
    const remote = wanted[field];
    if (remote === undefined) {
      continue;
    }
    const merged = mergeField(link.values[field] ?? local[field], local[field], remote);
    next[field] = merged.next;
    if (merged.apply) {
      apply[field] = remote;
    }
    if (merged.conflict) {
      found.push({
        externalId: record.id,
        customerId: link.customerId,
        customerName: local.name,
        field,
        local: local[field],
        provider: remote,
      });
    }
  }
  return { next, apply, found };
}

/** Writes the provider's changes to a linked customer. Returns a failure message, or null. */
async function applyChanges(state: RunState, link: LinkDoc, local: FieldValues, apply: Partial<FieldValues>) {
  const values = { ...local, ...apply };
  const checked = validateCustomer(values);
  if (!checked.ok) {
    return joined(checked.errors);
  }
  if (!(await state.customers.update(state.ownerId, link.customerId, values, true)).ok) {
    return englishText(SYNC_ERRORS, { key: "notUpdated" });
  }
  state.counts.updated += 1;
  return null;
}

/** Syncs a record that already has a link to a customer. */
async function syncLinked(state: RunState, record: ExternalRecord, link: LinkDoc, doc: CustomerDoc, wanted: SyncValues) {
  const local = toValues(doc);
  const { next, apply, found } = mergeLinked(record, link, local, wanted);
  if (Object.keys(apply).length > 0) {
    const failure = await applyChanges(state, link, local, apply);
    if (failure !== null) {
      return failure;
    }
  } else if (found.length === 0) {
    state.counts.unchanged += 1;
  }
  state.counts.conflicts += found.length;
  state.conflicts.push(...found);
  if (SYNC_FIELDS.some((field) => next[field] !== link.values[field])) {
    await state.store.saveLink({ ...link, values: next, syncedAt: state.now() });
  }
  return null;
}

/** Creates a customer from a record that matches nobody. Returns a failure message, or null. */
async function createFromRecord(state: RunState, record: ExternalRecord, wanted: SyncValues, details: { name: string; billingEmail: string }) {
  const { ownerId, provider } = state;
  const warnings = duplicateWarnings(state.docs, details);
  if (Object.keys(warnings).length > 0) {
    return englishText(SYNC_ERRORS, { key: "alreadySynced", values: { reasons: joined(warnings), provider: state.adapter.label } });
  }
  const values = { ...EMPTY_VALUES, ...wanted };
  const checked = validateCustomer(values);
  if (!checked.ok) {
    return joined(checked.errors);
  }
  const created = await state.customers.create(ownerId, values, true);
  if (!created.ok) {
    return englishText(SYNC_ERRORS, { key: "limitReached" in created ? "limitReached" : "notCreated" });
  }
  const at = state.now();
  state.docs.push({ ...checked.value, _id: new ObjectId(created.id), ownerId, createdAt: at, updatedAt: at });
  state.claimed.add(created.id);
  await state.store.saveLink({ ownerId, provider, externalId: record.id, customerId: created.id, values: wanted, syncedAt: at });
  state.counts.created += 1;
  return null;
}

/** Links a record to an existing customer with the same identity, or creates one. Returns a failure message, or null. */
async function syncUnlinked(state: RunState, record: ExternalRecord, wanted: SyncValues) {
  const details = { name: wanted.name ?? "", billingEmail: wanted.billingEmail ?? "" };
  const match = findDuplicate(
    state.docs.filter((candidate) => !state.claimed.has(candidate._id.toHexString())),
    details,
  );
  if (!match) {
    return createFromRecord(state, record, wanted, details);
  }
  const customerId = match._id.toHexString();
  state.claimed.add(customerId);
  const { ownerId, provider } = state;
  await state.store.saveLink({ ownerId, provider, externalId: record.id, customerId, values: wanted, syncedAt: state.now() });
  state.counts.linked += 1;
  return null;
}

/** The part of a sync that writes customers, links and conflicts. */
export function createRecordImporter({
  customers,
  customerStore,
  store,
  now,
}: Pick<SyncDeps, "customers" | "customerStore" | "store"> & { now: () => Date }) {
  /** Runs every record of one provider against the owner's customers. */
  return async function importRecords(
    ownerId: string,
    adapter: ProviderAdapter,
    mapping: Mapping,
    records: readonly ExternalRecord[],
  ) {
    const provider = adapter.id;
    const docs: CustomerDoc[] = await customerStore.listOwned(ownerId);
    const links = new Map((await store.listLinks(ownerId, provider)).map((link) => [link.externalId, link]));
    const state: RunState = {
      customers,
      store,
      now,
      ownerId,
      provider,
      adapter,
      docs,
      byId: new Map(docs.map((doc) => [doc._id.toHexString(), doc])),
      links,
      claimed: new Set([...links.values()].map((link) => link.customerId)),
      counts: { created: 0, updated: 0, linked: 0, unchanged: 0, conflicts: 0, failed: 0 },
      conflicts: [],
      errors: [],
    };

    for (const record of records) {
      const wanted = mapRecord(record, mapping);
      const link = state.links.get(record.id);
      const doc = link ? state.byId.get(link.customerId) : undefined;
      const failure = link && doc ? await syncLinked(state, record, link, doc, wanted) : await syncUnlinked(state, record, wanted);
      if (failure !== null) {
        state.errors.push({ externalId: record.id, name: wanted.name || record.id, message: failure });
      }
    }
    state.counts.failed = state.errors.length;
    return { counts: state.counts, conflicts: state.conflicts, errors: state.errors };
  };
}
