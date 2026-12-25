// @vitest-environment node
import { createDeliveryService, createDeliveryStore } from "@invoice-builder/nextjs-invoice";
import { createNotifier, type NotificationEnv } from "@invoice-builder/nextjs-notification";
import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createRetryInvoiceEmail, createSendInvoiceEmail } from "./customer-invoice-actions";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: vi.fn(),
}));
const locale = vi.hoisted(() => ({ language: "en" as "en" | "my" }));
vi.mock("@invoice-builder/nextjs-app-shell/i18n/server", () => ({ getLanguage: async () => locale.language }));
const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ refresh }));

const KEY = "00000000-0000-4000-8000-000000000001";
const RESEND: NotificationEnv = { NOTIFICATION_RESEND_API_KEY: "secret-key", NOTIFICATION_FROM: "f@me.test" };
const ready = {
  ok: true,
  customerId: "c1",
  pdf: Buffer.from("%PDF-1 stored"),
  filename: "invoice-INV-0001.pdf",
  invoice: {
    number: "INV-0001",
    dueDate: "2026-04-03T00:00:00.000Z",
    sellerName: "Seller Ltd",
    customerName: "Acme",
    currency: "USD",
    totals: { total: 10700 },
  },
};
const contact = { id: "k1", name: "Ann", email: "ann@acme.test", role: "AP", recipient: "to" };

let server: MongoMemoryServer;
let client: MongoClient;
let database = 0;
let store: ReturnType<typeof createDeliveryStore>;
let env: NotificationEnv;
const mocks = { issuedEmail: vi.fn(), getContacts: vi.fn() };
const fetchImpl = vi.fn<typeof fetch>();

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  client = await new MongoClient(server.getUri()).connect();
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

beforeEach(async () => {
  vi.resetAllMocks();
  locale.language = "en";
  vi.stubGlobal("fetch", fetchImpl);
  env = RESEND;
  store = createDeliveryStore(client.db(`actions_${database++}`));
  await store.ensureIndexes();
  mocks.issuedEmail.mockResolvedValue(ready);
  mocks.getContacts.mockResolvedValue({ billingEmail: "ap@acme.test", contacts: [contact] });
  fetchImpl.mockImplementation(async () => new Response("{}"));
});

afterEach(() => vi.unstubAllGlobals());

type Arguments = Parameters<typeof createSendInvoiceEmail>;
const auth = { requireSession: async () => ({ userId: "u1" }) } as unknown as Arguments[0];
const services = {
  getInvoicePdfService: async () => ({ issuedEmail: mocks.issuedEmail }),
  getCustomerService: async () => ({ getContacts: mocks.getContacts }),
  getDeliveryService: async () => createDeliveryService({ deliveries: store }),
  getNotifier: () => createNotifier(env),
} as unknown as Arguments[1];

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => data.set(name, value));
  return data;
};
const send = (key = KEY, invoiceId = "ab1") =>
  createSendInvoiceEmail(auth, services, "customer")(invoiceId, undefined, form({ deliveryKey: key }));
const list = () => createDeliveryService({ deliveries: store }).list("u1", "ab1");
const retry = async (deliveryId?: string) =>
  createRetryInvoiceEmail(auth, services, "customer")("AB1", undefined, form({ deliveryId: deliveryId ?? (await list())[0].id }));
const answer = (status: number) => fetchImpl.mockResolvedValueOnce(new Response("provider text for ann@acme.test", { status }));
const request = (call: number) => fetchImpl.mock.calls[call][1] as RequestInit;
const sentTo = (call: number) => JSON.parse(String(request(call).body)).to;

