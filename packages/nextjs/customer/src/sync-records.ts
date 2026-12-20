import { ObjectId } from "mongodb";
import { duplicateWarnings, findDuplicate } from "./duplicates";
import { toValues } from "./service";
import { mapRecord, SYNC_FIELDS, type ExternalRecord, type Mapping, type SyncValues } from "./sync-mapping";
import type { ProviderAdapter } from "./sync-providers";
import type { SyncDeps } from "./sync-service-types";
import type { Conflict, RecordError } from "./sync-store";
import type { CustomerDoc } from "./store";
import { EMPTY_VALUES, validateCustomer, type FieldValues } from "./validation";

const joined = (errors: Record<string, string>): string => Object.values(errors).join("; ");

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
    const byId = new Map(docs.map((doc) => [doc._id.toHexString(), doc]));
    const links = new Map((await store.listLinks(ownerId, provider)).map((link) => [link.externalId, link]));
    const claimed = new Set([...links.values()].map((link) => link.customerId));
    const counts = { created: 0, updated: 0, linked: 0, unchanged: 0, conflicts: 0, failed: 0 };
    const conflicts: Conflict[] = [];
    const errors: RecordError[] = [];

    for (const record of records) {
      const wanted = mapRecord(record, mapping);
      const at = now();
      const fail = (message: string) => errors.push({ externalId: record.id, name: wanted.name || record.id, message });
      const link = links.get(record.id);
      const doc = link ? byId.get(link.customerId) : undefined;

      if (link && doc) {
        const local = toValues(doc);
        const next: SyncValues = { ...link.values };
        const apply: Partial<FieldValues> = {};
        const found: Conflict[] = [];
        for (const field of SYNC_FIELDS) {
          const remote = wanted[field];
          if (remote === undefined) {
            continue;
          }
          const base = link.values[field] ?? local[field];
          if (remote === base) {
            next[field] = base;
          } else if (local[field] === base) {
            apply[field] = next[field] = remote;
          } else if (local[field] === remote) {
            next[field] = remote;
          } else {
            next[field] = base;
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
        if (Object.keys(apply).length > 0) {
          const values = { ...local, ...apply };
          const checked = validateCustomer(values);
          if (!checked.ok) {
            fail(joined(checked.errors));
            continue;
          }
          if (!(await customers.update(ownerId, link.customerId, values, true)).ok) {
            fail("The customer could not be updated.");
            continue;
          }
          counts.updated += 1;
        } else if (found.length === 0) {
          counts.unchanged += 1;
        }
        counts.conflicts += found.length;
        conflicts.push(...found);
        if (SYNC_FIELDS.some((field) => next[field] !== link.values[field])) {
          await store.saveLink({ ...link, values: next, syncedAt: at });
        }
        continue;
      }

      const details = { name: wanted.name ?? "", billingEmail: wanted.billingEmail ?? "" };
      const match = findDuplicate(
        docs.filter((candidate) => !claimed.has(candidate._id.toHexString())),
        details,
      );
      if (match) {
        const customerId = match._id.toHexString();
        claimed.add(customerId);
        await store.saveLink({ ownerId, provider, externalId: record.id, customerId, values: wanted, syncedAt: at });
        counts.linked += 1;
        continue;
      }
      const warnings = duplicateWarnings(docs, details);
      if (Object.keys(warnings).length > 0) {
        fail(`${joined(warnings)}. It was already synced from another ${adapter.label} record.`);
        continue;
      }
      const values = { ...EMPTY_VALUES, ...wanted };
      const checked = validateCustomer(values);
      if (!checked.ok) {
        fail(joined(checked.errors));
        continue;
      }
      const created = await customers.create(ownerId, values, true);
      if (!created.ok) {
        fail("limitReached" in created ? "The active customer limit for your plan was reached." : "The customer could not be created.");
        continue;
      }
      docs.push({ ...checked.value, _id: new ObjectId(created.id), ownerId, createdAt: at, updatedAt: at });
      claimed.add(created.id);
      await store.saveLink({ ownerId, provider, externalId: record.id, customerId: created.id, values: wanted, syncedAt: at });
      counts.created += 1;
    }
    counts.failed = errors.length;
    return { counts, conflicts, errors };
  };
}
