import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import { CustomerDetail } from "@invoice-builder/nextjs-customer/views";
import { redirect } from "next/navigation";
import type { Locale, Translate } from "@invoice-builder/nextjs-app-shell/i18n";
import { customerDetailTabs, defaultDetailTab, loadCustomerPage, type CustomerPageData } from "./customer-detail-tabs";
import { TAB_MESSAGES } from "./messages/tabs";
import type { IdParams, PageContext, SearchParams } from "./page-context";

function CustomerPageBody({
  context: { actions, recordsSection, customerSections },
  id,
  query,
  data,
  t,
  locale,
}: Readonly<{
  context: PageContext;
  id: string;
  query: Awaited<SearchParams>;
  data: CustomerPageData;
  t: Translate<typeof TAB_MESSAGES.en>;
  locale: Required<Locale>;
}>) {
  const { detail, invoices } = data;
  return (
    <CustomerDetail
      locale={locale}
      customer={detail.values}
      taxIdCheck={detail.taxIdCheck}
      archived={detail.archived}
      limitReached={query.limit === "reached"}
      deleteRefused={query.delete === "refused"}
      editAction={actions.updateCustomer.bind(null, id)}
      archiveAction={actions.archiveCustomer.bind(null, id)}
      unarchiveAction={actions.unarchiveCustomer.bind(null, id)}
      deleteAction={invoices.length === 0 ? actions.deleteCustomer.bind(null, id) : undefined}
      tabs={customerDetailTabs({ id, actions, recordsSection, customerSections, data, query, t, locale })}
      defaultTab={defaultDetailTab(query)}
    />
  );
}

/** The customer detail and edit pages. */
export function createCustomerDetailPages(context: PageContext) {
  const { app, auth, sideNav, translations, locale } = context;

  async function CustomerDetailPage({
    params,
    searchParams,
  }: Readonly<{ params: IdParams; searchParams: SearchParams }>) {
    const user = await auth.requireSession();
    const { id } = await params;
    const data = await loadCustomerPage(context, user.userId, id);
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("customers")}>
        <CustomerPageBody context={context} id={id} query={await searchParams} data={data} t={await translations(TAB_MESSAGES)} locale={await locale()} />
      </AppShell>
    );
  }

  /** Editing happens in a drawer on the customer page; old links to the edit page open it there. */
  async function EditCustomerPage({ params }: Readonly<{ params: IdParams }>) {
    const { id } = await params;
    return redirect(`/customers/${id}?edit=1`);
  }

  return { CustomerDetailPage, EditCustomerPage };
}
