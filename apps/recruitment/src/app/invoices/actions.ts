"use server";

import { createAuth } from "@invoice-builder/nextjs-auth";
import { notFound, redirect } from "next/navigation";
import { getCustomerService } from "../../domains/customer/runtime";
import { getInvoiceService } from "../../domains/invoice/runtime";
import type { OwnsCustomer } from "../../domains/invoice/service";
import { readFields, type InvoiceFormState } from "../../domains/invoice/validation";

const auth = createAuth();

/** Invoices and customers are separate domains; this route-layer check ties them together. */
const ownsCustomer: OwnsCustomer = async (ownerId, customerId) =>
  (await (await getCustomerService()).get(ownerId, customerId)) !== null;


export async function createInvoice(
  _state: InvoiceFormState,
  formData: FormData,
): Promise<InvoiceFormState> {
  const user = await auth.requireSession();
  const values = readFields(formData);
  const result = await (await getInvoiceService(process.env, ownsCustomer)).create(user.userId, values);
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
  const result = await (await getInvoiceService(process.env, ownsCustomer)).update(user.userId, id, values);
  if (result.ok) {
    return { values, saved: true };
  }
  if ("notFound" in result) {
    notFound();
  }
  return { errors: result.errors, values };
}
