// @vitest-environment node
import { createNotifier, type NotificationEnv } from "@invoice-builder/nextjs-notification";
import { createSendInvoiceEmail } from "./customer-invoice-actions";

type Arguments = Parameters<typeof createSendInvoiceEmail>;

const invoice = { customerId: "c1", currency: "USD", paymentTerms: "30", billingAddress: "1 Main St" };
const customer = { name: "Acme", billingEmail: "ap@acme.test", contacts: [] };

/** The action over the real notifier, so the adapter is chosen from `env` as in the app. */
function sendWith(env: NotificationEnv) {
  const auth = { requireSession: async () => ({ userId: "u1" }) } as unknown as Arguments[0];
  const services = {
    getInvoiceService: async () => ({ get: async () => invoice }),
    getCustomerService: async () => ({ getContacts: async () => customer }),
    getNotifier: () => createNotifier(env),
  } as unknown as Arguments[1];
  return createSendInvoiceEmail(auth, services)("inv1", undefined, new FormData());
}

describe("sendInvoiceEmail with the configured mail transport", () => {
  afterEach(() => vi.restoreAllMocks());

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
