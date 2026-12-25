
const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  requireSelectedApp: vi.fn(),
  get: vi.fn(),
  getDetail: vi.fn(),
  getContacts: vi.fn(),
  getNotesAndTags: vi.fn(),
  list: vi.fn(),
  listSummaries: vi.fn(),
  syncOverview: vi.fn(),
  lastInvoiceDates: vi.fn(),
  openRowsByCustomer: vi.fn(),
  listInvoices: vi.fn(),
  listForCustomer: vi.fn(),
  paymentInsights: vi.fn(),
  latePayerIds: vi.fn(),
  getInvoice: vi.fn(),
  getInvoiceDetail: vi.fn(),
  invoicePdfView: vi.fn(),
  listDeliveries: vi.fn(),
  issuanceCheck: vi.fn(),
  getLineItems: vi.fn(),
  getTotals: vi.fn(),
  statementPanel: vi.fn(),
  portalLinks: vi.fn(),
  portalOverview: vi.fn(),
  portalSession: vi.fn(),
  autopayStatus: vi.fn(),
  customerRecords: vi.fn(),
  countCustomers: vi.fn(),
  countInvoices: vi.fn(),
  selectedRecordIds: vi.fn(),
  listSelectable: vi.fn(),
  settlementValues: vi.fn(),
  language: vi.fn((): "en" | "my" => "en"),
}));

