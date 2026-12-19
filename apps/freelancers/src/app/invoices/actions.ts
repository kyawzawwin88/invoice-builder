"use server";

import { getCustomerService } from "../../domains/customer/runtime";
import {
  createInvoice as createInvoiceInDomain,
  updateInvoice as updateInvoiceInDomain,
} from "../../domains/invoice/actions";
import { bindCustomerOwnership } from "../../domains/invoice/runtime";
import type { OwnsCustomer } from "../../domains/invoice/service";
import type { InvoiceFormState } from "../../domains/invoice/validation";

/** Invoices and customers are separate domains; this route-layer check ties them together. */
const ownsCustomer: OwnsCustomer = async (ownerId, customerId) =>
  (await (await getCustomerService()).get(ownerId, customerId)) !== null;

function wireCustomerOwnership(): void {
  bindCustomerOwnership(ownsCustomer);
}

export async function createInvoice(
  state: InvoiceFormState,
  formData: FormData,
): Promise<InvoiceFormState> {
  wireCustomerOwnership();
  return createInvoiceInDomain(state, formData);
}

export async function updateInvoice(
  id: string,
  state: InvoiceFormState,
  formData: FormData,
): Promise<InvoiceFormState> {
  wireCustomerOwnership();
  return updateInvoiceInDomain(id, state, formData);
}
