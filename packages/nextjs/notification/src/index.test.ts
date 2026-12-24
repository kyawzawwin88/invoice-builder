import {
  createMailpitNotifier,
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

  it("sends attachments with the snake_case field Resend expects", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    const attachments = [{ filename: "a.pdf", contentType: "application/pdf", content: "QUJD" }];
    await createResendNotifier("k", "f@me.test", fetchImpl).send({ ...message, attachments });
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body).attachments).toEqual([
      { filename: "a.pdf", content: "QUJD", content_type: "application/pdf" },
    ]);
  });

  it("fails without echoing the response body or the key", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: false, status: 422, text: async () => "secret-key" });
    const send = createResendNotifier("secret-key", "f@me.test", fetchImpl).send(message);
    await expect(send).rejects.toThrow("The email provider rejected the message (HTTP 422)");
    await expect(send).rejects.not.toThrow("secret-key");
  });

  it("says the provider is unreachable, without the network error, the key or a cause", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError("fetch failed secret-key https://api.resend.com/emails"));
    const error = await createResendNotifier("secret-key", "f@me.test", fetchImpl).send(message).catch((caught) => caught);
    expect(error.message).toBe("The email provider could not be reached");
    expect(error.cause).toBeUndefined();
  });

  it("uses the global fetch by default", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 200 }));
    await createResendNotifier("k", "f@me.test").send(message);
    expect(fetchSpy).toHaveBeenCalledOnce();
    fetchSpy.mockRestore();
  });
});

describe("mailpit adapter", () => {
  it("strips every trailing slash from the base URL, and only trailing ones, in linear time", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    await createMailpitNotifier("http://m.test//a//", "f@me.test", fetchImpl).send(message);
    await createMailpitNotifier("/", "f@me.test", fetchImpl).send(message);
    await createMailpitNotifier("http://m.test", "f@me.test", fetchImpl).send(message);
    expect(fetchImpl.mock.calls.map(([url]) => url)).toEqual([
      "http://m.test//a/api/v1/send",
      "/api/v1/send",
      "http://m.test/api/v1/send",
    ]);
    const adversarial = `http://m.test${"/".repeat(100_000)}x`;
    const started = Date.now();
    await createMailpitNotifier(adversarial, "f@me.test", fetchImpl).send(message);
    expect(fetchImpl.mock.calls[3][0]).toBe(`${adversarial}/api/v1/send`);
    expect(Date.now() - started).toBeLessThan(500);
  });

  it("posts to Mailpit's send API with recipients and attachments", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    const attachments = [{ filename: "a.pdf", contentType: "application/pdf", content: "QUJD" }];
    await createMailpitNotifier("http://mail.test:8025/", "from@me.test", fetchImpl).send({ ...message, attachments });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("http://mail.test:8025/api/v1/send");
    expect(JSON.parse(init.body)).toEqual({
      From: { Email: "from@me.test" },
      To: [{ Email: "a@x.test" }],
      Cc: [{ Email: "b@x.test" }],
      Subject: "Hi",
      Text: "Body",
      Attachments: [{ Filename: "a.pdf", ContentType: "application/pdf", Content: "QUJD" }],
    });
  });

  it("defaults to the local Mailpit address, the global fetch and no attachments", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 200 }));
    await createMailpitNotifier().send(message);
    expect(fetchSpy.mock.calls[0][0]).toBe("http://localhost:8025/api/v1/send");
    expect(JSON.parse(fetchSpy.mock.calls[0][1]?.body as string).Attachments).toEqual([]);
    fetchSpy.mockRestore();
  });

  it("says the local server is unreachable, naming MAILPIT_URL but not its value or a cause", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError("fetch failed http://secret.test"));
    const error = await createMailpitNotifier("http://secret.test", "f@me.test", fetchImpl).send(message).catch((caught) => caught);
    expect(error.message).toBe(
      "The local mail server could not be reached. Check that Mailpit is running and that MAILPIT_URL is correct",
    );
    expect(error.cause).toBeUndefined();
  });

  it("fails with the status only", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    await expect(createMailpitNotifier("http://m.test", "f@me.test", fetchImpl).send(message)).rejects.toThrow(
      "The local mail server rejected the message (HTTP 500)",
    );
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

  it("keeps a copy of attachments too", async () => {
    const notifier = createRecordingNotifier();
    const attachments = [{ filename: "a.pdf", contentType: "application/pdf", content: "QUJD" }];
    await notifier.send({ ...message, attachments });
    attachments[0].filename = "changed.pdf";
    expect(notifier.sent[0].attachments).toEqual([{ filename: "a.pdf", contentType: "application/pdf", content: "QUJD" }]);
  });
});

describe("createNotifier", () => {
  it("builds the Mailpit adapter without any provider key", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 200 }));
    await createNotifier({ NOTIFICATION_TRANSPORT: "mailpit", MAILPIT_URL: "http://m.test", NOTIFICATION_FROM: "f@me.test" }).send(message);
    expect(fetchSpy.mock.calls[0][0]).toBe("http://m.test/api/v1/send");
    await createNotifier({ NOTIFICATION_TRANSPORT: "mailpit" }).send(message);
    expect(fetchSpy.mock.calls[1][0]).toBe("http://localhost:8025/api/v1/send");
    fetchSpy.mockRestore();
  });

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

  it.each([{ NOTIFICATION_TRANSPORT: "mailpit" }, { NOTIFICATION_RESEND_API_KEY: "k" }])(
    "names the setting, not its value, when the sender is not an email address (%j)",
    (env) => {
      const create = () => createNotifier({ ...env, NOTIFICATION_FROM: "localhost" });
      expect(create).toThrow("NOTIFICATION_FROM must be an email address");
      expect(create).not.toThrow(/localhost/);
    },
  );

  it.each(["f@me.test", "Billing <f@me.test>"])("accepts %s as the sender", (from) => {
    expect(() => createNotifier({ NOTIFICATION_TRANSPORT: "mailpit", NOTIFICATION_FROM: from })).not.toThrow();
  });

  it("builds the production adapter when configured", () => {
    const notifier = createNotifier({ NOTIFICATION_RESEND_API_KEY: "k", NOTIFICATION_FROM: "f@me.test" });
    expect(typeof notifier.send).toBe("function");
  });

  it("refuses an unknown transport without repeating it or making a request", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const env = { NOTIFICATION_TRANSPORT: "mailput", NOTIFICATION_RESEND_API_KEY: "k", NOTIFICATION_FROM: "f@me.test" };
    const create = () => createNotifier(env);
    expect(create).toThrow("Email sending is not configured: NOTIFICATION_TRANSPORT must be recording, mailpit or resend");
    expect(create).not.toThrow(/mailput/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it.each(["resend", "", undefined])("uses the Resend adapter when the transport is %j", async (transport) => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 200 }));
    const env = { NOTIFICATION_TRANSPORT: transport, NOTIFICATION_RESEND_API_KEY: "k", NOTIFICATION_FROM: "f@me.test" };
    await createNotifier(env).send(message);
    expect(fetchSpy.mock.calls[0][0]).toBe("https://api.resend.com/emails");
    fetchSpy.mockRestore();
  });
});