describe("sending an invoice email", () => {
  it("records a successful send and refreshes the page", async () => {
    expect(await send()).toEqual({ sent: { to: ["ann@acme.test"], cc: [] } });
    expect(await list()).toMatchObject([{ status: "sent", to: ["ann@acme.test"] }]);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("records a rejection with fixed words only", async () => {
    answer(422);
    const error = "The email provider rejected the message (HTTP 422)";
    expect(await send()).toEqual({ error });
    const [delivery] = await list();
    expect(delivery).toMatchObject({ status: "failed", attempts: [{ outcome: "failed", message: error }] });
    expect(JSON.stringify(delivery.attempts)).not.toContain("provider text");
  });

  it("records missing configuration as failed, naming the setting but not its value", async () => {
    env = { NOTIFICATION_RESEND_API_KEY: "secret-key" };
    expect(await send()).toEqual({ error: "Email sending is not configured: missing environment variable NOTIFICATION_FROM" });
    expect(await list()).toMatchObject([{ status: "failed" }]);
    expect(JSON.stringify(await list())).not.toContain("secret-key");
  });

  it("records an unreachable provider as unconfirmed", async () => {
    fetchImpl.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await send()).toEqual({ error: "The email provider could not be reached" });
    expect(await list()).toMatchObject([{ status: "unconfirmed" }]);
  });

});

describe("submitting an invoice email again", () => {
  it("sends a repeated submission once", async () => {
    await Promise.all([send(), send()]);
    expect(await send()).toEqual({ sent: { to: ["ann@acme.test"], cc: [] } });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(await list()).toHaveLength(1);
  });

  it("refuses a new send while one is in progress", async () => {
    let release!: (response: Response) => void;
    let called!: () => void;
    const calling = new Promise<void>((resolve) => (called = resolve));
    fetchImpl.mockImplementationOnce(() => {
      called();
      return new Promise<Response>((resolve) => (release = resolve));
    });
    const first = send();
    await calling;
    expect(await send("00000000-0000-4000-8000-000000000002")).toEqual({
      error: "An email for this invoice is already being sent.",
    });
    release(new Response("{}"));
    await first;
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it.each(["", "not-a-key", "x".repeat(300)])("stores nothing for the form key %j", async (key) => {
    expect(await send(key)).toEqual({ error: "Reload the page and try again." });
    expect(await list()).toEqual([]);
  });

  it("stores nothing when the invoice cannot be emailed or nobody is chosen", async () => {
    mocks.issuedEmail.mockResolvedValueOnce({ ok: false, error: "A void invoice cannot be emailed." });
    expect(await send()).toEqual({ error: "A void invoice cannot be emailed." });
    mocks.getContacts.mockResolvedValueOnce({ billingEmail: "ap@acme.test", contacts: [{ ...contact, recipient: "none" }] });
    expect(await send()).toHaveProperty("error");
    expect(await list()).toEqual([]);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe("retrying an invoice email", () => {
  it("sends the same request with the same key to the stored recipients", async () => {
    fetchImpl.mockRejectedValueOnce(new TypeError("fetch failed"));
    await send();
    mocks.getContacts.mockResolvedValue({ billingEmail: "new@acme.test", contacts: [] });
    expect(await retry()).toEqual({ sent: { to: ["ann@acme.test"], cc: [] } });
    expect(request(1).body).toBe(request(0).body);
    expect(request(1).headers).toEqual(request(0).headers);
    expect(request(0).headers).toHaveProperty("Idempotency-Key", `invoice-delivery-${(await list())[0].id}`);
    expect(sentTo(1)).toEqual(["ann@acme.test"]);
    expect((await list())[0].attempts).toHaveLength(2);
  });

  it("does not send a voided invoice", async () => {
    answer(422);
    await send();
    mocks.issuedEmail.mockResolvedValue({ ok: false, error: "A void invoice cannot be emailed." });
    expect(await retry()).toEqual({ error: "A void invoice cannot be emailed." });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("does not send a delivery that was sent", async () => {
    await send();
    expect(await retry()).toEqual({ sent: { to: ["ann@acme.test"], cc: [] } });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("advises checking with the customer after the retention period", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    fetchImpl.mockRejectedValueOnce(new TypeError("fetch failed"));
    await send();
    vi.setSystemTime(Date.now() + 24 * 60 * 60 * 1000);
    expect(await retry()).toEqual({ error: expect.stringContaining("Check with the customer before sending again.") });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("is not found for another user's invoice or an unknown delivery", async () => {
    await expect(retry("000000000000000000000000")).rejects.toThrow("NOT_FOUND");
    mocks.issuedEmail.mockResolvedValue(null);
    await expect(retry("000000000000000000000000")).rejects.toThrow("NOT_FOUND");
    await expect(send()).rejects.toThrow("NOT_FOUND");
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe("sending an invoice email in Burmese, for an app that bills clients", () => {
  beforeEach(() => {
    locale.language = "my";
  });

  const sendForClient = (key = KEY) =>
    createSendInvoiceEmail(auth, services, "client")("ab1", undefined, form({ deliveryKey: key }));

  it("translates the stored provider failure, which is stored in English", async () => {
    answer(422);
    expect(await sendForClient()).toEqual({ error: expect.stringContaining("ငြင်းပယ်ခဲ့သည် (HTTP 422)") });
    expect((await list())[0].attempts[0].message).toBe("The email provider rejected the message (HTTP 422)");
  });

  it("asks for a reload without a delivery key", async () => {
    expect(await sendForClient("nope")).toEqual({ error: expect.stringContaining("ထပ်ကြိုးစားပါ") });
  });

  it("names the client when a retry is too late", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    fetchImpl.mockRejectedValueOnce(new TypeError("fetch failed"));
    await sendForClient();
    vi.setSystemTime(Date.now() + 24 * 60 * 60 * 1000);
    const late = await createRetryInvoiceEmail(auth, services, "client")("ab1", undefined, form({ deliveryId: (await list())[0].id }));
    expect(late).toEqual({ error: expect.stringContaining("ကလိုင်းယင့်") });
    vi.useRealTimers();
  });
});
