import { createFakeAdapter, createProviderAdapters, isProviderId, MAX_RECORDS, ProviderError, type Fetcher, type ProviderId } from "./sync-providers";

const env = {
  XERO_CLIENT_ID: "xid",
  XERO_CLIENT_SECRET: "xsecret",
  QUICKBOOKS_CLIENT_ID: "qid",
  QUICKBOOKS_CLIENT_SECRET: "qsecret",
  HUBSPOT_CLIENT_ID: "hid",
  HUBSPOT_CLIENT_SECRET: "hsecret",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

interface Call {
  url: string;
  init?: RequestInit;
}

/** A fetcher that answers from a queue and records every call. */
function stub(...answers: (Response | Error)[]): { fetcher: Fetcher; calls: Call[] } {
  const calls: Call[] = [];
  const fetcher: Fetcher = async (url, init) => {
    calls.push({ url, init });
    const next = answers.shift() ?? json({});
    if (next instanceof Error) {
      throw next;
    }
    return next;
  };
  return { fetcher, calls };
}

const tokenBody = { access_token: "AT", refresh_token: "RT", expires_in: 1800 };
const tokens = { accessToken: "AT", refreshToken: "RT", expiresAt: 1, accountId: "acct" };
const adapter = (id: ProviderId, fetcher: Fetcher, extra: Record<string, string> = {}) =>
  createProviderAdapters({ ...env, ...extra }, fetcher, () => 1_000_000)[id];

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
    expect(headers.Authorization).toBe(`Basic ${Buffer.from("xid:xsecret").toString("base64")}`);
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
    expect(body.get("client_secret")).toBe("hsecret");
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

describe("fetchCustomers", () => {
  it("Xero: pages until a short page, flattens the street address, reports bad records", async () => {
    const full = Array.from({ length: 100 }, (_, i) => ({ ContactID: `c${i}`, Name: `N${i}` }));
    const second = [
      {
        ContactID: "last",
        Name: " Last ",
        EmailAddress: "l@x.test",
        TaxNumber: "T",
        DefaultCurrency: "SGD",
        Addresses: [
          { AddressType: "POBOX", AddressLine1: "box" },
          { AddressType: "STREET", AddressLine1: "1 St", AddressLine2: "L2", City: "C", Region: "R", PostalCode: "P", Country: "X" },
        ],
      },
      { ContactID: "bad", Name: 7 },
      { Name: "no id" },
    ];
    const { fetcher, calls } = stub(json({ Contacts: full }), json({ Contacts: second }));
    const result = await adapter("xero", fetcher).fetchCustomers(tokens);
    expect(calls.map((call) => call.url)).toEqual([
      "https://api.xero.com/api.xro/2.0/Contacts?page=1",
      "https://api.xero.com/api.xro/2.0/Contacts?page=2",
    ]);
    const headers = calls[0].init?.headers as Record<string, string>;
    expect(headers).toMatchObject({ Authorization: "Bearer AT", "xero-tenant-id": "acct" });
    expect(result.records).toHaveLength(101);
    expect(result.records[100]).toEqual({
      id: "last",
      fields: {
        name: "Last",
        email: "l@x.test",
        taxNumber: "T",
        currency: "SGD",
        line1: "1 St",
        line2: "L2",
        city: "C",
        region: "R",
        postalCode: "P",
        country: "X",
      },
    });
    expect(result.errors).toEqual([
      { id: "bad", message: "The record did not have the expected shape." },
      { id: "(unknown)", message: "The record did not have the expected shape." },
    ]);
  });

  it("Xero: a contact without addresses has empty address fields; the first address is the fallback", async () => {
    const { fetcher } = stub(
      json({ Contacts: [{ ContactID: "a", Name: "A" }, { ContactID: "b", Name: "B", Addresses: [{ AddressType: "POBOX", City: "Town" }] }] }),
    );
    const { records } = await adapter("xero", fetcher).fetchCustomers(tokens);
    expect(records[0].fields.city).toBe("");
    expect(records[1].fields.city).toBe("Town");
  });

  it("QuickBooks: pages by start position and flattens the billing address", async () => {
    const full = Array.from({ length: 100 }, (_, i) => ({ Id: `${i}`, DisplayName: `N${i}` }));
    const { fetcher, calls } = stub(
      json({ QueryResponse: { Customer: full } }),
      json({
        QueryResponse: {
          Customer: [
            {
              Id: "x",
              DisplayName: "Maple",
              CompanyName: "Maple Co",
              PrimaryEmailAddr: { Address: "m@x.test" },
              CurrencyRef: { value: "USD" },
              BillAddr: { Line1: "1", Line2: "2", City: "C", CountrySubDivisionCode: "TX", PostalCode: "7", Country: "US" },
            },
          ],
        },
      }),
    );
    const result = await adapter("quickbooks", fetcher).fetchCustomers({ ...tokens, accountId: "R 1" });
    expect(decodeURIComponent(calls[0].url)).toContain("/company/R 1/query");
    expect(decodeURIComponent(calls[0].url)).toContain("startposition 1 maxresults 100");
    expect(decodeURIComponent(calls[1].url)).toContain("startposition 101 maxresults 100");
    expect(result.records[100].fields).toEqual({
      name: "Maple",
      company: "Maple Co",
      email: "m@x.test",
      currency: "USD",
      line1: "1",
      line2: "2",
      city: "C",
      region: "TX",
      postalCode: "7",
      country: "US",
    });
  });

  it("QuickBooks: an empty company has no Customer array", async () => {
    const { fetcher } = stub(json({ QueryResponse: {} }));
    expect(await adapter("quickbooks", fetcher).fetchCustomers(tokens)).toEqual({ records: [], errors: [] });
  });

  it("QuickBooks: a customer without optional parts has empty fields", async () => {
    const { fetcher } = stub(json({ QueryResponse: { Customer: [{ Id: "1", DisplayName: "Solo" }] } }));
    expect((await adapter("quickbooks", fetcher).fetchCustomers(tokens)).records[0].fields.email).toBe("");
  });

  it("HubSpot: follows paging.next.after; name is the company, else the contact", async () => {
    const { fetcher, calls } = stub(
      json({
        results: [
          { id: "1", properties: { company: "Orbit", firstname: "Sam", lastname: "Lee", email: "o@x.test", address: "A", city: "C", state: "S", zip: "Z", country: "IE" } },
          { id: "2", properties: { company: null, firstname: "Kim", lastname: null } },
          { id: "bad", properties: "nope" },
        ],
        paging: { next: { after: "cur/1" } },
      }),
      json({ results: [] }),
    );
    const result = await adapter("hubspot", fetcher).fetchCustomers(tokens);
    expect(calls[0].url).toContain("https://api.hubapi.com/crm/v3/objects/contacts?limit=100");
    expect(calls[0].url).not.toContain("after=");
    expect(calls[1].url).toContain("after=cur%2F1");
    expect(result.records.map((r) => r.fields.name)).toEqual(["Orbit", "Kim"]);
    expect(result.records[0].fields).toMatchObject({ contactName: "Sam Lee", line1: "A", region: "S", postalCode: "Z" });
    expect(result.errors).toEqual([{ id: "bad", message: "The record did not have the expected shape." }]);
  });

  it("fails the run for an envelope of the wrong shape or invalid JSON", async () => {
    await expect(adapter("xero", stub(json({ Contacts: "no" })).fetcher).fetchCustomers(tokens)).rejects.toThrow(
      "Xero sent a response that could not be read.",
    );
    await expect(adapter("hubspot", stub(new Response("nope")).fetcher).fetchCustomers(tokens)).rejects.toThrow(
      "could not be read",
    );
  });

  it("stops at the per-run record cap", async () => {
    const page = { Contacts: Array.from({ length: 100 }, (_, i) => ({ ContactID: `c${i}`, Name: "N" })) };
    const { fetcher, calls } = stub();
    const endless: Fetcher = async (url, init) => {
      await fetcher(url, init);
      return json(page);
    };
    const result = await adapter("xero", endless).fetchCustomers(tokens);
    expect(result.records).toHaveLength(MAX_RECORDS);
    expect(calls).toHaveLength(MAX_RECORDS / 100);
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