vi.mock("@invoice-builder/nextjs-auth", () => ({
  createAuth: () => ({
    requireSession: mocks.requireSession,
    requireSelectedApp: mocks.requireSelectedApp,
  }),
}));
vi.mock("@invoice-builder/nextjs-auth/actions", () => ({ selectApp: vi.fn() }));
vi.mock("@invoice-builder/nextjs-app-shell/i18n/server", () => ({ getLanguage: async () => mocks.language() }));
vi.mock("./services", () => ({
  createWorkspaceServices: (_appId: string, selection?: unknown) => ({
    listSelectable: selection && mocks.listSelectable,
    getCustomerService: async () => ({
      get: mocks.get,
      getDetail: mocks.getDetail,
      getContacts: mocks.getContacts,
      getNotesAndTags: mocks.getNotesAndTags,
      list: mocks.list,
      listSummaries: mocks.listSummaries,
      countActive: mocks.countCustomers,
    }),
    getInvoiceService: async () => ({
      get: mocks.getInvoice,
      detail: mocks.getInvoiceDetail,
      lineItems: mocks.getLineItems,
      selectedRecordIds: mocks.selectedRecordIds,
      settlementValues: mocks.settlementValues,
      totals: mocks.getTotals,
      issuanceCheck: mocks.issuanceCheck,
      count: mocks.countInvoices,
      lastInvoiceDates: mocks.lastInvoiceDates,
      openRowsByCustomer: mocks.openRowsByCustomer,
      list: mocks.listInvoices,
      listForCustomer: mocks.listForCustomer,
      paymentInsights: mocks.paymentInsights,
      latePayerIds: mocks.latePayerIds,
    }),
    getInvoicePdfService: async () => ({ view: mocks.invoicePdfView }),
    getDeliveryService: async () => ({ list: mocks.listDeliveries }),
    getStatementService: async () => ({ panel: mocks.statementPanel }),
    getPortalService: async () => ({ listLinks: mocks.portalLinks, overview: mocks.portalOverview }),
    getSyncService: async () => ({ overview: mocks.syncOverview }),
    customerRecords: mocks.customerRecords,
    getPaymentsService: async () => ({ status: mocks.autopayStatus }),
  }),
}));
vi.mock("@invoice-builder/nextjs-client-portal", () => ({ currentPortalSession: mocks.portalSession }));
vi.mock("@invoice-builder/nextjs-client-portal/views", () => ({
  PortalLinksPanel: ({ links, sendAction, revokeAction }: { links: unknown[]; sendAction: unknown; revokeAction: unknown }) => (
    <p>
      portal links {links.length} {String(sendAction)} {String(revokeAction)}
    </p>
  ),
  PortalPage: ({ overview, payAction, signOutAction }: { overview: { customerName: string }; payAction: unknown; signOutAction: unknown }) => (
    <p>
      portal {overview.customerName} {String(payAction)} {String(signOutAction)}
    </p>
  ),
  PortalLinkInvalid: () => <p>portal invalid</p>,
}));
vi.mock("@invoice-builder/nextjs-payments/views", () => ({
  AutopaySection: ({
    status,
    setupAction,
    enableAction,
    resumeAction,
    disableAction,
  }: {
    status: { enabled: boolean };
    setupAction: unknown;
    enableAction: unknown;
    resumeAction: unknown;
    disableAction: unknown;
  }) => (
    <p>
      autopay {String(status.enabled)} {String(setupAction)} {String(enableAction)} {String(resumeAction)} {String(disableAction)}
    </p>
  ),
}));
vi.mock("@invoice-builder/nextjs-statement/views", () => ({
  StatementPanel: ({
    data,
    generateAction,
    retryAction,
    sendAction,
    downloadHref,
  }: {
    data: { statement: { status: string } | null; recipient: string | null };
    generateAction: unknown;
    retryAction: unknown;
    sendAction: unknown;
    downloadHref: string;
  }) => (
    <p>
      statement {data.statement?.status ?? "none"} to {String(data.recipient)} {String(generateAction)}{" "}
      {String(retryAction)} {String(sendAction)} {downloadHref}
    </p>
  ),
}));
vi.mock("@invoice-builder/nextjs-customer/views", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  CustomerForm: ({
    action,
    initial,
    submitLabel,
  }: {
    action: unknown;
    initial: { name: string };
    submitLabel: string;
  }) => (
    <p>
      form {String(action)} {initial.name} {submitLabel}
    </p>
  ),
}));
vi.mock("./invoice-editor", () => ({
  InvoiceEditorWithCustomers: ({
    action,
    initial,
    initialLineItems,
    initialTotals,
    initialIssues,
    selection,
    customers,
    submitLabel,
    ...rest
  }: {
    settlement?: { settlementCurrency: string };
    action: unknown;
    initial: { customerId: string };
    initialLineItems?: unknown[];
    initialTotals?: { total: number };
    initialIssues?: { errors: Record<string, string> };
    selection?: { title: string; initial: string[]; options: Record<string, unknown> };
    customers: { name: string }[];
    submitLabel: string;
  }) => (
    <p>
      editor {String(action)} [{initial.customerId}] {customers.map((c) => c.name).join(",")}{" "}
      {submitLabel} rows:{initialLineItems?.length ?? "none"} total:{initialTotals?.total ?? "none"}
      {initialIssues ? ` issues:${Object.keys(initialIssues.errors).join(",")}` : ""}
      {"settlement" in rest ? ` settlement:${rest.settlement?.settlementCurrency}` : ""}
      {selection ? ` selection:${selection.title}:${selection.initial.join(",")}:${Object.keys(selection.options).join(",")}` : ""}
    </p>
  ),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ refresh: vi.fn() }),
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

export { mocks };

import { APPS } from "@invoice-builder/nextjs-app-shell";
import { createWorkspacePages } from "./pages";
import type { Term } from "@invoice-builder/nextjs-app-shell/i18n";

const bind = (prefix: string) => ({ bind: (_this: null, id: string) => `${prefix}:${id}` });

/** Workspace pages of one app, wired to the mocked session, services and actions above. */
export const createTestPages = (
  appId: Parameters<typeof createWorkspacePages>[0]["appId"],
  autopay?: Parameters<typeof createWorkspacePages>[0]["autopay"],
  records?: Parameters<typeof createWorkspacePages>[0]["records"],
  customerSections?: Parameters<typeof createWorkspacePages>[0]["customerSections"],
  recordSelection?: Parameters<typeof createWorkspacePages>[0]["recordSelection"],
  invoiceListLinks?: Parameters<typeof createWorkspacePages>[0]["invoiceListLinks"],
  settlementDetails?: boolean,
  term: Term = "customer",
) =>
  createWorkspacePages({
    appId,
    term,
    autopay,
    records,
    customerSections,
    recordSelection,
    invoiceListLinks,
    settlementDetails,
    signOut: vi.fn(),
    actions: {
      createCustomer: "create-customer",
      importCustomers: "import-customers",
      csvJobStatus: vi.fn(),
      startCustomerExport: vi.fn(),
      connectProvider: "connect",
      disconnectProvider: "disconnect",
      saveSyncMapping: "save-mapping",
      syncProvider: "sync",
      addCustomerInline: "add-action",
      archiveCustomer: bind("archive"),
      unarchiveCustomer: bind("unarchive"),
      updateCustomer: bind("update"),
      deleteCustomer: bind("delete"),
      createInvoice: "create-action",
      updateInvoice: bind("update"),
      issueInvoice: bind("issue"),
      deleteInvoice: bind("delete"),
      recordPayment: bind("payment"),
      reversePayment: bind("reverse"),
      voidInvoice: bind("void"),
      requestInvoicePdf: bind("pdf"),
      saveContact: vi.fn(),
      removeContact: vi.fn(),
      saveNote: vi.fn(),
      removeNote: vi.fn(),
      addTag: vi.fn(),
      removeTag: vi.fn(),
      sendInvoiceEmail: bind("send"),
      retryInvoiceEmail: bind("resend"),
      generateStatement: bind("generate"),
      retryStatement: bind("retry"),
      sendStatement: bind("email"),
      sendPortalLink: bind("portal-send"),
      revokePortalLink: bind("portal-revoke"),
      payPortalInvoice: "portal-pay",
      signOutOfPortal: "portal-sign-out",
    } as never,
  });

const customers = [{ name: "Acme" }, { name: "Beta" }];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.statementPanel.mockResolvedValue({ statement: null, recipient: null });
  mocks.customerRecords.mockReturnValue({ getRecordService: "record-service-getter" });
  mocks.portalLinks.mockResolvedValue([]);
  mocks.requireSession.mockResolvedValue({ userId: "u1", email: "ada@example.com" });
  mocks.requireSelectedApp.mockResolvedValue({
    userId: "u1",
    email: "ada@example.com",
    selectedApp: APPS.freelancers.id,
  });
  mocks.list.mockResolvedValue(customers);
  mocks.getLineItems.mockResolvedValue([]);
  mocks.selectedRecordIds.mockResolvedValue([]);
  mocks.invoicePdfView.mockResolvedValue(null);
  mocks.listDeliveries.mockResolvedValue([]);
  mocks.getTotals.mockResolvedValue(null);
  mocks.issuanceCheck.mockResolvedValue({ ok: true });
  mocks.listSummaries.mockResolvedValue([]);
  mocks.listInvoices.mockResolvedValue([]);
  mocks.latePayerIds.mockResolvedValue(new Set());
  mocks.openRowsByCustomer.mockResolvedValue(new Map());
  mocks.paymentInsights.mockResolvedValue({ enough: false, paidCount: 0, latePayer: false });
  mocks.getContacts.mockResolvedValue({ name: "Acme", billingEmail: "ap@acme.test", contacts: [] });
  mocks.getNotesAndTags.mockResolvedValue({ notes: [], tags: [] });
});
