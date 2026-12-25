const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  remove: vi.fn(),
  hasInvoicesForCustomer: vi.fn(),
  customerActions: vi.fn(),
  invoiceActions: vi.fn(),
  invoicePdfActions: vi.fn(),
  getInvoice: vi.fn(),
  getContacts: vi.fn(),
  send: vi.fn(),
  statementActions: vi.fn(),
  syncActions: vi.fn(),
  headers: vi.fn(),
  paymentsActions: vi.fn(),
  portalActions: vi.fn(),
  customerRecords: vi.fn(),
  listSummaries: vi.fn(),
  lastInvoiceDates: vi.fn(),
  openRowsByCustomer: vi.fn(),
  latePayerIds: vi.fn(),
  startExport: vi.fn(),
}));
vi.mock("next/headers", () => ({ headers: mocks.headers }));

vi.mock("@invoice-builder/nextjs-auth", () => ({
  createAuth: () => ({ requireSession: mocks.requireSession }),
}));
vi.mock("@invoice-builder/nextjs-customer", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  createCustomerActions: mocks.customerActions.mockImplementation(() => ({ createCustomer: "c" })),
  createSyncActions: mocks.syncActions.mockImplementation(() => ({ syncProvider: "s" })),
  recipientFieldName: (id: string) => `recipient-${id}`,
  resolveRecipients: (billing: string, contacts: { id: string; email: string; recipient: string }[], chosen: Map<string, string>) => {
    if (contacts.length === 0) {
      return { ok: true, recipients: { to: [billing], cc: [] } };
    }
    const to = contacts.filter((c) => (chosen.get(c.id) ?? c.recipient) === "to").map((c) => c.email);
    return to.length ? { ok: true, recipients: { to, cc: [] } } : { ok: false, error: "needs To" };
  },
}));
vi.mock("@invoice-builder/nextjs-invoice", () => ({
  createInvoiceActions: mocks.invoiceActions.mockImplementation(() => ({ createInvoice: "i" })),
  createInvoicePdfActions: mocks.invoicePdfActions.mockImplementation(() => ({ requestInvoicePdf: "pdf" })),
}));
vi.mock("@invoice-builder/nextjs-statement", () => ({
  createStatementActions: mocks.statementActions.mockImplementation(() => ({ generateStatement: "g" })),
}));
vi.mock("@invoice-builder/nextjs-client-portal", () => ({
  createPortalActions: mocks.portalActions.mockImplementation(() => ({ sendPortalLink: "p" })),
}));
vi.mock("@invoice-builder/nextjs-payments", () => ({
  createPaymentsActions: mocks.paymentsActions.mockImplementation(() => ({ beginSetup: "b", enableAutopay: "e", disableAutopay: "d" })),
}));
vi.mock("./services", () => ({
  createWorkspaceServices: () => ({
    getCsvJobService: async () => ({ startExport: mocks.startExport }),
    getCustomerService: async () => ({
      remove: mocks.remove,
      getContacts: mocks.getContacts,
      listSummaries: mocks.listSummaries,
    }),
    getInvoiceService: async () => ({
      hasInvoicesForCustomer: mocks.hasInvoicesForCustomer,
      lastInvoiceDates: mocks.lastInvoiceDates,
      openRowsByCustomer: mocks.openRowsByCustomer,
      latePayerIds: mocks.latePayerIds,
      get: mocks.getInvoice,
    }),
    getNotifier: () => ({ send: mocks.send }),
    getStatementService: "statement-service-getter",
    getPortalService: "portal-service-getter",
    getSyncService: "sync-service-getter",
    getPaymentsService: "payments-service-getter",
    customerRecords: mocks.customerRecords,
  }),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

import { createAutopayActions, createCustomerRecordActions, createWorkspaceActions } from "./actions";

const { deleteCustomer, sendInvoiceEmail, startCustomerExport, ...rest } = createWorkspaceActions("freelancers");
const customerCalls = mocks.customerActions.mock.calls.length;
const customerCall = mocks.customerActions.mock.calls[0];
const invoiceCalls = mocks.invoiceActions.mock.calls.length;
const statementCall = mocks.statementActions.mock.calls[0];
const syncCall = mocks.syncActions.mock.calls[0];
const portalCall = mocks.portalActions.mock.calls[0];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSession.mockResolvedValue({ userId: "u1", email: "a@b.co" });
});

describe("createWorkspaceActions", () => {
  it("combines the customer and invoice actions", () => {
    expect(rest).toEqual({ createCustomer: "c", syncProvider: "s", createInvoice: "i", requestInvoicePdf: "pdf", sendPortalLink: "p", generateStatement: "g" });
    expect(syncCall?.slice(0, 2)).toEqual(["sync-service-getter", mocks.headers]);
    expect([customerCalls, invoiceCalls]).toEqual([1, 1]);
    expect(customerCall?.[1]).toBeTypeOf("function");
    expect(statementCall?.[0]).toBe("statement-service-getter");
    expect(portalCall?.[0]).toBe("portal-service-getter");
    expect(portalCall?.[1]).toEqual(expect.objectContaining({ requireSession: mocks.requireSession }));
  });
});

describe("startCustomerExport", () => {
  const customers = [
    { id: "1", name: "Bravo", billingEmail: "b@x.test", currency: "USD", tags: ["vip"], archived: false },
    { id: "2", name: "Alpha", billingEmail: "a@x.test", currency: "SGD", tags: [], archived: false },
    { id: "3", name: "Old", billingEmail: "o@x.test", currency: "EUR", tags: ["vip"], archived: true },
    { id: "4", name: "=EVIL()", billingEmail: "e@x.test", currency: "GBP", tags: [], archived: false },
  ];
  const names = async (search: string) => {
    await startCustomerExport(search);
    return (mocks.startExport.mock.calls.at(-1)?.[1] as { name: string }[]).map((row) => row.name);
  };

  beforeEach(() => {
    mocks.listSummaries.mockResolvedValue(customers);
    mocks.lastInvoiceDates.mockResolvedValue(new Map());
    mocks.latePayerIds.mockResolvedValue(new Set(["2"]));
    mocks.startExport.mockResolvedValue({ ok: true, jobId: "j1" });
    const owed = { status: "issued", currency: "ZAR", total: 500, balance: 500 };
    mocks.openRowsByCustomer.mockResolvedValue(new Map([["4", [owed]]]));
  });

  it("queues the signed-in user's own customers and returns the job", async () => {
    expect(await startCustomerExport("")).toEqual({ ok: true, jobId: "j1" });
    expect(mocks.listSummaries).toHaveBeenCalledWith("u1");
    expect(mocks.lastInvoiceDates).toHaveBeenCalledWith("u1");
    expect(mocks.startExport).toHaveBeenCalledWith("u1", expect.any(Array));
    expect(await names("")).toEqual(["=EVIL()", "Alpha", "Bravo"]);
  });

  it("shapes each customer the way the worker writes the file", async () => {
    await startCustomerExport("q=bravo");
    expect(mocks.startExport.mock.calls.at(-1)?.[1]).toEqual([
      { name: "Bravo", billingEmail: "b@x.test", address: "", taxId: "", currency: "USD", tags: ["vip"], archived: false, created: "" },
    ]);
  });

  it("applies the list's search, tag filter, archived state and sort", async () => {
    expect(await names("tag=VIP")).toEqual(["Bravo"]);
    expect(await names("tag=vip&archived=1")).toEqual(["Bravo", "Old"]);
    expect(await names("q=alp")).toEqual(["Alpha"]);
    expect(await names("late=1")).toEqual(["Alpha"]);
    expect(mocks.latePayerIds).toHaveBeenCalledWith("u1");
    expect(await names("sort=name&dir=desc")).toEqual(["Bravo", "Alpha", "=EVIL()"]);
    // By currency code of what is owed: SGD, USD, then =EVIL()'s ZAR.
    expect(await names("sort=outstanding")).toEqual(["Alpha", "Bravo", "=EVIL()"]);
  });

  it("returns the service's refusal as is", async () => {
    mocks.startExport.mockResolvedValue({ ok: false, error: "too many" });
    expect(await startCustomerExport("")).toEqual({ ok: false, error: "too many" });
  });

  it("requires a session before reading anything", async () => {
    mocks.requireSession.mockRejectedValue(new Error("redirect"));
    await expect(startCustomerExport("")).rejects.toThrow("redirect");
    expect(mocks.listSummaries).not.toHaveBeenCalled();
    expect(mocks.startExport).not.toHaveBeenCalled();
  });
});

describe("deleteCustomer", () => {
  it("deletes a customer without invoices and returns to the list", async () => {
    mocks.remove.mockResolvedValue("deleted");
    await expect(deleteCustomer("ABC")).rejects.toThrow("REDIRECT:/customers");
    expect(mocks.remove).toHaveBeenCalledWith("u1", "ABC", expect.any(Function));
  });

  it("asks the invoice domain, with the lowercase id, whether the customer has invoices", async () => {
    mocks.hasInvoicesForCustomer.mockResolvedValue(true);
    mocks.remove.mockImplementation(async (_o: string, _i: string, has: () => Promise<boolean>) =>
      (await has()) ? "hasInvoices" : "deleted",
    );
    await expect(deleteCustomer("ABC")).rejects.toThrow("REDIRECT:/customers/ABC?delete=refused");
    expect(mocks.hasInvoicesForCustomer).toHaveBeenCalledWith("u1", "abc");
  });

  it("responds 404 when the customer is missing or not owned", async () => {
    mocks.remove.mockResolvedValue("notFound");
    await expect(deleteCustomer("abc")).rejects.toThrow("NOT_FOUND");
  });

  it("does nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(deleteCustomer("abc")).rejects.toThrow("REDIRECT:/login");
    expect(mocks.remove).not.toHaveBeenCalled();
  });
});

