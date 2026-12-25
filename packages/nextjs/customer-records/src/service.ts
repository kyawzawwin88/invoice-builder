import type { CustomerRecord, RecordKind, RecordValues } from "./definition";
import { refused, type Refused } from "./problem";
import type { RecordStore } from "./store";
import { validateValues } from "./validation";

export type OwnsCustomer = (ownerId: string, customerId: string) => Promise<boolean>;
export type SaveResult = { ok: true } | Refused;

/** Ids of this customer's records for every kind a reference field of `kind` points to. */
async function referenceIds(store: RecordStore, ownerId: string, customerId: string, kind: RecordKind) {
  const refKinds = new Set(kind.fields.flatMap((field) => (field.type === "reference" ? [field.refKind] : [])));
  const entries = await Promise.all(
    [...refKinds].map(async (refKind) => [refKind, (await store.list(ownerId, customerId, refKind)).map(({ id }) => id)] as const),
  );
  return Object.fromEntries(entries);
}

/** The records of the kinds an app tracks, for customers the signed-in owner has. */
export function createRecordService(store: RecordStore, kinds: readonly RecordKind[], owns: OwnsCustomer) {
  const find = (kind: string) => kinds.find((candidate) => candidate.kind === kind);

  return {
    /** Every kind's records for one customer; `null` when the owner does not have the customer. */
    async list(ownerId: string, customerId: string): Promise<Record<string, CustomerRecord[]> | null> {
      if (!(await owns(ownerId, customerId))) {
        return null;
      }
      const entries = await Promise.all(
        kinds.map(async ({ kind }) => [kind, await store.list(ownerId, customerId, kind)] as const),
      );
      return Object.fromEntries(entries);
    },

    /** The owner's records of `kind` with `field` set to `value`, across the given customers. */
    listMatching: (...query: Parameters<RecordStore["listMatching"]>) => store.listMatching(...query),

    /** The owner's records of `kind` across the given customers. */
    listAcross: (...query: Parameters<RecordStore["listAcross"]>) => store.listAcross(...query),

    /** Adds a record, or replaces the values of the record `id`. */
    async save(ownerId: string, customerId: string, kindName: string, id: string | null, values: RecordValues): Promise<SaveResult> {
      const kind = find(kindName);
      if (!kind || !(await owns(ownerId, customerId))) {
        return refused({ key: "notYours" });
      }
      const checked = validateValues(kind, values, await referenceIds(store, ownerId, customerId, kind));
      if (!checked.ok) {
        return checked;
      }
      if (id === null) {
        await store.add(ownerId, customerId, kind.kind, checked.values);
        return { ok: true };
      }
      return (await store.update(ownerId, customerId, kind.kind, id, checked.values))
        ? { ok: true }
        : refused({ key: "gone", values: { noun: kind.noun } });
    },

    /** Removes a record and clears every reference to it on the customer's other records. */
    async remove(ownerId: string, customerId: string, kindName: string, id: string): Promise<boolean> {
      const kind = find(kindName);
      if (!kind || !(await owns(ownerId, customerId)) || !(await store.remove(ownerId, customerId, kind.kind, id))) {
        return false;
      }
      for (const other of kinds) {
        for (const field of other.fields) {
          if (field.type === "reference" && field.refKind === kind.kind) {
            await store.clearReference(ownerId, customerId, other.kind, field.name, id);
          }
        }
      }
      return true;
    },
  };
}

export type RecordService = ReturnType<typeof createRecordService>;
