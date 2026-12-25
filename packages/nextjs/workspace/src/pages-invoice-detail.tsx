import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import { issuesOf, pdfFilename, type InvoiceDetailData, type PdfView } from "@invoice-builder/nextjs-invoice";
import { DeleteInvoice, InvoiceDetail, InvoicePdf, IssueInvoice, RecordPayment, VoidInvoice } from "@invoice-builder/nextjs-invoice/views";
import type { Contact } from "@invoice-builder/nextjs-customer/views";
import { notFound } from "next/navigation";
import type { ComponentProps } from "react";
import type { IdParams, PageContext } from "./page-context";
import { SendInvoiceEmail } from "./send-invoice-email";

interface EmailStepProps {
  /** Null on an invoice that cannot be emailed: a draft, a void invoice, or one issued without its stored details. */
  pdf: PdfView | null;
  invoice: InvoiceDetailData;
  customer: { contacts: readonly Contact[]; billingEmail: string } | null;
  action: ComponentProps<typeof SendInvoiceEmail>["action"];
}

/** The send step of an issued invoice; until its PDF is ready it says why nothing can be sent. */
function EmailStep({ pdf, invoice, customer, action }: Readonly<EmailStepProps>) {
  if (!pdf || !customer) {
    return null;
  }
  if (pdf.status !== "ready") {
    return (
      <section aria-labelledby="send-invoice-email">
        <h2 id="send-invoice-email">Email invoice</h2>
        <p>Generate the PDF first. The invoice can be emailed when the PDF is ready.</p>
      </section>
    );
  }
  // An invoice with a PDF view was issued with a number.
  const number = invoice.number as string;
  return (
    <SendInvoiceEmail
      action={action}
      contacts={customer.contacts}
      billingEmail={customer.billingEmail}
      invoiceNumber={number}
      attachment={pdfFilename(number)}
    />
  );
}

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
          <EmailStep pdf={pdf} invoice={invoice} customer={customer} action={actions.sendInvoiceEmail.bind(null, id)} />
          <VoidInvoice action={actions.voidInvoice.bind(null, id)} voidable={invoice.voidable} />
          <DeleteInvoice action={actions.deleteInvoice.bind(null, id)} draft={invoice.draft} />
        </InvoiceDetail>
      </AppShell>
    );
  }

  return { InvoiceDetailPage };
}
