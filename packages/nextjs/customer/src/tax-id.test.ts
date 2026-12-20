import {
  createTaxIdChecker,
  isValidAbn,
  skipTaxIdChecks,
  viesRequestSchema,
  viesResponseSchema,
  VIES_URL,
} from "./tax-id";

const at = new Date("2026-02-03T04:05:06Z");
const now = () => at;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

describe("isValidAbn", () => {
  it("accepts a valid ABN, with or without spaces", () => {
    expect(isValidAbn("51824753556")).toBe(true);
    expect(isValidAbn("51 824 753 556")).toBe(true);
  });

  it("rejects a wrong checksum, wrong length and non-digits", () => {
    expect(isValidAbn("51824753557")).toBe(false);
    expect(isValidAbn("5182475355")).toBe(false);
    expect(isValidAbn("5182475355A")).toBe(false);
  });
});

describe("VIES payload schemas", () => {
  it("accepts a request and a response, and rejects malformed ones", () => {
    expect(viesRequestSchema.safeParse({ countryCode: "DE", vatNumber: "123456789" }).success).toBe(true);
    expect(viesRequestSchema.safeParse({ countryCode: "DEU", vatNumber: "1" }).success).toBe(false);
    expect(viesResponseSchema.safeParse({ valid: true, name: "extra fields are kept" }).success).toBe(true);
    expect(viesResponseSchema.safeParse({ valid: "yes" }).success).toBe(false);
  });
});

describe("createTaxIdChecker", () => {
  it("validates an ABN locally without calling the network", async () => {
    const fetcher = vi.fn();
    const check = createTaxIdChecker({ fetcher, now });
    expect(await check("Australia", "51 824 753 556")).toEqual({ status: "valid", checkedAt: at });
    expect(await check("AU", "12345678901")).toEqual({ status: "invalid", checkedAt: at });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("sends an EU VAT number to VIES and reads a valid answer", async () => {
    const fetcher = vi.fn().mockResolvedValue(json({ valid: true, userError: "VALID" }));
    const check = createTaxIdChecker({ fetcher, now });
    expect(await check("Germany", "DE 123.456-789")).toEqual({ status: "valid", checkedAt: at });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe(VIES_URL);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ countryCode: "DE", vatNumber: "123456789" });
  });

  it("maps Greece to the VIES code EL and strips a GR or EL prefix", async () => {
    const fetcher = vi.fn().mockResolvedValue(json({ valid: true }));
    const check = createTaxIdChecker({ fetcher, now });
    await check("Greece", "GR123456789");
    await check("el", "EL123456789");
    await check("Greece", "123456789");
    for (const [, init] of fetcher.mock.calls) {
      expect(JSON.parse(init.body)).toEqual({ countryCode: "EL", vatNumber: "123456789" });
    }
  });

  it("reports an invalid VIES answer, with or without an invalid error code", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(json({ valid: false }))
      .mockResolvedValueOnce(json({ valid: false, userError: "INVALID" }))
      .mockResolvedValueOnce(json({ valid: false, userError: "INVALID_INPUT" }));
    const check = createTaxIdChecker({ fetcher, now });
    for (let i = 0; i < 3; i += 1) {
      expect((await check("France", "FR12345678901")).status).toBe("invalid");
    }
  });

  it("treats a number that is empty once the prefix is removed as invalid, without a request", async () => {
    const fetcher = vi.fn();
    const check = createTaxIdChecker({ fetcher, now });
    expect((await check("Germany", "DE")).status).toBe("invalid");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("is unverified when VIES or the network is unavailable", async () => {
    const outcomes = [
      () => Promise.resolve(json({ valid: false, userError: "MS_UNAVAILABLE" })),
      () => Promise.resolve(json({ message: "down" }, 503)),
      () => Promise.resolve(new Response("<html>", { status: 200 })),
      () => Promise.resolve(json({ nope: true })),
      () => Promise.reject(new Error("offline")),
    ];
    for (const outcome of outcomes) {
      const check = createTaxIdChecker({ fetcher: outcome, now });
      expect(await check("Spain", "ESX1234567X")).toEqual({ status: "unverified", checkedAt: at });
    }
  });

  it("is unverified when VIES does not answer within the timeout", async () => {
    const fetcher = (_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const check = createTaxIdChecker({ fetcher, now, timeoutMs: 5 });
    expect((await check("Italy", "IT12345678901")).status).toBe("unverified");
  });

  it("does not check an empty tax ID or a country it has no rule for", async () => {
    const fetcher = vi.fn();
    const check = createTaxIdChecker({ fetcher, now });
    expect(await check("Germany", "  ")).toEqual({ status: "not_checked", checkedAt: null });
    expect(await check("Singapore", "GST-1")).toEqual({ status: "not_checked", checkedAt: null });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("uses the real clock and fetch by default", async () => {
    const original = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue(json({ valid: true })) as typeof fetch;
    try {
      const result = await createTaxIdChecker()("Poland", "PL1234567890");
      expect(result.status).toBe("valid");
      expect(result.checkedAt).toBeInstanceOf(Date);
    } finally {
      globalThis.fetch = original;
    }
  });

  it("skipTaxIdChecks never checks", async () => {
    expect(await skipTaxIdChecks("Germany", "DE1")).toEqual({ status: "not_checked", checkedAt: null });
  });
});
