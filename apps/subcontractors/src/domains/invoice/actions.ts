"use server";

import { createAuth } from "@invoice-builder/nextjs-auth";
import { notFound, redirect } from "next/navigation";
import { getInvoiceService } from "./runtime";
import { readFields, type FieldErrors, type FieldValues } from "./validation";

const auth = createAuth();

/** `values` echoes the submitted fields so the editor keeps them; `saved` marks a successful save. */
export type InvoiceFormState =
  | { errors?: FieldErrors; values: FieldValues; saved?: boolean }
  | undefined;

export async function createInvoice(
  _state: InvoiceFormState,
  formData: FormData,
): Promise<InvoiceFormState> {
  const user = await auth.requireSession();
  const values = readFields(formData);
  const result = await (await getInvoiceService()).create(user.userId, values);
  if (!result.ok) {
    return { errors: result.errors, values };
  }
  redirect(`/invoices/${result.id}/edit`);
}

export async function updateInvoice(
  id: string,
  _state: InvoiceFormState,
  formData: FormData,
): Promise<InvoiceFormState> {
  const user = await auth.requireSession();
  const values = readFields(formData);
  const result = await (await getInvoiceService()).update(user.userId, id, values);
  if (result.ok) {
    return { values, saved: true };
  }
  if ("notFound" in result) {
    notFound();
  }
  return { errors: result.errors, values };
}
