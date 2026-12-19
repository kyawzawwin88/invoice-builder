import {
  createNotifier,
  createRecordingNotifier,
  createResendNotifier,
  recordedMessages,
} from "./index";

const message = { to: ["a@x.test"], cc: ["b@x.test"], subject: "Hi", text: "Body" };

describe("resend adapter", () => {
  it("posts the message with the key in the Authorization header only", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    await createResendNotifier("secret-key", "Billing <b@me.test>", fetchImpl).send(message);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers.Authorization).toBe("Bearer secret-key");
    expect(JSON.parse(init.body)).toEqual({ from: "Billing <b@me.test>", ...message });
    expect(init.body).not.toContain("secret-key");
  });

  it("fails without echoing the response body or the key", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: false, status: 422, text: async () => "secret-key" });
    const send = createResendNotifier("secret-key", "f@me.test", fetchImpl).send(message);
    await expect(send).rejects.toThrow("The email provider rejected the message (HTTP 422)");
    await expect(send).rejects.not.toThrow("secret-key");
  });

  it("uses the global fetch by default", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 200 }));
    await createResendNotifier("k", "f@me.test").send(message);
    expect(fetchSpy).toHaveBeenCalledOnce();
    fetchSpy.mockRestore();
  });
});

describe("recording adapter", () => {
  it("keeps a copy of each message in order", async () => {
    const notifier = createRecordingNotifier();
    const to = ["a@x.test"];
    await notifier.send({ ...message, to });
    to.push("later@x.test");
    await notifier.send({ ...message, subject: "Two" });
    expect(notifier.sent.map((sent) => sent.subject)).toEqual(["Hi", "Two"]);
    expect(notifier.sent[0].to).toEqual(["a@x.test"]);
  });
});

describe("createNotifier", () => {
  it("shares one recorder per process when the recording transport is chosen", async () => {
    const env = { NOTIFICATION_TRANSPORT: "recording" };
    await createNotifier(env).send(message);
    await createNotifier(env).send(message);
    expect(recordedMessages()).toHaveLength(2);
  });

  it("reports no recorded messages before a recorder exists", () => {
    const holder = globalThis as unknown as Record<symbol, unknown>;
    const key = Symbol.for("invoice-builder.notification.recorder");
    const existing = holder[key];
    delete holder[key];
    expect(recordedMessages()).toEqual([]);
    holder[key] = existing;
  });

  it.each([
    [{ NOTIFICATION_FROM: "f@me.test" }, "NOTIFICATION_RESEND_API_KEY"],
    [{ NOTIFICATION_RESEND_API_KEY: "secret-key" }, "NOTIFICATION_FROM"],
  ])("fails safely when %j lacks a setting", (env, missing) => {
    expect(() => createNotifier(env)).toThrow(`missing environment variable ${missing}`);
    expect(() => createNotifier(env)).not.toThrow(/secret-key/);
  });

  it("builds the production adapter when configured", () => {
    const notifier = createNotifier({ NOTIFICATION_RESEND_API_KEY: "k", NOTIFICATION_FROM: "f@me.test" });
    expect(typeof notifier.send).toBe("function");
  });
});
