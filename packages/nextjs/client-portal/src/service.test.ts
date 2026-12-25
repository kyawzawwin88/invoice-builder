// @vitest-environment node
import { MongoClient } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import type { InvoiceRow } from "@invoice-builder/nextjs-invoice/status";
import type { EmailMessage } from "@invoice-builder/nextjs-notification";
import {
  LINK_TTL_MS,
  SESSION_TTL_MS,
  createPortalService,
  toMinorUnits,
  type PortalSubject,
} from "./service";
import { createPortalStore } from "./store";
import { hashToken } from "./token";
import { startMongo } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let dbCount = 0;

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
});
afterAll(async () => {
  await client.close();
  await server.stop();
});

const row = (id: string, status: InvoiceRow["status"], amount = 0): InvoiceRow => ({
  id,
  status,
  amount,
  createdAt: new Date("2026-02-01T00:00:00Z"),
});

/** Two workspaces, each with its own customers; a customer id alone never reaches another workspace's data. */
const subjects: Record<string, PortalSubject> = {
  "u1:c1": {
    customerName: "Acme",
    currency: "USD",
    recipient: "ap@acme.test",
    invoices: [row("i-draft", "draft", 5), row("i-open", "due-soon", 25), row("i-late", "overdue", 0), row("i-paid", "paid", 10)],
  },
  "u1:c2": { customerName: "Other", currency: "USD", recipient: null, invoices: [row("i-c2", "overdue", 40)] },
  "u2:c1": { customerName: "Foreign", currency: "JPY", recipient: "x@y.test", invoices: [row("i-u2", "overdue", 900)] },
};

async function setup(overrides: Partial<Parameters<typeof createPortalService>[0]> = {}) {
  const store = createPortalStore(client.db(`svc_${dbCount++}`));
  await store.ensureIndexes();
  const clock = { now: new Date("2026-03-01T00:00:00Z") };
  const sent: EmailMessage[] = [];
  const paid: string[] = [];
  const payInvoice = vi.fn(async () => ({ status: "succeeded", chargeRef: "ch", duplicate: false }) as const);
  const service = createPortalService({
    store,
    loadSubject: async (ownerId, customerId) => subjects[`${ownerId}:${customerId}`] ?? null,
    notifier: { send: async (message) => void sent.push(message) },
    linkUrl: (token) => `http://portal.test/portal/login/${token}`,
    payInvoice,
    markPaid: async (ownerId, invoiceId) => (paid.push(`${ownerId}:${invoiceId}`), true),
    now: () => clock.now,
    ...overrides,
  });
  const tokenOf = (message: EmailMessage) => message.text.match(/login\/(\S+)/)?.[1] as string;
  return { store, service, clock, sent, paid, payInvoice, tokenOf };
}

describe("toMinorUnits", () => {
  it("uses the currency's own decimals", () => {
    expect(toMinorUnits(25.5, "USD")).toBe(2550);
    expect(toMinorUnits(900, "JPY")).toBe(900);
  });
});

describe("sendLink", () => {
  it("emails the customer a link that expires in 7 days and stores only its hash", async () => {
    const { service, store, sent, tokenOf } = await setup();
    expect(await service.sendLink("u1", "c1")).toEqual({ ok: true, sentTo: "ap@acme.test" });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: ["ap@acme.test"], cc: [] });
    const token = tokenOf(sent[0] as EmailMessage);
    const stored = await store.findLinkByHash(hashToken(token));
    expect(stored).toMatchObject({ ownerId: "u1", customerId: "c1", sentTo: "ap@acme.test" });
    const doc = stored as NonNullable<typeof stored>;
    expect(doc.expiresAt.getTime() - doc.createdAt.getTime()).toBe(LINK_TTL_MS);
    expect(JSON.stringify(stored)).not.toContain(token);
  });

  it("does not send for a customer that is not in the workspace", async () => {
    const { service, sent } = await setup();
    expect(await service.sendLink("u3", "c1")).toEqual({ ok: false, notFound: true });
    expect(await service.sendLink("u1", "u2-only")).toEqual({ ok: false, notFound: true });
    expect(sent).toHaveLength(0);
  });

  it("needs an email address", async () => {
    const { service, sent, store } = await setup();
    expect(await service.sendLink("u1", "c2")).toMatchObject({ ok: false, error: expect.stringContaining("email address") });
    expect(sent).toHaveLength(0);
    expect(await store.listLinks("u1", "c2")).toEqual([]);
  });

  it("revokes a link whose email could not be sent", async () => {
    const { service, store } = await setup({
      notifier: {
        send: async () => {
          throw new Error("smtp secret");
        },
      },
    });
    expect(await service.sendLink("u1", "c1")).toEqual({ ok: false, error: "The email could not be sent" });
    const [link] = await store.listLinks("u1", "c1");
    expect(link?.revokedAt).toBeInstanceOf(Date);
  });
});

