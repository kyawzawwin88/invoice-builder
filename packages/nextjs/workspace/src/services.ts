import { createPortalRuntime } from "@invoice-builder/nextjs-client-portal";
import { createCustomerRuntime } from "@invoice-builder/nextjs-customer";
import { createCustomerRecords, type RecordKind } from "@invoice-builder/nextjs-customer-records";
import { selectableRecords, type RecordSelection } from "./record-selection";
import { createNotifier } from "@invoice-builder/nextjs-notification";
import { createPaymentsRuntime } from "@invoice-builder/nextjs-payments";
import { createInvoiceRuntime, type CustomerName, type OwnsCustomer } from "@invoice-builder/nextjs-invoice";
import { createStatementRuntime, type LoadSubject } from "@invoice-builder/nextjs-statement";

/**
 * The customer and invoice services of one app. The domains must not import each other, so this
 * is where the invoice domain learns which customers an owner has and what they are called.
 */
export function createWorkspaceServices(appId: string, selection?: RecordSelection) {
  const customers = createCustomerRuntime(appId);
  const ownsCustomer: OwnsCustomer = async (ownerId, customerId) =>
    (await (await customers.getCustomerService()).get(ownerId, customerId)) !== null;
  const customerName: CustomerName = async (ownerId, customerId) =>
    (await (await customers.getCustomerService()).get(ownerId, customerId))?.name ?? null;
  const listSelectable = selection && selectableRecords(appId, selection, ownsCustomer);
  const invoices = createInvoiceRuntime(appId, ownsCustomer, listSelectable, customerName);
  /**
   * What a statement needs to know about a customer. A customer the owner does not own yields
   * null, which is what keeps every statement action inside the owner's own customers. The
   * recipient is the primary contact (the first contact sent invoices To), else the customer's own email.
   */
  const loadStatementSubject: LoadSubject = async (ownerId, customerId) => {
    const customerService = await customers.getCustomerService();
    const [detail, contactData] = await Promise.all([
      customerService.getDetail(ownerId, customerId),
      customerService.getContacts(ownerId, customerId),
    ]);
    if (!detail || !contactData) {
      return null;
    }
    // Invoices store the lowercase hex id; the customer lookup accepts either case.
    const rows = await (await invoices.getInvoiceService()).listForCustomer(ownerId, customerId.toLowerCase());
    const primary = contactData.contacts.find((contact) => contact.recipient === "to");
    return {
      customerName: contactData.name,
      currency: detail.values.defaultCurrency,
      invoices: rows,
      recipient: primary?.email || contactData.billingEmail || null,
    };
  };
  const payments = createPaymentsRuntime(appId, ownsCustomer);
  const statements = createStatementRuntime(appId, loadStatementSubject);
  /**
   * The portal reads what the statement reads (the owner's customer, never another's) and pays
   * through the payments domain. Each port is called with the owner and customer of a server-side
   * portal session, so the portal never chooses its own workspace.
   */
  const portal = createPortalRuntime(appId, {
    loadSubject: loadStatementSubject,
    payInvoice: async (ownerId, request) => (await payments.getPaymentsService()).payInvoice(ownerId, request),
    markPaid: async (ownerId, invoiceId) => (await invoices.getInvoiceService()).setStatus(ownerId, invoiceId, "paid"),
  });
  return {
    getStatementService: statements.getStatementService,
    getPortalService: portal.getPortalService,
    getPaymentsService: payments.getPaymentsService,
    getCustomerService: customers.getCustomerService,
    getCsvJobService: customers.getCsvJobService,
    getSyncService: customers.getSyncService,
    getInvoiceService: invoices.getInvoiceService,
    getInvoicePdfService: invoices.getInvoicePdfService,
    listSelectable,
    /** The records of the given kinds, kept only on customers the owner has. */
    customerRecords: (kinds: readonly RecordKind[]) => createCustomerRecords(appId, kinds, ownsCustomer),
    /** Resolved on first send, so an app without email settings still runs everything else. */
    getNotifier: () => createNotifier(),
  };
}

export type WorkspaceServices = ReturnType<typeof createWorkspaceServices>;
