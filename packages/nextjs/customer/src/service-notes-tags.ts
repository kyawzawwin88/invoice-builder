import { ObjectId } from "mongodb";
import { hasTag, sameTag, validateNote, validateTag, type TextProblem } from "./notes-tags";
import type { CustomerService } from "./service-types";
import type { CustomerStore } from "./store";

const TEXT_CONFLICT = { key: "conflict" } satisfies TextProblem;

type NotesMethods = Pick<CustomerService, "getNotesAndTags" | "saveNote" | "removeNote">;
type TagMethods = Pick<CustomerService, "addTag" | "removeTag">;

function createNotesMethods(store: CustomerStore, now: () => Date): NotesMethods {
  return {
    async getNotesAndTags(ownerId, id) {
      const doc = await store.findOwned(id, ownerId);
      return doc ? { notes: doc.notes ?? [], tags: doc.tags ?? [] } : null;
    },

    async saveNote(ownerId, id, noteId, text) {
      const checked = validateNote(text);
      if (!checked.ok) {
        return checked;
      }
      const doc = await store.findOwned(id, ownerId);
      const current = doc?.notes ?? [];
      if (!doc || (noteId !== null && !current.some((note) => note.id === noteId))) {
        return { ok: false, notFound: true };
      }
      const at = now();
      const notes =
        noteId === null
          ? [...current, { id: new ObjectId().toHexString(), text: checked.value, createdAt: at, updatedAt: at }]
          : current.map((note) =>
              note.id === noteId ? { ...note, text: checked.value, updatedAt: at } : note,
            );
      return (await store.setNotesOwned(id, ownerId, notes, doc.updatedAt, at))
        ? { ok: true }
        : { ok: false, error: TEXT_CONFLICT };
    },

    async removeNote(ownerId, id, noteId) {
      const doc = await store.findOwned(id, ownerId);
      const current = doc?.notes ?? [];
      if (!doc || !current.some((note) => note.id === noteId)) {
        return { ok: false, notFound: true };
      }
      const notes = current.filter((note) => note.id !== noteId);
      return (await store.setNotesOwned(id, ownerId, notes, doc.updatedAt, now()))
        ? { ok: true }
        : { ok: false, error: TEXT_CONFLICT };
    },
  };
}

function createTagMethods(store: CustomerStore, now: () => Date): TagMethods {
  return {
    async addTag(ownerId, id, raw) {
      const checked = validateTag(raw);
      if (!checked.ok) {
        return checked;
      }
      const doc = await store.findOwned(id, ownerId);
      if (!doc) {
        return { ok: false, notFound: true };
      }
      if (hasTag(doc.tags, checked.value)) {
        return { ok: false, error: { key: "duplicateTag" } };
      }
      const tags = [...(doc.tags ?? []), checked.value];
      return (await store.setTagsOwned(id, ownerId, tags, doc.updatedAt, now()))
        ? { ok: true }
        : { ok: false, error: TEXT_CONFLICT };
    },

    async removeTag(ownerId, id, tag) {
      const doc = await store.findOwned(id, ownerId);
      const current = doc?.tags ?? [];
      if (!doc || !hasTag(current, tag)) {
        return { ok: false, notFound: true };
      }
      const tags = current.filter((candidate) => !sameTag(candidate, tag));
      return (await store.setTagsOwned(id, ownerId, tags, doc.updatedAt, now()))
        ? { ok: true }
        : { ok: false, error: TEXT_CONFLICT };
    },
  };
}

/** The customer service methods that read and change a customer's internal notes and tags. */
export function createNotesTagsMethods(store: CustomerStore, now: () => Date): NotesMethods & TagMethods {
  return { ...createNotesMethods(store, now), ...createTagMethods(store, now) };
}
