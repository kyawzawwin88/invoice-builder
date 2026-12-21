"use client";

import { ListDetail } from "@invoice-builder/nextjs-app-shell";
import { useRouter } from "next/navigation";
import type { TextFormState } from "./actions";
import { formatDate } from "./list";
import type { Note } from "./notes-tags";
import { TextForm } from "./text-form";

interface NotesSectionProps {
  notes: readonly Note[];
  saveAction: (state: TextFormState, formData: FormData) => Promise<TextFormState>;
  removeAction: (noteId: string) => Promise<void>;
  /** Set when a removal was refused because the customer changed meanwhile. */
  removeConflict?: boolean;
}

function NoteRow({ note }: Readonly<{ note: Note }>) {
  return (
    <>
      <span className="ib-list-detail-clamp">{note.text}</span>
      <small>
        Added {formatDate(note.createdAt)}
        {note.updatedAt.getTime() === note.createdAt.getTime() ? "" : `, edited ${formatDate(note.updatedAt)}`}
      </small>
    </>
  );
}

/** The customer's internal notes, beside one form that edits the selected note or adds a new one. */
export function NotesSection({
  notes,
  saveAction,
  removeAction,
  removeConflict,
}: Readonly<NotesSectionProps>) {
  const router = useRouter();

  /** The server treats it as a new note, so it gets a new date. */
  async function restore(note: Note) {
    const formData = new FormData();
    formData.set("text", note.text);
    const result = await saveAction(undefined, formData);
    router.refresh();
    return result?.error;
  }

  return (
    <section aria-labelledby="customer-notes">
      <h2 id="customer-notes">Notes</h2>
      <p>Internal only. Notes never appear on invoices or emails.</p>
      {removeConflict ? (
        <p role="alert">The customer changed while you were editing. Try again.</p>
      ) : null}
      <ListDetail
        tab="notes"
        param="note"
        label="Notes"
        items={notes}
        empty="No notes yet."
        newLabel="New note"
        renderItem={(note) => <NoteRow note={note} />}
        removeAction={removeAction}
        restore={restore}
        nameOf={() => "Note"}
        titleOf={(note) => (note ? "Edit note" : "Add note")}
        valuesOf={(note) => ({ text: note?.text ?? "" })}
      >
        {(note) => (
          <TextForm
            action={saveAction}
            name="text"
            label="Note"
            initial={note?.text ?? ""}
            idPrefix={note ? `note-${note.id}` : "new-note"}
            submitLabel={note ? "Save note" : "Add note"}
            savedLabel={note ? "Note saved" : "Note added"}
            multiline
            hiddenId={note ? { name: "noteId", value: note.id } : undefined}
            onSaved={router.refresh}
          />
        )}
      </ListDetail>
    </section>
  );
}
