// @vitest-environment node
import type { DeliveryService } from "@invoice-builder/nextjs-invoice";
import { createNotifier, NotificationError, type NotificationEnv } from "@invoice-builder/nextjs-notification";
import { createSendInvoiceEmail } from "./customer-invoice-actions";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: vi.fn(),
}));

const locale = vi.hoisted(() => ({ language: "en" as "en" | "my" }));
vi.mock("@invoice-builder/nextjs-app-shell/i18n/server", () => ({ getLanguage: async () => locale.language }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));

type Arguments = Parameters<typeof createSendInvoiceEmail>;

const invoice = {
  number: "INV-0001",
  issuedAt: "2026-03-04T00:00:00.000Z",
  dueDate: "2026-04-03T00:00:00.000Z",
  sellerName: "Seller Ltd",
  customerName: "Acme as issued",
  currency: "USD",
  totals: { subtotal: 10000, tax: 700, total: 10700 },
};
const ready = { ok: true, invoice, customerId: "c1", pdf: Buffer.from("%PDF-1 stored"), filename: "invoice-INV-0001.pdf" };
const ann = { id: "k1", name: "Ann", email: "ann@acme.test", role: "AP", recipient: "to" };
const bob = { id: "k2", name: "Bob", email: "bob@acme.test", role: "CFO", recipient: "cc" };
const customer = { name: "Acme renamed", billingEmail: "ap@acme.test", contacts: [ann, bob] };
const attachments = [{ filename: "invoice-INV-0001.pdf", contentType: "application/pdf", content: ready.pdf.toString("base64") }];

const mocks = { requireSession: vi.fn(), issuedEmail: vi.fn(), getContacts: vi.fn(), send: vi.fn() };
const KEY = "00000000-0000-4000-8000-000000000001";

/** Stands in for the delivery records, which have their own tests: it only calls the provider. */
const deliveries = {
  send: async (...[, , { to, cc }, transmit]: Parameters<DeliveryService["send"]>) => {
    const result = await transmit({ to, cc }, "delivery-key");
    return result.outcome === "sent" ? { status: "sent", to, cc } : { status: result.outcome, message: result.message };
  },
};

const action = (notifier: () => unknown = () => ({ send: mocks.send })) =>
  createSendInvoiceEmail(
    { requireSession: mocks.requireSession } as unknown as Arguments[0],
    {
      getInvoicePdfService: async () => ({ issuedEmail: mocks.issuedEmail }),
      getCustomerService: async () => ({ getContacts: mocks.getContacts }),
      getNotifier: notifier,
      getDeliveryService: async () => deliveries,
    } as unknown as Arguments[1],
    "customer",
  );

const form = (fields: Record<string, string> = {}) => {
  const data = new FormData();
  data.set("deliveryKey", KEY);
  for (const [key, value] of Object.entries(fields)) {
    data.set(key, value);
  }
  return data;
};
const send = (data = form()) => action()("inv1", undefined, data);

beforeEach(() => {
  vi.resetAllMocks();
  mocks.requireSession.mockResolvedValue({ userId: "u1" });
  mocks.issuedEmail.mockResolvedValue(ready);
  mocks.getContacts.mockResolvedValue(customer);
});

afterEach(() => vi.restoreAllMocks());

describe("sendInvoiceEmail", () => {
  it("sends one email with the stored PDF and the issued values to the saved To and CC", async () => {
    expect(await send()).toEqual({ sent: { to: ["ann@acme.test"], cc: ["bob@acme.test"] } });
    expect(mocks.issuedEmail).toHaveBeenCalledWith("u1", "inv1");
    expect(mocks.getContacts).toHaveBeenCalledWith("u1", "c1");
    expect(mocks.send).toHaveBeenCalledTimes(1);
    expect(mocks.send).toHaveBeenCalledWith({
      to: ["ann@acme.test"],
      cc: ["bob@acme.test"],
      subject: "Invoice INV-0001 for Acme as issued",
      text: "Hello,\n\nPlease find attached invoice INV-0001 for Acme as issued.\nInvoice total: USD 107.00\nDue date: Apr 3, 2026\n\nSeller Ltd",
      attachments,
      idempotencyKey: "delivery-key",
    });
  });

  it("applies this send's choices over the saved defaults, ignoring non-text values and other fields", async () => {
    const data = form({ "recipient-k1": "none", filename: "evil.pdf", to: "x@evil.test" });
    data.set("recipient-k2", new File([], "x"));
    expect(await send(data)).toEqual({ error: "Choose at least one contact to receive invoice emails as To" });
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("falls back to the billing email when the customer has no contacts", async () => {
    mocks.getContacts.mockResolvedValue({ ...customer, contacts: [] });
    expect(await send()).toEqual({ sent: { to: ["ap@acme.test"], cc: [] } });
  });
});

describe("sendInvoiceEmail refusals", () => {
  it("returns why the invoice cannot be emailed, sending nothing", async () => {
    mocks.issuedEmail.mockResolvedValue({ ok: false, error: "Generate the PDF first, then send the invoice." });
    expect(await send()).toEqual({ error: "Generate the PDF first, then send the invoice." });
    expect(mocks.getContacts).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("is not found for a missing or foreign invoice, or a missing customer", async () => {
    mocks.issuedEmail.mockResolvedValue(null);
    await expect(send()).rejects.toThrow("NOT_FOUND");
    expect(mocks.getContacts).not.toHaveBeenCalled();
    mocks.issuedEmail.mockResolvedValue(ready);
    mocks.getContacts.mockResolvedValue(null);
    await expect(send()).rejects.toThrow("NOT_FOUND");
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("does nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(send()).rejects.toThrow("REDIRECT:/login");
    expect(mocks.issuedEmail).not.toHaveBeenCalled();
  });

  it.each([
    [new NotificationError("The email provider rejected the message (HTTP 500)", false), "The email provider rejected the message (HTTP 500)"],
    [new Error("provider text with ann@acme.test"), "The email could not be sent"],
    ["boom", "The email could not be sent"],
  ])("reports a failed send (%s) without reporting it as sent", async (failure, error) => {
    mocks.send.mockRejectedValue(failure);
    expect(await send()).toEqual({ error });
  });
});

describe("sendInvoiceEmail with the configured mail transport", () => {
  /** The action over the real notifier, so the adapter is chosen from `env` as in the app. */
  const sendWith = (env: NotificationEnv) => action(() => createNotifier(env))("inv1", undefined, form());

  it("returns the transport error without making a request", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(await sendWith({ NOTIFICATION_TRANSPORT: "mailput" })).toEqual({
      error: "Email sending is not configured: NOTIFICATION_TRANSPORT must be recording, mailpit or resend",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it.each([
    [{ NOTIFICATION_TRANSPORT: "mailpit" }, "The local mail server could not be reached. Check that Mailpit is running and that MAILPIT_URL is correct"],
    [{ NOTIFICATION_RESEND_API_KEY: "secret-key", NOTIFICATION_FROM: "f@me.test" }, "The email provider could not be reached"],
  ])("returns a failure when the connection is refused (%j)", async (env, error) => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("fetch failed"));
    expect(await sendWith(env)).toEqual({ error });
  });
});