describe("links and sessions", () => {
  it("lists links with their state, only for the workspace's own customer", async () => {
    const { service, clock, sent } = await setup();
    await service.sendLink("u1", "c1");
    clock.now = new Date(clock.now.getTime() + 1000);
    await service.sendLink("u1", "c1");
    const [newest] = (await service.listLinks("u1", "c1")) ?? [];
    expect(newest?.state).toBe("active");
    await service.revokeLink("u1", newest?.id as string);
    clock.now = new Date(clock.now.getTime() + LINK_TTL_MS);
    expect((await service.listLinks("u1", "c1"))?.map((link) => link.state).sort()).toEqual(["expired", "revoked"]);
    expect(await service.listLinks("u3", "c1")).toBeNull();
    expect(sent).toHaveLength(2);
  });

  it("starts a session of at most a day that resolves to its own customer and workspace", async () => {
    const { service, sent, tokenOf, clock } = await setup();
    await service.sendLink("u1", "c1");
    const started = await service.startSession(tokenOf(sent[0] as EmailMessage));
    expect(started?.expiresAt.getTime()).toBe(clock.now.getTime() + SESSION_TTL_MS);
    expect(await service.resolve(started?.token as string)).toEqual({ ownerId: "u1", customerId: "c1" });
    // the link can be reused until it expires
    expect(await service.startSession(tokenOf(sent[0] as EmailMessage))).not.toBeNull();
  });

  it("never outlives its link", async () => {
    const { service, sent, tokenOf, clock } = await setup();
    await service.sendLink("u1", "c1");
    clock.now = new Date(clock.now.getTime() + LINK_TTL_MS - 1000);
    const started = await service.startSession(tokenOf(sent[0] as EmailMessage));
    expect(started?.expiresAt.getTime()).toBe(clock.now.getTime() + 1000);
  });

});

describe("link and session revocation", () => {
  it("rejects an unknown, an expired and a revoked link", async () => {
    const { service, sent, tokenOf, clock } = await setup();
    expect(await service.startSession("never-issued")).toBeNull();
    await service.sendLink("u1", "c1");
    clock.now = new Date(clock.now.getTime() + 1000);
    await service.sendLink("u1", "c1");
    const [second, first] = (await service.listLinks("u1", "c1")) ?? [];
    expect(await service.revokeLink("u1", second?.id as string)).toBe(true);
    expect(await service.startSession(tokenOf(sent[1] as EmailMessage))).toBeNull();
    clock.now = new Date(clock.now.getTime() + LINK_TTL_MS);
    expect(first?.state).toBe("active"); // listed before the clock moved
    expect(await service.startSession(tokenOf(sent[0] as EmailMessage))).toBeNull();
  });

  it("rejects another workspace revoking a link, and keeps the link usable", async () => {
    const { service, sent, tokenOf } = await setup();
    await service.sendLink("u1", "c1");
    const [link] = (await service.listLinks("u1", "c1")) ?? [];
    expect(await service.revokeLink("u2", link?.id as string)).toBe(false);
    expect(await service.startSession(tokenOf(sent[0] as EmailMessage))).not.toBeNull();
  });

  it("stops a session when its link is revoked or the session expires or ends", async () => {
    const { service, sent, tokenOf, clock } = await setup();
    await service.sendLink("u1", "c1");
    const [link] = (await service.listLinks("u1", "c1")) ?? [];
    const one = await service.startSession(tokenOf(sent[0] as EmailMessage));
    const two = await service.startSession(tokenOf(sent[0] as EmailMessage));
    const three = await service.startSession(tokenOf(sent[0] as EmailMessage));
    await service.endSession(three?.token as string);
    expect(await service.resolve(three?.token as string)).toBeNull();
    expect(await service.resolve("unknown")).toBeNull();
    expect(await service.resolve(one?.token as string)).not.toBeNull();
    await service.revokeLink("u1", link?.id as string);
    expect(await service.resolve(one?.token as string)).toBeNull();
    clock.now = new Date(clock.now.getTime() + SESSION_TTL_MS + 1);
    expect(await service.resolve(two?.token as string)).toBeNull();
  });
});

