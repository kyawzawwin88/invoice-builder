import type { TextFormState } from "./actions";
import { formatDate } from "./list";
import type { Note } from "./notes-tags";
import { TextForm } from "./text-form";
import { GlassButton } from "@invoice-builder/nextjs-app-shell";

interface NotesSectionProps {
  notes: readonly Note[];
  saveAction: (state: TextFormState, formData: FormData) => Promise<TextFormState>;
  removeAction: (noteId: string) => Promise<void>;
  /** Set when a removal was refused because the customer changed meanwhile. */
  removeConflict?: boolean;
}

/** Presentational: the customer's internal notes with edit and remove controls, and a form to add one. */
export function NotesSection({
  notes,
  saveAction,
  removeAction,
  removeConflict,
}: Readonly<NotesSectionProps>) {
  return (
    <section aria-labelledby="customer-notes">
      <h2 id="customer-notes">Notes</h2>
      <p>Internal only. Notes never appear on invoices or emails.</p>
      {removeConflict ? (
        <p role="alert">The customer changed while you were editing. Try again.</p>
      ) : null}
      {notes.length === 0 ? (
        <p>No notes yet.</p>
      ) : (
        <ul>
          {notes.map((note) => (
            <li key={note.id}>
              <p>{note.text}</p>
              <p>
                Added {formatDate(note.createdAt)}
                {note.updatedAt.getTime() === note.createdAt.getTime()
                  ? ""
                  : `, edited ${formatDate(note.updatedAt)}`}
              </p>
              <details>
                <summary>Edit note</summary>
                <TextForm
                  action={saveAction}
                  name="text"
                  label="Note"
                  initial={note.text}
                  idPrefix={`note-${note.id}`}
                  submitLabel="Save note"
                  savedLabel="Note saved"
                  multiline
                  hiddenId={{ name: "noteId", value: note.id }}
                />
              </details>
              <form action={removeAction.bind(null, note.id)}>
                <GlassButton type="submit" variant="danger" aria-label={`Remove note: ${note.text.slice(0, 40)}`}>
                  Remove
                </GlassButton>
              </form>
            </li>
          ))}
        </ul>
      )}
      <h3>Add note</h3>
      <TextForm
        action={saveAction}
        name="text"
        label="Note"
        initial=""
        idPrefix="new-note"
        submitLabel="Add note"
        savedLabel="Note added"
        multiline
      />
    </section>
  );
}
