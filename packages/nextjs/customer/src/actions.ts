import type { Catalog, Term } from "@invoice-builder/nextjs-app-shell/i18n";
import { getLanguage } from "@invoice-builder/nextjs-app-shell/i18n/server";
import { createAuth } from "@invoice-builder/nextjs-auth";
import { refresh } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { readContactFields, type ContactMessages, type ContactValues } from "./contacts";
import { readTextField } from "./notes-tags";
import type { CustomerLimit } from "./plan";
import { CONTACT_ERRORS } from "./messages/contact-errors";
import { FIELD_ERRORS } from "./messages/field-errors";
import { TEXT_ERRORS } from "./messages/text-errors";
import { problemText, type Problem } from "./problem";
import type { CustomerOption, CustomerService, TextResult } from "./service";
import { createCsvImportActions, type GetCsvJobService, type ImportState } from "./csv-import-actions";
import { EMPTY_VALUES, readConfirmed, readFields, type FieldErrors, type FieldMessages, type FieldValues } from "./validation";

/**
 * `values` echoes the submitted fields so the form keeps them; `saved` marks a successful edit;
 * `created` carries a customer added in place, without leaving the page.
 */
export type CustomerFormState =
  | {
      errors?: FieldMessages;
      warnings?: FieldMessages;
      values: FieldValues;
      saved?: boolean;
      created?: CustomerOption;
      /** Set when the plan has no room for another active customer; shown as an upgrade prompt. */
      limitReached?: CustomerLimit;
    }
  | undefined;

/** `saved` marks a contact that was added or changed; `values` echoes a rejected form. */
export type ContactFormState =
  | { errors?: ContactMessages; values: ContactValues; saved?: boolean }
  | undefined;

/** A note or tag form: `error` sits beside the field, `value` echoes what was typed, `saved` marks success. */
export type TextFormState = { error?: string; value: string; saved?: boolean } | undefined;

export type { GetCsvJobService, ImportState };

type English = Readonly<Record<string, string>>;

/** Puts what the service returns into the reader's language. */
function createWording(term: Term) {
  async function shown<E extends English>(catalog: Catalog<E>, problem: Problem<E>) {
    return problemText(catalog, problem, { language: await getLanguage(), term });
  }

  async function shownAll<E extends English, F extends string>(catalog: Catalog<E>, errors: Partial<Record<F, Problem<E>>>) {
    const locale = { language: await getLanguage(), term };
    const entries = Object.entries(errors) as [F, Problem<E>][];
    return Object.fromEntries(entries.map(([field, problem]) => [field, problemText(catalog, problem, locale)])) as Partial<
      Record<F, string>
    >;
  }

  /** Shows validation errors, or the duplicate warnings with the confirm step, beside the entered values. */
  async function failure(
    result: { errors: FieldErrors } | { warnings: FieldErrors } | { limitReached: CustomerLimit },
    values: FieldValues,
  ): Promise<CustomerFormState> {
    if ("limitReached" in result) {
      return { limitReached: result.limitReached, values };
    }
    return "errors" in result
      ? { errors: await shownAll(FIELD_ERRORS, result.errors), values }
      : { warnings: await shownAll(FIELD_ERRORS, result.warnings), values };
  }

  /** Shared by notes and tags: stay on the page with the result, or leave it when the customer is gone. */
  async function textState(result: TextResult, value: string, clear: boolean): Promise<TextFormState> {
    if (result.ok) {
      return { value: clear ? "" : value, saved: true };
    }
    return "notFound" in result ? notFound() : { error: await shown(TEXT_ERRORS, result.error), value };
  }

  return { shownAll, failure, textState };
}

/** Where a removal goes: back to the page, or back with a notice when the customer changed meanwhile. */
function afterRemoval(result: TextResult, customerId: string, notice: "notes" | "tags"): never {
  if (result.ok) {
    return redirect(`/customers/${customerId}`);
  }
  return "notFound" in result ? notFound() : redirect(`/customers/${customerId}?${notice}=conflict`);
}

