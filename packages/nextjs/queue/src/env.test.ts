import { appCallbackUrl, createQstashPublisher, requireEnv, trimTrailingSlashes } from "./index";

describe("trimTrailingSlashes", () => {
  it.each([
    ["https://a.test", "https://a.test"],
    ["https://a.test///", "https://a.test"],
    ["///", ""],
  ])("turns %s into %s", (value, trimmed) => {
    expect(trimTrailingSlashes(value)).toBe(trimmed);
  });
});

describe("requireEnv", () => {
  it("returns the value, or names only the missing variable", () => {
    expect(requireEnv({ A: "1" }, "A")).toBe("1");
    expect(() => requireEnv({ A: "" }, "A")).toThrow("Missing required environment variable A");
  });
});

describe("appCallbackUrl", () => {
  const env = { BASE: "https://all.test/", BASE_SMALL_BUSINESS: "https://small.test" };

  it("prefers the app's own base URL over the shared one", () => {
    expect(appCallbackUrl("BASE", "/hook", "small-business", env)).toBe("https://small.test/hook");
    expect(appCallbackUrl("BASE", "/hook", "freelancers", env)).toBe("https://all.test/hook");
  });

  it("fails when neither is set", () => {
    expect(() => appCallbackUrl("BASE", "/hook", "freelancers", {})).toThrow("BASE");
  });
});

describe("createQstashPublisher", () => {
  const env = { QSTASH_URL: "https://q.test/", QSTASH_TOKEN: "token" };

  it("posts the event to the destination with the token", async () => {
    const fetchImpl = vi.fn(async () => new Response("", { status: 201 }));
    await createQstashPublisher(env, fetchImpl)("https://w.test/x", "{}");
    expect(fetchImpl).toHaveBeenCalledWith("https://q.test/v2/publish/https://w.test/x", {
      method: "POST",
      headers: { Authorization: "Bearer token", "Content-Type": "application/json" },
      body: "{}",
    });
  });

  it("reports only the status of a rejection", async () => {
    const fetchImpl = vi.fn(async () => new Response("secret detail", { status: 500 }));
    await expect(createQstashPublisher(env, fetchImpl)("https://w.test", "{}")).rejects.toThrow(
      "QStash rejected the event (HTTP 500)",
    );
  });

  it("uses the global fetch by default and needs its settings", async () => {
    await expect(createQstashPublisher({})("https://w.test", "{}")).rejects.toThrow("QSTASH_URL");
  });
});
