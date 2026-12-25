"use client";

import { ListDetail } from "@invoice-builder/nextjs-app-shell";
import { formatDate, translator } from "@invoice-builder/nextjs-app-shell/i18n";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { useRouter } from "next/navigation";
import type { TextFormState } from "./actions";
import { localizeMessage } from "./localize";
import { NOTES_TEXT } from "./messages/notes";
import { TEXT_ERRORS } from "./messages/text-errors";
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
  const t = useMessages(NOTES_TEXT);
  const { language } = useLocale();
  return (
    <>
      <span className="ib-list-detail-clamp">{note.text}</span>
      <small>
        {t("addedOn", { date: formatDate(note.createdAt, language) })}
        {note.updatedAt.getTime() === note.createdAt.getTime() ? "" : t("editedOn", { date: formatDate(note.updatedAt, language) })}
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
  const locale = useLocale();
  const t = useMessages(NOTES_TEXT);

  /** The server treats it as a new note, so it gets a new date. */
  async function restore(note: Note) {
    const formData = new FormData();
    formData.set("text", note.text);
    const result = await saveAction(undefined, formData);
    router.refresh();
    return result?.error && localizeMessage(TEXT_ERRORS, result.error, locale);
  }

  return (
    <section aria-labelledby="customer-notes">
      <h2 id="customer-notes">{t("title")}</h2>
      <p>{t("internal")}</p>
      {removeConflict ? (
        <p role="alert">{translator(TEXT_ERRORS, locale)("conflict")}</p>
      ) : null}
      <ListDetail
        tab="notes"
        param="note"
        label={t("title")}
        items={notes}
        empty={t("empty")}
        newLabel={t("newNote")}
        renderItem={(note) => <NoteRow note={note} />}
        removeAction={removeAction}
        restore={restore}
        nameOf={() => t("note")}
        titleOf={(note) => t(note ? "edit" : "add")}
        valuesOf={(note) => ({ text: note?.text ?? "" })}
      >
        {(note) => (
          <TextForm
            action={saveAction}
            name="text"
            label={t("note")}
            initial={note?.text ?? ""}
            idPrefix={note ? `note-${note.id}` : "new-note"}
            submitLabel={t(note ? "save" : "add")}
            savedLabel={t(note ? "saved" : "added")}
            multiline
            hiddenId={note ? { name: "noteId", value: note.id } : undefined}
            onSaved={router.refresh}
          />
        )}
      </ListDetail>
    </section>
  );
}
