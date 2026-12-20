import { createAuth } from "@invoice-builder/nextjs-auth";
import { notFound, redirect } from "next/navigation";
import type { CsvJobService, CsvJobView } from "./csv-job-service";
import { readContactFields, type ContactErrors, type ContactValues } from "./contacts";
import { readTextField } from "./notes-tags";
import type { CustomerLimit } from "./plan";
import type { CustomerOption, CustomerService, TextResult } from "./service";
import { readImportFile, readMapping, suggestMapping, type Mapping } from "./import";
import { EMPTY_VALUES, LABELS, readConfirmed, readFields, type FieldErrors, type FieldValues } from "./validation";

/**
 * `values` echoes the submitted fields so the form keeps them; `saved` marks a successful edit;
 * `created` carries a customer added in place, without leaving the page.
 */
export type CustomerFormState =
  | {
      errors?: FieldErrors;
      warnings?: FieldErrors;
      values: FieldValues;
      saved?: boolean;
      created?: CustomerOption;
      /** Set when the plan has no room for another active customer; shown as an upgrade prompt. */
      limitReached?: CustomerLimit;
    }
  | undefined;

/** `saved` marks a contact that was added or changed; `values` echoes a rejected form. */
export type ContactFormState =
  | { errors?: ContactErrors; values: ContactValues; saved?: boolean }
  | undefined;

/** A note or tag form: `error` sits beside the field, `value` echoes what was typed, `saved` marks success. */
export type TextFormState = { error?: string; value: string; saved?: boolean } | undefined;

/** Where the CSV import stands; the file text travels in `csv` so no step trusts an earlier one. */
export type ImportState =
  | { step: "upload"; error: string }
  | { step: "map"; csv: string; headers: string[]; mapping: Mapping; error?: string }
  | { step: "job"; jobId: string }
  | undefined;

/** Shows validation errors, or the duplicate warnings with the confirm step, beside the entered values. */
function failure(
  result: { errors: FieldErrors } | { warnings: FieldErrors } | { limitReached: CustomerLimit },
  values: FieldValues,
): CustomerFormState {
  if ("limitReached" in result) {
    return { limitReached: result.limitReached, values };
  }
  return "errors" in result
    ? { errors: result.errors, values }
    : { warnings: result.warnings, values };
}

/** Gets the app's customer service; the actions never know which app they serve. */
export type GetCustomerService = () => Promise<CustomerService>;
export type GetCsvJobService = () => Promise<CsvJobService>;

/**
 * Plain functions, not server actions: each app re-exports them from its own `"use server"`
 * module so Next.js sees them as actions of that app.
 */
export function createCustomerActions(getService: GetCustomerService, getCsvJobs: GetCsvJobService) {
  const auth = createAuth();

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
    redirect(`/customers/${result.id}/edit`);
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
    const contactId = formData.get("contactId");
    const result = await (
      await getService()
    ).saveContact(user.userId, customerId, contactId ? String(contactId) : null, values);
    if (result.ok) {
      return { values: contactId ? values : readContactFields(new FormData()), saved: true };
    }
    if ("notFound" in result) {
      notFound();
    }
    return { errors: result.errors, values };
  }

  async function removeContact(customerId: string, contactId: string): Promise<never> {
    const user = await auth.requireSession();
    const result = await (await getService()).removeContact(user.userId, customerId, contactId);
    if (result.ok) {
      return redirect(`/customers/${customerId}`);
    }
    return "notFound" in result ? notFound() : redirect(`/customers/${customerId}?contacts=refused`);
  }

  /** Shared by notes and tags: stay on the page with the result, or leave it when the customer is gone. */
  function textState(result: TextResult, value: string, clear: boolean): TextFormState {
    if (result.ok) {
      return { value: clear ? "" : value, saved: true };
    }
    return "notFound" in result ? notFound() : { error: result.error, value };
  }

  /** Where a removal goes: back to the page, or back with a notice when the customer changed meanwhile. */
  function afterRemoval(result: TextResult, customerId: string, notice: "notes" | "tags"): never {
    if (result.ok) {
      return redirect(`/customers/${customerId}`);
    }
    return "notFound" in result ? notFound() : redirect(`/customers/${customerId}?${notice}=conflict`);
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

  /**
   * Upload and map the columns here; the import itself is handed to the worker as a background job,
   * which applies the same service rules as `createCustomer` to every row.
   */
  async function importCustomers(_state: ImportState, formData: FormData): Promise<ImportState> {
    const user = await auth.requireSession();
    const step = formData.get("step");
    const upload = formData.get("file");
    const posted = formData.get("csv");
    if (step === "upload" && (!(upload instanceof File) || upload.size === 0)) {
      return { step: "upload", error: "Choose a CSV file to import." };
    }
    const csv = upload instanceof File && step === "upload" ? await upload.text() : String(posted ?? "");
    const parsed = readImportFile(csv);
    if (!parsed.ok) {
      return { step: "upload", error: parsed.error };
    }
    const { headers } = parsed;
    if (step === "upload") {
      return { step: "map", csv, headers, mapping: suggestMapping(headers, LABELS) };
    }
    const mapping = readMapping(formData, headers.length);
    if (!mapping) {
      const error = "Map each customer field to one column only.";
      return { step: "map", csv, headers, mapping: suggestMapping(headers, LABELS), error };
    }
    const started = await (await getCsvJobs()).startImport(user.userId, csv, mapping);
    return started.ok
      ? { step: "job", jobId: started.jobId }
      : { step: "map", csv, headers, mapping, error: started.error };
  }

  /** The state of one of the user's import or export jobs; the page polls it until it is done. */
  async function csvJobStatus(jobId: string): Promise<CsvJobView | null> {
    const user = await auth.requireSession();
    return (await getCsvJobs()).status(user.userId, jobId);
  }

  return {
    importCustomers,
    csvJobStatus,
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
