import { callbackUrl, createQstashPublisher, requireEnv, trimTrailingSlashes } from "./config";

describe("requireEnv", () => {
  it("names only the missing variable", () => {
    expect(() => requireEnv({ QSTASH_TOKEN: "" }, "QSTASH_TOKEN")).toThrow(
      "Missing required environment variable QSTASH_TOKEN",
    );
    expect(requireEnv({ A: "x" }, "A")).toBe("x");
  });
});

describe("callbackUrl", () => {
  it("uses the app's own base URL before the shared one", () => {
    const env = {
      STATEMENT_CALLBACK_BASE_URL: "http://shared.test/",
      STATEMENT_CALLBACK_BASE_URL_B2B_SERVICES: "http://b2b.test",
    };
    expect(callbackUrl("b2b-services", env)).toBe("http://b2b.test/api/webhooks/statements");
    expect(callbackUrl("freelancers", env)).toBe("http://shared.test/api/webhooks/statements");
  });

  it("requires some base URL", () => {
    expect(() => callbackUrl("freelancers", {})).toThrow("STATEMENT_CALLBACK_BASE_URL");
  });
});

describe("createQstashPublisher", () => {
  const env = { QSTASH_URL: "http://qstash.test/", QSTASH_TOKEN: "secret-token" };

  it("publishes through the REST API with the bearer token", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, status: 201 });
    await createQstashPublisher(env, fetchImpl)("https://worker.test/pdf", '{"a":1}');
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("http://qstash.test/v2/publish/https://worker.test/pdf");
    expect(init).toMatchObject({ method: "POST", body: '{"a":1}' });
    expect(init.headers.Authorization).toBe("Bearer secret-token");
  });

  it("uses the global fetch by default", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 201 }));
    await createQstashPublisher(env)("https://worker.test/pdf", "{}");
    expect(spy).toHaveBeenCalledOnce();
    spy.mockRestore();
  });

  it("fails with the status only, never the token", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: false, status: 401 });
    const publish = createQstashPublisher(env, fetchImpl);
    await expect(publish("https://w.test", "{}")).rejects.toThrow("QStash rejected the event (HTTP 401)");
    await expect(publish("https://w.test", "{}")).rejects.not.toThrow(/secret-token/);
  });

  it.each(["QSTASH_URL", "QSTASH_TOKEN"])("names %s when it is missing", async (name) => {
    const publish = createQstashPublisher({ ...env, [name]: undefined }, vi.fn());
    await expect(publish("https://w.test", "{}")).rejects.toThrow(name);
  });
});

describe("trimTrailingSlashes", () => {
  it.each(["", "/", "////", "a", "a/", "a//", "a/b", "a/b///", "//a//b//", "http://x.test///", "/a", "a /"])(
    "strips the same trailing slashes as /\\/+$/ for %j",
    (value) => {
      expect(trimTrailingSlashes(value)).toBe(value.replace(/\/+$/, ""));
    },
  );

  it("stays fast on a long run of slashes followed by another character", () => {
    const value = `${"/".repeat(200_000)}x`;
    const started = Date.now();
    expect(trimTrailingSlashes(value)).toBe(value);
    expect(Date.now() - started).toBeLessThan(500);
  });
});
