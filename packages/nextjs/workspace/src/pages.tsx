import { APP_NAMES } from "@invoice-builder/nextjs-app-shell/messages/apps";
import { AppShell, MetricCard } from "@invoice-builder/nextjs-app-shell";
import { currentPortalSession } from "@invoice-builder/nextjs-client-portal";
import { PortalLinkInvalid, PortalPage as PortalView } from "@invoice-builder/nextjs-client-portal/views";
import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import { PAGE_MESSAGES } from "./messages/pages";
import { createPageContext, type WorkspacePagesOptions } from "./page-context";
import { createCustomerPages } from "./pages-customer";
import { createInvoicePages } from "./pages-invoice";

export type { WorkspacePagesOptions } from "./page-context";

/**
 * Route page bodies shared by every app. Pages compose the customer and invoice domains:
 * neither domain imports the other. An app re-exports each page as its route.
 */
export function createWorkspacePages(options: WorkspacePagesOptions) {
  const context = createPageContext(options);
  const { app, auth, sideNav, actions, getCustomerService, getInvoiceService, getPortalService, translations } = context;

  async function DashboardPage() {
    const user = await auth.requireSelectedApp();
    const [customerCount, invoiceCount] = await Promise.all([
      getCustomerService().then((service) => service.countActive(user.userId)),
      getInvoiceService().then((service) => service.count(user.userId)),
    ]);
    const t = await translations(PAGE_MESSAGES);
    const appName = (await translations(APP_NAMES))(app.id);
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav()}>
        <h1>{t("dashboard", { app: appName })}</h1>
        <p>{t("signedInAs", { email: user.email })}</p>
        <div className="ib-metric-cards">
          <MetricCard
            href="/customers"
            label={t("customers")}
            value={customerCount}
            action={{ href: "/customers/new", label: t("newCustomer") }}
          />
          <MetricCard
            href="/invoices"
            label={t("invoices")}
            value={invoiceCount}
            action={{ href: "/invoices/new", label: t("newInvoice") }}
          />
        </div>
      </AppShell>
    );
  }

  /** The client portal: no workspace session, only the portal visitor's own session. */
  async function PortalPage() {
    const session = await currentPortalSession(getPortalService);
    const overview = session ? await (await getPortalService()).overview(session) : null;
    if (!overview) {
      return <PortalLinkInvalid />;
    }
    return <PortalView overview={overview} payAction={actions.payPortalInvoice} signOutAction={actions.signOutOfPortal} />;
  }

  return {
    PortalPage,
    PortalLinkInvalidPage: PortalLinkInvalid,
    DashboardPage,
    ...createCustomerPages(context),
    ...createInvoicePages(context),
  };
}