const invoice = { customerId: "c1", currency: "USD", paymentTerms: "30", billingAddress: "1 Main St" };
const ann = { id: "k1", name: "Ann", email: "ann@acme.test", role: "AP", recipient: "to" };
const customer = { name: "Acme", billingEmail: "ap@acme.test", contacts: [ann] };
const form = (fields: Record<string, string> = {}) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    data.set(key, value);
  }
  return data;
};

function stubEmail() {
  mocks.getInvoice.mockResolvedValue(invoice);
  mocks.getContacts.mockResolvedValue(customer);
  mocks.send.mockResolvedValue(undefined);
}

describe("sendInvoiceEmail", () => {
  beforeEach(stubEmail);

  it("sends a plain message to the saved To and CC contacts of the invoice's customer", async () => {
    expect(await sendInvoiceEmail("inv1", undefined, form())).toEqual({
      sent: { to: ["ann@acme.test"], cc: [] },
    });
    expect(mocks.getInvoice).toHaveBeenCalledWith("u1", "inv1");
    expect(mocks.getContacts).toHaveBeenCalledWith("u1", "c1");
    expect(mocks.send).toHaveBeenCalledWith({
      to: ["ann@acme.test"],
      cc: [],
      subject: "Invoice for Acme",
      text: "Hello,\n\nHere is your invoice for Acme.\nCurrency: USD\nPayment terms: 30 days\n\n1 Main St",
    });
  });

  it("applies this send's choices over the saved defaults, ignoring non-text values", async () => {
    mocks.getContacts.mockResolvedValue({
      ...customer,
      contacts: [ann, { ...ann, id: "k2", email: "bob@acme.test", recipient: "cc" }],
    });
    const data = form({ "recipient-k1": "none" });
    data.set("recipient-k2", new File([], "x"));
    expect(await sendInvoiceEmail("inv1", undefined, data)).toEqual({ error: "needs To" });
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("falls back to the billing email when the customer has no contacts", async () => {
    mocks.getContacts.mockResolvedValue({ ...customer, contacts: [] });
    expect(await sendInvoiceEmail("inv1", undefined, form())).toEqual({
      sent: { to: ["ap@acme.test"], cc: [] },
    });
  });
});

describe("sendInvoiceEmail failures", () => {
  beforeEach(stubEmail);

  it.each([
    ["an Error", new Error("Email sending is not configured: missing environment variable X"), "Email sending is not configured: missing environment variable X"],
    ["something else", "boom", "The email could not be sent"],
  ])("reports a failed send (%s) without throwing", async (_label, failure, message) => {
    mocks.send.mockRejectedValue(failure);
    expect(await sendInvoiceEmail("inv1", undefined, form())).toEqual({ error: message });
  });

  it("is not found for a missing invoice or a missing customer", async () => {
    mocks.getInvoice.mockResolvedValue(null);
    await expect(sendInvoiceEmail("inv1", undefined, form())).rejects.toThrow("NOT_FOUND");
    expect(mocks.getContacts).not.toHaveBeenCalled();
    mocks.getInvoice.mockResolvedValue(invoice);
    mocks.getContacts.mockResolvedValue(null);
    await expect(sendInvoiceEmail("inv1", undefined, form())).rejects.toThrow("NOT_FOUND");
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("does nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(sendInvoiceEmail("inv1", undefined, form())).rejects.toThrow("REDIRECT:/login");
    expect(mocks.getInvoice).not.toHaveBeenCalled();
  });
});

describe("createAutopayActions", () => {
  it("builds the payments actions over this app's payments service", () => {
    expect(createAutopayActions("freelancers")).toEqual({ beginSetup: "b", enableAutopay: "e", disableAutopay: "d" });
    expect(mocks.paymentsActions).toHaveBeenCalledWith("payments-service-getter");
  });
});

describe("createCustomerRecordActions", () => {
  it("returns the record actions for the kinds the app tracks", () => {
    mocks.customerRecords.mockReturnValue({ actions: "record-actions" });
    expect(createCustomerRecordActions("freelancers", [])).toBe("record-actions");
    expect(mocks.customerRecords).toHaveBeenCalledWith([]);
  });
});
