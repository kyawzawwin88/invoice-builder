import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import { issuesOf } from "@invoice-builder/nextjs-invoice";
import { DeleteInvoice, InvoiceDetail, InvoicePdf, IssueInvoice, RecordPayment, VoidInvoice } from "@invoice-builder/nextjs-invoice/views";
import { notFound } from "next/navigation";
import type { IdParams, PageContext } from "./page-context";
import { SendInvoiceEmail } from "./send-invoice-email";

/** The read-only invoice page, scoped to the signed-in user. */
export function createInvoiceDetailPage({ app, auth, sideNav, actions, getCustomerService, getInvoicePdfService, getInvoiceService }: PageContext) {
  async function InvoiceDetailPage({ params }: Readonly<{ params: IdParams }>) {
    const user = await auth.requireSession();
    const { id } = await params;
    const invoiceService = await getInvoiceService();
    const invoice = await invoiceService.detail(user.userId, id);
    if (!invoice) {
      notFound();
    }
    const check = await invoiceService.issuanceCheck(user.userId, id);
    const pdf = await (await getInvoicePdfService()).view(user.userId, id);
    // The lookup includes archived customers; without one there is nobody to email.
    const customer = await (await getCustomerService()).getContacts(user.userId, invoice.customerId);
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("invoices")}>
        <InvoiceDetail
          invoice={invoice}
          customerName={invoice.customerName ?? customer?.name ?? "Unknown customer"}
          voidedByName={invoice.voided?.by === user.userId ? user.email : undefined}
          issues={issuesOf(check)}
          reversePayment={actions.reversePayment.bind(null, id)}
          issueStep={<IssueInvoice action={actions.issueInvoice.bind(null, id)} ready={check.ok} />}
        >
          <InvoicePdf view={pdf} action={actions.requestInvoicePdf.bind(null, id)} downloadHref={`/invoices/${invoice.id}/pdf`} />
          <RecordPayment
            action={actions.recordPayment.bind(null, id)}
            balanceDue={invoice.balanceDue}
            currency={invoice.currency}
          />
          {customer ? (
            <SendInvoiceEmail
              action={actions.sendInvoiceEmail.bind(null, id)}
              contacts={customer.contacts}
              billingEmail={customer.billingEmail}
              // Issuing is the primary action of a ready draft.
              variant={check.ok ? "glass" : "accent"}
            />
          ) : null}
          <VoidInvoice action={actions.voidInvoice.bind(null, id)} voidable={invoice.voidable} />
          <DeleteInvoice action={actions.deleteInvoice.bind(null, id)} draft={invoice.draft} />
        </InvoiceDetail>
      </AppShell>
    );
  }

  return { InvoiceDetailPage };
}
