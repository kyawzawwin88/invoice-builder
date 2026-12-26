import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import { EMPTY_SETTLEMENT, EMPTY_VALUES as EMPTY_INVOICE, valuesForCustomer } from "@invoice-builder/nextjs-invoice/views";
import { InvoiceEditorWithCustomers } from "./invoice-editor";
import { PAGE_MESSAGES } from "./messages/pages";
import type { PageContext, SearchParams } from "./page-context";
import { selectionProps } from "./record-selection";

export function createNewInvoicePage(context: PageContext) {
  const { app, auth, sideNav, actions, getCustomerService, recordSelection, listSelectable, settlementDetails, translations } = context;

  async function NewInvoicePage({ searchParams }: Readonly<{ searchParams: SearchParams }>) {
    const user = await auth.requireSession();
    const customers = await (await getCustomerService()).list(user.userId);
    // `?customer=` comes from a customer's page; an unknown or archived one leaves the form blank.
    const { customer: customerId } = await searchParams;
    const customer = customers.find(({ id }) => id === customerId);
    const selection = await selectionProps(recordSelection, listSelectable, user.userId, customers, []);
    const t = await translations(PAGE_MESSAGES);
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("invoices")}>
        <h1>{t("newInvoice")}</h1>
        <InvoiceEditorWithCustomers
          action={actions.createInvoice}
          addCustomerAction={actions.addCustomerInline}
          initial={customer ? valuesForCustomer(customer) : EMPTY_INVOICE}
          customers={customers}
          selection={selection}
          {...(settlementDetails && { settlement: EMPTY_SETTLEMENT })}
          submitLabel={t("createDraft")}
        />
      </AppShell>
    );
  }

  return { NewInvoicePage };
}
