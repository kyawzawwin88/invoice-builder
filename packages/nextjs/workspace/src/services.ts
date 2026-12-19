import { createCustomerRuntime } from "@invoice-builder/nextjs-customer";
import { createNotifier } from "@invoice-builder/nextjs-notification";
import { createInvoiceRuntime, type OwnsCustomer } from "@invoice-builder/nextjs-invoice";

/**
 * The customer and invoice services of one app. The domains must not import each other, so this
 * is where the invoice domain learns which customers an owner has.
 */
export function createWorkspaceServices(appId: string) {
  const customers = createCustomerRuntime(appId);
  const ownsCustomer: OwnsCustomer = async (ownerId, customerId) =>
    (await (await customers.getCustomerService()).get(ownerId, customerId)) !== null;
  const invoices = createInvoiceRuntime(appId, ownsCustomer);
  return {
    getCustomerService: customers.getCustomerService,
    getInvoiceService: invoices.getInvoiceService,
    /** Resolved on first send, so an app without email settings still runs everything else. */
    getNotifier: () => createNotifier(),
  };
}

export type WorkspaceServices = ReturnType<typeof createWorkspaceServices>;
