import { callbackUrl, createQstashPublisher, requireEnv } from "./csv-job-config";

describe("requireEnv", () => {
  it("names only the missing variable", () => {
    expect(() => requireEnv({ QSTASH_TOKEN: "" }, "QSTASH_TOKEN")).toThrow("Missing required environment variable QSTASH_TOKEN");
    expect(requireEnv({ A: "x" }, "A")).toBe("x");
  });
});

describe("callbackUrl", () => {
  it("uses the app's own base URL before the shared one", () => {
    const env = {
      CUSTOMER_CSV_CALLBACK_BASE_URL: "http://shared.test/",
      CUSTOMER_CSV_CALLBACK_BASE_URL_B2B_SERVICES: "http://b2b.test",
    };
    expect(callbackUrl("b2b-services", env)).toBe("http://b2b.test/api/webhooks/customer-csv");
    expect(callbackUrl("freelancers", env)).toBe("http://shared.test/api/webhooks/customer-csv");
  });

  it("drops every trailing slash and keeps the ones inside the URL", () => {
    const env = { CUSTOMER_CSV_CALLBACK_BASE_URL: "http://shared.test//base///" };
    expect(callbackUrl("freelancers", env)).toBe("http://shared.test//base/api/webhooks/customer-csv");
  });

  it("requires some base URL", () => {
    expect(() => callbackUrl("freelancers", {})).toThrow("CUSTOMER_CSV_CALLBACK_BASE_URL");
  });
});

describe("createQstashPublisher", () => {
  const env = { QSTASH_URL: "http://qstash.test/", QSTASH_TOKEN: "secret-token" };

  it("publishes through the REST API with the bearer token", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, status: 201 });
    await createQstashPublisher(env, fetchImpl)("https://worker.test/customers/csv", '{"a":1}');
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("http://qstash.test/v2/publish/https://worker.test/customers/csv");
    expect(init).toMatchObject({ method: "POST", body: '{"a":1}' });
    expect(init.headers.Authorization).toBe("Bearer secret-token");
  });

  it("uses the global fetch by default", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 201 }));
    await createQstashPublisher(env)("https://worker.test/x", "{}");
    expect(spy).toHaveBeenCalledOnce();
    spy.mockRestore();
  });

  it("fails with the status only, never the token", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: false, status: 401 });
    const error = await createQstashPublisher(env, fetchImpl)("https://worker.test/x", "{}").catch((e: Error) => e);
    expect((error as Error).message).toBe("QStash rejected the event (HTTP 401)");
  });

  it.each(["QSTASH_URL", "QSTASH_TOKEN"])("names %s when it is missing", async (name) => {
    await expect(createQstashPublisher({ ...env, [name]: "" }, vi.fn())("https://w.test", "{}")).rejects.toThrow(name);
  });
});
