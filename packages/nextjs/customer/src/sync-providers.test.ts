import { createFakeAdapter, createProviderAdapters, isProviderId, ProviderError } from "./sync-providers";
import { adapter, env, json, stub, tokenBody, tokens } from "./sync-providers-test-support";

describe("isProviderId", () => {
  it("knows the three providers", () => {
    expect(isProviderId("xero") && isProviderId("quickbooks") && isProviderId("hubspot")).toBe(true);
    expect(isProviderId("sage")).toBe(false);
    expect(isProviderId(undefined)).toBe(false);
  });
});

describe("configuration", () => {
  it("is configured only with both client id and secret", () => {
    expect(adapter("xero", stub().fetcher).configured).toBe(true);
    expect(createProviderAdapters({ XERO_CLIENT_ID: "x" }).xero.configured).toBe(false);
    expect(createProviderAdapters({}).hubspot.configured).toBe(false);
  });

  it("uses the global fetch and the clock by default", async () => {
    const original = globalThis.fetch;
    const spy = vi.fn(async () => json(tokenBody));
    globalThis.fetch = spy as never;
    try {
      const result = await createProviderAdapters(env).hubspot.exchange("c", "https://app/cb", {});
      expect(spy).toHaveBeenCalledOnce();
      expect(result.expiresAt).toBeGreaterThan(Date.now());
    } finally {
      globalThis.fetch = original;
    }
  });
});

describe("authorizeUrl", () => {
  it.each([
    ["xero", "https://login.xero.com/identity/connect/authorize", "accounting.contacts.read"],
    ["quickbooks", "https://appcenter.intuit.com/connect/oauth2", "com.intuit.quickbooks.accounting"],
    ["hubspot", "https://app.hubspot.com/oauth/authorize", "crm.objects.contacts.read"],
  ] as const)("%s sends the state and a read-only scope over https", (id, base, scope) => {
    const url = new URL(adapter(id, stub().fetcher).authorizeUrl("STATE", "https://app/cb"));
    expect(`${url.origin}${url.pathname}`).toBe(base);
    expect(url.searchParams.get("state")).toBe("STATE");
    expect(url.searchParams.get("redirect_uri")).toBe("https://app/cb");
    expect(url.searchParams.get("scope")).toContain(scope);
    expect(url.searchParams.get("client_id")).toMatch(/id$/);
    expect(url.searchParams.get("response_type")).toBe("code");
  });
});

describe("exchange and refresh", () => {
  it("Xero: Basic auth, then the tenant from /connections", async () => {
    const { fetcher, calls } = stub(json(tokenBody), json([{ tenantId: "t-1" }]));
    const result = await adapter("xero", fetcher).exchange("CODE", "https://app/cb", {});
    expect(result).toEqual({ accessToken: "AT", refreshToken: "RT", expiresAt: 1_000_000 + 1_800_000 - 60_000, accountId: "t-1" });
    expect(calls[0].url).toBe("https://identity.xero.com/connect/token");
    const headers = calls[0].init?.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Basic ${Buffer.from(`${env.XERO_CLIENT_ID}:${env.XERO_CLIENT_SECRET}`).toString("base64")}`);
    expect(String(calls[0].init?.body)).toContain("grant_type=authorization_code");
    expect(calls[1].url).toBe("https://api.xero.com/connections");
  });

  it("Xero: fails when no organisation was shared", async () => {
    const { fetcher } = stub(json(tokenBody), json([]));
    await expect(adapter("xero", fetcher).exchange("c", "u", {})).rejects.toThrow("did not share an organisation");
  });

  it("QuickBooks: the company id comes from the callback", async () => {
    const { fetcher } = stub(json(tokenBody));
    expect((await adapter("quickbooks", fetcher).exchange("c", "u", { realmId: "R1" })).accountId).toBe("R1");
    await expect(adapter("quickbooks", stub(json(tokenBody)).fetcher).exchange("c", "u", {})).rejects.toThrow(
      "did not share a company",
    );
  });

  it("HubSpot: client credentials in the body, no account id", async () => {
    const { fetcher, calls } = stub(json(tokenBody));
    expect((await adapter("hubspot", fetcher).exchange("c", "u", {})).accountId).toBe("");
    const body = new URLSearchParams(String(calls[0].init?.body));
    expect(body.get("client_id")).toBe("hid");
    expect(body.get("client_secret")).toBe(env.HUBSPOT_CLIENT_SECRET);
    expect((calls[0].init?.headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it("refresh keeps the account id and sends the refresh token", async () => {
    const { fetcher, calls } = stub(json(tokenBody));
    const result = await adapter("xero", fetcher).refresh(tokens);
    expect(result.accountId).toBe("acct");
    expect(String(calls[0].init?.body)).toContain("grant_type=refresh_token");
    expect(String(calls[0].init?.body)).toContain("refresh_token=RT");
  });

  it("rejects a token response of the wrong shape without echoing it", async () => {
    const { fetcher } = stub(json({ access_token: "LEAKY", expires_in: "soon" }));
    const error = await adapter("hubspot", fetcher).exchange("c", "u", {}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ProviderError);
    expect((error as Error).message).toBe("HubSpot sent a response that could not be read.");
    expect((error as Error).message).not.toContain("LEAKY");
  });

  it("rejects a token response that is not JSON", async () => {
    const { fetcher } = stub(new Response("<html>", { status: 200 }));
    await expect(adapter("hubspot", fetcher).exchange("c", "u", {})).rejects.toThrow("could not be read");
  });

  it("maps network errors, 401 and 5xx to plain messages", async () => {
    await expect(adapter("xero", stub(new Error("ECONNRESET token=SECRET")).fetcher).refresh(tokens)).rejects.toThrow(
      "Xero could not be reached. Try again later.",
    );
    await expect(adapter("xero", stub(json({}, 401)).fetcher).refresh(tokens)).rejects.toThrow("rejected the connection");
    await expect(adapter("xero", stub(json({}, 403)).fetcher).refresh(tokens)).rejects.toThrow("rejected the connection");
    await expect(adapter("xero", stub(json({}, 503)).fetcher).refresh(tokens)).rejects.toThrow("(HTTP 503)");
  });

  it("rejects a /connections response of the wrong shape", async () => {
    const { fetcher } = stub(json(tokenBody), json({ nope: true }));
    await expect(adapter("xero", fetcher).exchange("c", "u", {})).rejects.toThrow("could not be read");
    const bad = stub(json(tokenBody), new Response("x", { status: 200 }));
    await expect(adapter("xero", bad.fetcher).exchange("c", "u", {})).rejects.toThrow("could not be read");
  });
});

describe("fake adapter", () => {
  it("needs no network or credentials and returns straight to the callback", async () => {
    const fake = createProviderAdapters({ CUSTOMER_SYNC_FAKE_PROVIDERS: "1" }).xero;
    expect(fake.configured).toBe(true);
    expect(fake.authorizeUrl("S 1", "https://app/cb")).toBe("https://app/cb?code=fake&state=S%201");
    const issued = await fake.exchange("fake", "u", {});
    expect(await fake.refresh(issued)).toEqual(issued);
    expect((await fake.fetchCustomers(issued)).records[0].id).toBe("xero-1");
    for (const id of ["quickbooks", "hubspot"] as const) {
      expect((await createFakeAdapter(id).fetchCustomers(issued)).records).toHaveLength(1);
    }
    expect((await createFakeAdapter("xero", []).fetchCustomers(issued)).records).toEqual([]);
  });
});
