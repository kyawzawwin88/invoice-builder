import { createAuth } from "@invoice-builder/nextjs-auth";
import { notFound, redirect } from "next/navigation";
import type { InvoiceService } from "./service";
import { issuesOf } from "./issuance";
import { readLineItems } from "./line-items";
import { readRecordIds } from "./record-selection";
import { readFields, type InvoiceFormState } from "./validation";

/** Gets the app's invoice service; the actions never know which app they serve. */
export type GetInvoiceService = () => Promise<InvoiceService>;

/**
 * Plain functions, not server actions: each app re-exports them from its own `"use server"`
 * module so Next.js sees them as actions of that app.
 */
export function createInvoiceActions(getService: GetInvoiceService) {
  const auth = createAuth();

  async function createInvoice(
    _state: InvoiceFormState,
    formData: FormData,
  ): Promise<InvoiceFormState> {
    const user = await auth.requireSession();
    const values = readFields(formData);
    const lineItems = readLineItems(formData);
    const result = await (await getService()).create(user.userId, values, lineItems, readRecordIds(formData));
    if (!result.ok) {
      const { errors, lineItemErrors, invalidRecordIds } = result;
      return { errors, lineItemErrors, invalidRecordIds, values, lineItems };
    }
    redirect(`/invoices/${result.id}/edit`);
  }

  async function updateInvoice(
    id: string,
    _state: InvoiceFormState,
    formData: FormData,
  ): Promise<InvoiceFormState> {
    const user = await auth.requireSession();
    const values = readFields(formData);
    const lineItems = readLineItems(formData);
    const service = await getService();
    const result = await service.update(user.userId, id, values, lineItems, readRecordIds(formData));
    if (!result.ok && "notFound" in result) {
      notFound();
    }
    const issues = issuesOf(await service.issuanceCheck(user.userId, id));
    if (result.ok) {
      return { values, lineItems, saved: true, issues };
    }
    const { errors, lineItemErrors, invalidRecordIds } = result;
    return { errors, lineItemErrors, invalidRecordIds, values, lineItems, issues };
  }

  return { createInvoice, updateInvoice };
}

export type InvoiceActions = ReturnType<typeof createInvoiceActions>;