/** Gets the app's customer service; the actions never know which app they serve. */
export type GetCustomerService = () => Promise<CustomerService>;

/**
 * Plain functions, not server actions: each app re-exports them from its own `"use server"`
 * module so Next.js sees them as actions of that app.
 */
export function createCustomerActions(
  getService: GetCustomerService,
  getCsvJobs: GetCsvJobService,
  term: Term = "customer",
) {
  const auth = createAuth();
  const { shownAll, failure, textState } = createWording(term);

  async function createCustomer(
    _state: CustomerFormState,
    formData: FormData,
  ): Promise<CustomerFormState> {
    const user = await auth.requireSession();
    const values = readFields(formData);
    const result = await (await getService()).create(user.userId, values, readConfirmed(formData));
    if (!result.ok) {
      return failure(result, values);
    }
    redirect(`/customers/${result.id}`);
  }

  /** Same service and rules as `createCustomer`, but it stays on the page and reports the new customer. */
  async function addCustomerInline(
    _state: CustomerFormState,
    formData: FormData,
  ): Promise<CustomerFormState> {
    const user = await auth.requireSession();
    const values = readFields(formData);
    const result = await (await getService()).create(user.userId, values, readConfirmed(formData));
    if (!result.ok) {
      return failure(result, values);
    }
    return { values: EMPTY_VALUES, created: result.customer };
  }

  async function setArchived(id: string, archived: boolean): Promise<never> {
    const user = await auth.requireSession();
    const service = await getService();
    if (archived) {
      return (await service.archive(user.userId, id)) ? redirect(`/customers/${id}`) : notFound();
    }
    const result = await service.unarchive(user.userId, id);
    if (result.ok) {
      return redirect(`/customers/${id}`);
    }
    return "notFound" in result ? notFound() : redirect(`/customers/${id}?limit=reached`);
  }

  async function archiveCustomer(id: string): Promise<never> {
    return setArchived(id, true);
  }

  async function unarchiveCustomer(id: string): Promise<never> {
    return setArchived(id, false);
  }

  async function updateCustomer(
    id: string,
    _state: CustomerFormState,
    formData: FormData,
  ): Promise<CustomerFormState> {
    const user = await auth.requireSession();
    const values = readFields(formData);
    const result = await (await getService()).update(user.userId, id, values, readConfirmed(formData));
    if (result.ok) {
      refresh();
      return { values, saved: true };
    }
    if ("notFound" in result) {
      notFound();
    }
    return failure(result, values);
  }

  /** Adds a contact, or edits the one in the `contactId` field, then stays on the customer page. */
  async function saveContact(
    customerId: string,
    _state: ContactFormState,
    formData: FormData,
  ): Promise<ContactFormState> {
    const user = await auth.requireSession();
    const values = readContactFields(formData);
    const posted = formData.get("contactId");
    const contactId = typeof posted === "string" && posted !== "" ? posted : null;
    const result = await (
      await getService()
    ).saveContact(user.userId, customerId, contactId, values);
    if (result.ok) {
      return { values: contactId ? values : readContactFields(new FormData()), saved: true };
    }
    if ("notFound" in result) {
      notFound();
    }
    return { errors: await shownAll(CONTACT_ERRORS, result.errors), values };
  }

  async function removeContact(customerId: string, contactId: string): Promise<never> {
    const user = await auth.requireSession();
    const result = await (await getService()).removeContact(user.userId, customerId, contactId);
    if (result.ok) {
      return redirect(`/customers/${customerId}`);
    }
    return "notFound" in result ? notFound() : redirect(`/customers/${customerId}?contacts=refused`);
  }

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

  return {
    ...createCsvImportActions(getCsvJobs, term),
    createCustomer,
    addCustomerInline,
    archiveCustomer,
    unarchiveCustomer,
    updateCustomer,
    saveContact,
    removeContact,
    saveNote,
    removeNote,
    addTag,
    removeTag,
  };
}

export type CustomerActions = ReturnType<typeof createCustomerActions>;
