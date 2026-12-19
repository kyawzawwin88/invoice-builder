import { createAuth } from "@invoice-builder/nextjs-auth";
import { notFound, redirect } from "next/navigation";
import type { CustomerOption, CustomerService } from "./service";
import {
  mapRows,
  readImportFile,
  readMapping,
  suggestMapping,
  type ImportRow,
  type Mapping,
} from "./import";
import { EMPTY_VALUES, LABELS, readConfirmed, readFields, type FieldErrors, type FieldValues } from "./validation";

/**
 * `values` echoes the submitted fields so the form keeps them; `saved` marks a successful edit;
 * `created` carries a customer added in place, without leaving the page.
 */
export type CustomerFormState =
  | { errors?: FieldErrors; warnings?: FieldErrors; values: FieldValues; saved?: boolean; created?: CustomerOption }
  | undefined;

/** Where the CSV import stands; the file text travels in `csv` so no step trusts an earlier one. */
export type ImportState =
  | { step: "upload"; error: string }
  | { step: "map"; csv: string; headers: string[]; mapping: Mapping; error?: string }
  | { step: "preview"; csv: string; headers: string[]; mapping: Mapping; rows: ImportRow[] }
  | { step: "done"; created: number; skipped: ImportRow[] }
  | undefined;

/** Shows validation errors, or the duplicate warnings with the confirm step, beside the entered values. */
function failure(
  result: { errors: FieldErrors } | { warnings: FieldErrors },
  values: FieldValues,
): CustomerFormState {
  return "errors" in result
    ? { errors: result.errors, values }
    : { warnings: result.warnings, values };
}

/** Gets the app's customer service; the actions never know which app they serve. */
export type GetCustomerService = () => Promise<CustomerService>;

/**
 * Plain functions, not server actions: each app re-exports them from its own `"use server"`
 * module so Next.js sees them as actions of that app.
 */
export function createCustomerActions(getService: GetCustomerService) {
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
    const found = archived
      ? await service.archive(user.userId, id)
      : await service.unarchive(user.userId, id);
    return found ? redirect(`/customers/${id}`) : notFound();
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

  /** Upload, map, preview, then import: the same service rules as `createCustomer` for every row. */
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
    const { headers, rows } = parsed;
    if (step === "upload") {
      return { step: "map", csv, headers, mapping: suggestMapping(headers, LABELS) };
    }
    const mapping = readMapping(formData, headers.length);
    if (!mapping) {
      const error = "Map each customer field to one column only.";
      return { step: "map", csv, headers, mapping: suggestMapping(headers, LABELS), error };
    }
    if (step === "back") {
      return { step: "map", csv, headers, mapping };
    }
    const service = await getService();
    const values = mapRows(rows, mapping);
    if (step === "import") {
      const result = await service.importCustomers(user.userId, values);
      const skipped = result.rows.filter((row) => row.status !== "valid");
      return { step: "done", created: result.created, skipped };
    }
    const preview = await service.previewImport(user.userId, values);
    return { step: "preview", csv, headers, mapping, rows: preview };
  }

  return {
    importCustomers,
    createCustomer,
    addCustomerInline,
    archiveCustomer,
    unarchiveCustomer,
    updateCustomer,
  };
}

export type CustomerActions = ReturnType<typeof createCustomerActions>;
