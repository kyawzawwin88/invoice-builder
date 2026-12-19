"use server";

import { notFound, redirect } from "next/navigation";
import { getCustomerService } from "../../domains/customer/runtime";
import { auth } from "../../domains/identity/auth";
import { getInvoiceService } from "../../domains/invoice/runtime";

/**
 * Customers and invoices are separate domains; this route-layer action ties them together.
 * A customer with invoices is never hard deleted: the user is sent back to archive it instead.
 */
export async function deleteCustomer(id: string): Promise<never> {
  const user = await auth.requireSession();
  const invoices = await getInvoiceService();
  // Invoices store the lowercase hex id; the customer lookup accepts either case.
  const result = await (
    await getCustomerService()
  ).remove(user.userId, id, () => invoices.hasInvoicesForCustomer(user.userId, id.toLowerCase()));
  if (result === "notFound") {
    notFound();
  }
  if (result === "hasInvoices") {
    redirect(`/customers/${id}?delete=refused`);
  }
  redirect("/customers");
}
