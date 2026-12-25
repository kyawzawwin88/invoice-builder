import { PortalLinksPanel } from "@invoice-builder/nextjs-client-portal/views";
import type { GlassTabItem } from "@invoice-builder/nextjs-app-shell";
import type { Locale, Translate } from "@invoice-builder/nextjs-app-shell/i18n";
import { workspaceTags } from "@invoice-builder/nextjs-customer";
import { ContactsSection, NotesSection, TagsSection } from "@invoice-builder/nextjs-customer/views";
import { CustomerInvoices, CustomerPaymentInsights } from "@invoice-builder/nextjs-invoice/views";
import { AutopaySection } from "@invoice-builder/nextjs-payments/views";
import { StatementPanel } from "@invoice-builder/nextjs-statement/views";
import { notFound } from "next/navigation";
import { TAB_MESSAGES } from "./messages/tabs";
import type { PageContext, SearchParams } from "./page-context";

/** Everything the customer page shows, read for one signed-in user. A missing or foreign customer is a 404. */
export async function loadCustomerPage(context: PageContext, userId: string, id: string) {
  const service = await context.getCustomerService();
  const [detail, contactData, internal, summaries] = await Promise.all([
    service.getDetail(userId, id),
    service.getContacts(userId, id),
    service.getNotesAndTags(userId, id),
    service.listSummaries(userId),
  ]);
  if (!detail || !contactData || !internal) {
    notFound();
  }
  // Invoices store the lowercase hex id; the customer lookup accepts either case.
  const key = id.toLowerCase();
  const invoiceService = await context.getInvoiceService();
  const [invoices, insights] = await Promise.all([
    invoiceService.listForCustomer(userId, key),
    invoiceService.paymentInsights(userId, key),
  ]);
  const statementPanel = await (await context.getStatementService()).panel(userId, key);
  const portalLinks = (await (await context.getPortalService()).listLinks(userId, key)) ?? [];
  const { autopay } = context;
  const autopaySection = autopay ? (
    <AutopaySection
      status={await (await context.getPaymentsService()).status(userId, key)}
      setupAction={autopay.beginSetup.bind(null, key)}
      enableAction={autopay.enableAutopay.bind(null, key)}
      resumeAction={autopay.resumeAutopay.bind(null, key)}
      disableAction={autopay.disableAutopay.bind(null, key)}
    />
  ) : null;
  return { detail, contactData, internal, summaries, invoices, insights, statementPanel, portalLinks, autopaySection };
}

export type CustomerPageData = Awaited<ReturnType<typeof loadCustomerPage>>;

/** The section whose alert is in the query opens first, then the tab in `?tab=`; header alerts leave Details selected. */
export function defaultDetailTab(query: Awaited<SearchParams>) {
  if (query.contacts === "refused") {
    return "contacts";
  }
  if (query.notes === "conflict") {
    return "notes";
  }
  if (query.tags === "conflict") {
    return "tags";
  }
  return typeof query.tab === "string" ? query.tab : undefined;
}

interface TabInput {
  id: string;
  actions: PageContext["actions"];
  data: CustomerPageData;
  query: Awaited<SearchParams>;
  t: Translate<typeof TAB_MESSAGES.en>;
  locale: Required<Locale>;
}

function contactsTab({ id, actions, data, query, t }: TabInput): GlassTabItem {
  return {
    id: "contacts",
    label: t("contacts"),
    content: (
      <ContactsSection
        contacts={data.contactData.contacts}
        saveAction={actions.saveContact.bind(null, id)}
        removeAction={actions.removeContact.bind(null, id)}
        removeRefused={query.contacts === "refused"}
      />
    ),
  };
}

function invoicesTab({ id, actions, data, t, locale }: TabInput): GlassTabItem {
  return {
    id: "invoices",
    label: t("invoices"),
    content: (
      <>
        <CustomerInvoices
          locale={locale}
          invoices={data.invoices}
          currency={data.detail.values.defaultCurrency}
          lastStatementAt={data.statementPanel.lastSent?.at ?? null}
          newInvoiceHref={data.detail.archived ? undefined : `/invoices/new?customer=${id.toLowerCase()}`}
        />
        <StatementPanel
          data={data.statementPanel}
          generateAction={actions.generateStatement.bind(null, id)}
          retryAction={actions.retryStatement.bind(null, id)}
          sendAction={actions.sendStatement.bind(null, id)}
          downloadHref={`/customers/${id}/statement/pdf`}
        />
      </>
    ),
  };
}

function notesAndTagsTabs({ id, actions, data, query, t }: TabInput): GlassTabItem[] {
  return [
    {
      id: "notes",
      label: t("notes"),
      content: (
        <NotesSection
          notes={data.internal.notes}
          saveAction={actions.saveNote.bind(null, id)}
          removeAction={actions.removeNote.bind(null, id)}
          removeConflict={query.notes === "conflict"}
        />
      ),
    },
    {
      id: "tags",
      label: t("tags"),
      content: (
        <TagsSection
          tags={data.internal.tags}
          suggestions={workspaceTags(data.summaries)}
          addAction={actions.addTag.bind(null, id)}
          removeAction={actions.removeTag.bind(null, id)}
          removeConflict={query.tags === "conflict"}
        />
      ),
    },
  ];
}

function paymentAndPortalTabs({ id, actions, data, t, locale }: TabInput): GlassTabItem[] {
  return [
    {
      id: "payment",
      label: t("payment"),
      content: (
        <>
          <CustomerPaymentInsights insights={data.insights} locale={locale} />
          {data.autopaySection}
        </>
      ),
    },
    {
      id: "portal",
      label: t("portal"),
      content: (
        <PortalLinksPanel
          links={data.portalLinks}
          sendAction={actions.sendPortalLink.bind(null, id.toLowerCase())}
          revokeAction={actions.revokePortalLink.bind(null, id.toLowerCase())}
        />
      ),
    },
  ];
}

/** The tabs after Details, in order. Records shows only when the app supplies it. */
export function customerDetailTabs({
  recordsSection,
  customerSections,
  ...input
}: TabInput & Pick<PageContext, "recordsSection" | "customerSections">): GlassTabItem[] {
  const key = input.id.toLowerCase();
  const records = recordsSection?.(key);
  return [
    contactsTab(input),
    ...(records ? [{ id: "records", label: input.t("records"), content: records }] : []),
    invoicesTab(input),
    {
      id: "recurring",
      label: input.t("recurring"),
      content: customerSections?.(key) ?? <p>{input.t("noRecurring")}</p>,
    },
    ...notesAndTagsTabs(input),
    ...paymentAndPortalTabs(input),
  ];
}