describe("overview", () => {
  it("shows the customer's issued invoices and open-invoice statement, never drafts", async () => {
    const { service } = await setup();
    const overview = await service.overview({ ownerId: "u1", customerId: "c1" });
    expect(overview?.customerName).toBe("Acme");
    expect(overview?.invoices.map((invoice) => invoice.id)).toEqual(["i-open", "i-late", "i-paid"]);
    expect(overview?.statement.invoices.map((line) => line.id).sort()).toEqual(["i-late", "i-open"]);
    expect(overview?.statement.balance).toBe(25);
  });

  it("sees only its own workspace's customer: same customer id, other workspace", async () => {
    const { service } = await setup();
    expect((await service.overview({ ownerId: "u2", customerId: "c1" }))?.customerName).toBe("Foreign");
    expect((await service.overview({ ownerId: "u2", customerId: "c1" }))?.invoices.map((i) => i.id)).toEqual(["i-u2"]);
    expect(await service.overview({ ownerId: "u3", customerId: "c1" })).toBeNull();
  });
});

describe("pay", () => {
  const mine = { ownerId: "u1", customerId: "c1" };

  it("charges an open invoice once in minor units and marks it paid", async () => {
    const { service, payInvoice, paid } = await setup();
    expect(await service.pay(mine, "i-open", "tok_visa")).toEqual({ ok: true });
    expect(payInvoice).toHaveBeenCalledWith("u1", {
      customerId: "c1",
      invoiceId: "i-open",
      amountMinor: 2500,
      currency: "USD",
      setupToken: "tok_visa",
    });
    expect(paid).toEqual(["u1:i-open"]);
  });

  it("treats an issued invoice as open", async () => {
    const subject = { ...subjects["u1:c1"]!, invoices: [row("i-new", "issued", 3)] };
    const { service, paid } = await setup({ loadSubject: async () => subject });
    expect((await service.overview(mine))?.statement.invoices).toMatchObject([{ id: "i-new", status: "issued" }]);
    expect(await service.pay(mine, "i-new", "tok_visa")).toEqual({ ok: true });
    expect(paid).toEqual(["u1:i-new"]);
  });

  it("denies another customer's and another workspace's invoice as not found, before any charge", async () => {
    const { service, payInvoice, paid } = await setup();
    expect(await service.pay(mine, "i-c2", "tok_visa")).toEqual({ ok: false, notFound: true });
    expect(await service.pay(mine, "i-u2", "tok_visa")).toEqual({ ok: false, notFound: true });
    expect(await service.pay({ ownerId: "u3", customerId: "c1" }, "i-open", "tok_visa")).toEqual({ ok: false, notFound: true });
    expect(payInvoice).not.toHaveBeenCalled();
    expect(paid).toEqual([]);
  });

  it("shows a void invoice outside the statement and never charges it", async () => {
    const { service, payInvoice, paid } = await setup({
      loadSubject: async () => ({ customerName: "Acme", currency: "USD", recipient: null, invoices: [row("i-void", "void", 40)] }),
    });
    const overview = await service.overview(mine);
    expect(overview?.invoices).toMatchObject([{ id: "i-void", status: "void" }]);
    expect(overview?.statement).toEqual({ invoices: [], balance: 0 });
    expect(await service.pay(mine, "i-void", "tok")).toEqual({ ok: false, error: "This invoice is not open for payment" });
    expect(payInvoice).not.toHaveBeenCalled();
    expect(paid).toEqual([]);
  });

  it("refuses drafts, paid invoices and invoices without an amount", async () => {
    const { service, payInvoice } = await setup();
    expect(await service.pay(mine, "i-draft", "tok_visa")).toMatchObject({ ok: false, error: expect.stringContaining("not open") });
    expect(await service.pay(mine, "i-paid", "tok_visa")).toMatchObject({ ok: false, error: expect.stringContaining("not open") });
    expect(await service.pay(mine, "i-late", "tok_visa")).toMatchObject({ ok: false, error: expect.stringContaining("no amount") });
    expect(payInvoice).not.toHaveBeenCalled();
  });

  it.each([
    [{ status: "notFound" }, { ok: false, notFound: true }],
    [{ status: "rejected", error: "bad token" }, { ok: false, error: "bad token" }],
    [{ status: "pending" }, { ok: false, error: expect.stringContaining("still being processed") }],
    [{ status: "failed", reason: "card_declined", duplicate: false }, { ok: false, error: expect.stringContaining("declined") }],
  ])("reports payment result %j without marking paid", async (result, expected) => {
    const { service, paid } = await setup({ payInvoice: async () => result as never });
    expect(await service.pay(mine, "i-open", "tok_visa")).toEqual(expected);
    expect(paid).toEqual([]);
  });
});
