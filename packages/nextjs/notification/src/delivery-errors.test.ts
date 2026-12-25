import { createMailpitNotifier, createNotifier, createResendNotifier, NotificationError } from "./index";

const message = { to: ["a@x.test"], cc: [], subject: "s", text: "t" };
const answering = (status: number) => vi.fn<typeof fetch>(async () => new Response("provider text", { status }));
const failureOf = async (send: Promise<unknown>) => (await send.catch((error: unknown) => error)) as NotificationError;

const ADAPTERS = {
  resend: (fetchImpl: typeof fetch) => createResendNotifier("key", "f@me.test", fetchImpl),
  mailpit: (fetchImpl: typeof fetch) => createMailpitNotifier(undefined, undefined, fetchImpl),
};

describe.each(Object.entries(ADAPTERS))("%s failures", (_name, adapter) => {
  it.each([
    [400, true],
    [401, true],
    [403, true],
    [422, true],
    [429, true],
    [408, false],
    [409, false],
    [500, false],
    [503, false],
    [302, false],
  ])("HTTP %i is definite: %s", async (status, definite) => {
    const error = await failureOf(adapter(answering(status)).send(message));
    expect(error).toBeInstanceOf(NotificationError);
    expect(error.definite).toBe(definite);
    expect(error.message).not.toContain("provider text");
  });

  it("does not settle the outcome when the provider cannot be reached", async () => {
    const error = await failureOf(adapter(vi.fn<typeof fetch>().mockRejectedValue(new TypeError("fetch failed"))).send(message));
    expect(error).toMatchObject({ name: "NotificationError", definite: false });
  });
});

describe("configuration failures", () => {
  it.each([
    {},
    { NOTIFICATION_TRANSPORT: "other" },
    { NOTIFICATION_RESEND_API_KEY: "key", NOTIFICATION_FROM: "not an address" },
  ])("are definite: %j", (env) => {
    expect(() => createNotifier(env)).toThrow(expect.objectContaining({ definite: true }));
  });
});

describe("idempotency key", () => {
  const headersSent = async (fields: { idempotencyKey?: string }) => {
    const fetchImpl = answering(200);
    await createResendNotifier("key", "f@me.test", fetchImpl).send({ ...message, ...fields });
    const init = fetchImpl.mock.calls[0][1] as RequestInit;
    return { headers: init.headers as Record<string, string>, body: String(init.body) };
  };

  it("is sent to Resend as a header, not in the message", async () => {
    const { headers, body } = await headersSent({ idempotencyKey: "invoice-delivery-1" });
    expect(headers["Idempotency-Key"]).toBe("invoice-delivery-1");
    expect(body).not.toContain("invoice-delivery-1");
  });

  it("is left out without one", async () => {
    expect((await headersSent({})).headers).not.toHaveProperty("Idempotency-Key");
  });
});
