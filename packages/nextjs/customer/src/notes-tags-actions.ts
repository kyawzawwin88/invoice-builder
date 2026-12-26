import type { createAuth } from "@invoice-builder/nextjs-auth";
import { notFound, redirect } from "next/navigation";
import type { GetCustomerService, TextFormState } from "./action-types";
import type { Wording } from "./action-wording";
import { readTextField } from "./notes-tags";
import type { TextResult } from "./service";

/** Where a removal goes: back to the page, or back with a notice when the customer changed meanwhile. */
function afterRemoval(result: TextResult, customerId: string, notice: "notes" | "tags"): never {
  if (result.ok) {
    return redirect(`/customers/${customerId}`);
  }
  return "notFound" in result ? notFound() : redirect(`/customers/${customerId}?${notice}=conflict`);
}

/** Saving and removing a customer's internal notes and tags. */
export function createNotesTagsActions(
  auth: ReturnType<typeof createAuth>,
  getService: GetCustomerService,
  { textState }: Wording,
) {
  /** Adds a note, or edits the one in the `noteId` field. */
  async function saveNote(
    customerId: string,
    _state: TextFormState,
    formData: FormData,
  ): Promise<TextFormState> {
    const user = await auth.requireSession();
    const text = readTextField(formData, "text");
    const noteId = readTextField(formData, "noteId");
    const result = await (
      await getService()
    ).saveNote(user.userId, customerId, noteId || null, text);
    return textState(result, text, !noteId);
  }

  async function removeNote(customerId: string, noteId: string): Promise<never> {
    const user = await auth.requireSession();
    return afterRemoval(
      await (await getService()).removeNote(user.userId, customerId, noteId),
      customerId,
      "notes",
    );
  }

  async function addTag(
    customerId: string,
    _state: TextFormState,
    formData: FormData,
  ): Promise<TextFormState> {
    const user = await auth.requireSession();
    const tag = readTextField(formData, "tag");
    return textState(await (await getService()).addTag(user.userId, customerId, tag), tag, true);
  }

  async function removeTag(customerId: string, tag: string): Promise<never> {
    const user = await auth.requireSession();
    return afterRemoval(
      await (await getService()).removeTag(user.userId, customerId, tag),
      customerId,
      "tags",
    );
  }

  return { saveNote, removeNote, addTag, removeTag };
}
