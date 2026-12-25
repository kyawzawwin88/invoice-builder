import { MongoClient } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import type { InvoiceRow } from "@invoice-builder/nextjs-invoice/status";
import type { EmailMessage } from "@invoice-builder/nextjs-notification";
import { createPortalService, type PortalSubject } from "./service";
import { createPortalStore } from "./store";
import { startMongo } from "./test-support";

/** `balance` is in minor units and is owed only while the invoice is open. */
export const row = (id: string, status: InvoiceRow["status"], balance = 0, currency = "USD"): InvoiceRow => ({
  id,
  status,
  currency,
  total: balance,
  balance: status === "paid" || status === "draft" || status === "void" ? 0 : balance,
  createdAt: new Date("2026-02-01T00:00:00Z"),
});

/** Two workspaces, each with its own customers; a customer id alone never reaches another workspace's data. */
export const subjects: Record<string, PortalSubject> = {
  "u1:c1": {
    customerName: "Acme",
    currency: "USD",
    recipient: "ap@acme.test",
    invoices: [row("i-draft", "draft", 500), row("i-open", "due-soon", 2500), row("i-late", "overdue", 0), row("i-paid", "paid", 10)],
  },
  "u1:c2": { customerName: "Other", currency: "USD", recipient: null, invoices: [row("i-c2", "overdue", 40)] },
  "u2:c1": { customerName: "Foreign", currency: "JPY", recipient: "x@y.test", invoices: [row("i-u2", "overdue", 900)] },
};

/** Starts one database server for the calling test file and returns its service builder. */
export function setupPortalService() {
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

  async function setup(overrides: Partial<Parameters<typeof createPortalService>[0]> = {}) {
    const store = createPortalStore(client.db(`svc_${dbCount++}`));
    await store.ensureIndexes();
    const clock = { now: new Date("2026-03-01T00:00:00Z") };
    const sent: EmailMessage[] = [];
    const paid: string[] = [];
    const payInvoice = vi.fn(async () => ({ status: "succeeded", chargeRef: "ch", duplicate: false }) as const);
    const markPaid = async (ownerId: string, invoiceId: string) => (paid.push(`${ownerId}:${invoiceId}`), true);
    const service = createPortalService({
      store,
      loadSubject: async (ownerId, customerId) => subjects[`${ownerId}:${customerId}`] ?? null,
      notifier: { send: async (message) => void sent.push(message) },
      linkUrl: (token) => `http://portal.test/portal/login/${token}`,
      payment: { payInvoice, markPaid },
      now: () => clock.now,
      ...overrides,
    });
    const tokenOf = (message: EmailMessage) => message.text.match(/login\/(\S+)/)?.[1] as string;
    return { store, service, clock, sent, paid, payInvoice, tokenOf };
  }

  return setup;
}
