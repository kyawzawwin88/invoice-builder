import { createAuth } from "@invoice-builder/nextjs-auth";
import { createCustomerActions } from "@invoice-builder/nextjs-customer";
import { createInvoiceActions } from "@invoice-builder/nextjs-invoice";
import { notFound, redirect } from "next/navigation";
import { createWorkspaceServices } from "./services";

/**
 * Every customer and invoice action of one app. Plain functions, not server actions: the app
 * re-exports them from its own `"use server"` module.
 */
export function createWorkspaceActions(appId: string) {
  const auth = createAuth();
  const { getCustomerService, getInvoiceService } = createWorkspaceServices(appId);

  /**
   * Customers and invoices are separate domains; this action ties them together.
   * A customer with invoices is never hard deleted: the user is sent back to archive it instead.
   */
  async function deleteCustomer(id: string): Promise<never> {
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

  return {
    ...createCustomerActions(getCustomerService),
    ...createInvoiceActions(getInvoiceService),
    deleteCustomer,
  };
}

export type WorkspaceActions = ReturnType<typeof createWorkspaceActions>;
