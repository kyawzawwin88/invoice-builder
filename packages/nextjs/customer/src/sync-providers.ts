import { z } from "zod";
import type { ExternalRecord, Mapping } from "./sync-mapping";

export const PROVIDER_IDS = ["xero", "quickbooks", "hubspot"] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

export const isProviderId = (value: unknown): value is ProviderId =>
  (PROVIDER_IDS as readonly unknown[]).includes(value);

export interface Tokens {
  accessToken: string;
  refreshToken: string;
  /** Milliseconds since the epoch. */
  expiresAt: number;
  /** The provider's id for the connected organisation: Xero tenant, QuickBooks company. */
  accountId: string;
}

export interface FetchResult {
  records: ExternalRecord[];
  /** Records the provider returned that did not match the expected shape. */
  errors: { id: string; message: string }[];
}

/** An error whose message is safe to show: it never holds a token or a provider body. */
export class ProviderError extends Error {}

export interface ProviderAdapter {
  id: ProviderId;
  label: string;
  /** Provider field key to a plain label, for the mapping form. */
  fields: Readonly<Record<string, string>>;
  defaultMapping: Mapping;
  /** False when the client credentials are missing. */
  configured: boolean;
  authorizeUrl(state: string, redirectUri: string): string;
  /** `query` holds the callback's query parameters, for providers that add their own. */
  exchange(code: string, redirectUri: string, query: Readonly<Record<string, string>>): Promise<Tokens>;
  refresh(tokens: Tokens): Promise<Tokens>;
  fetchCustomers(tokens: Tokens): Promise<FetchResult>;
}

export type ProviderEnv = Readonly<Record<string, string | undefined>>;
export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/** The most customers one sync reads from a provider. */
export const MAX_RECORDS = 5000;
const PAGE_SIZE = 100;
const SKEW_MS = 60_000;

interface Meta {
  label: string;
  fields: Record<string, string>;
  defaultMapping: Mapping;
}

export const PROVIDERS: Record<ProviderId, Meta> = {
  xero: {
    label: "Xero",
    fields: {
      name: "Name",
      email: "Email address",
      taxNumber: "Tax number",
      currency: "Default currency",
      line1: "Address line 1",
      line2: "Address line 2",
      city: "City",
      region: "Region",
      postalCode: "Postal code",
      country: "Country",
    },
    defaultMapping: {
      name: "name",
      billingEmail: "email",
      line1: "line1",
      line2: "line2",
      city: "city",
      region: "region",
      postalCode: "postalCode",
      country: "country",
      taxId: "taxNumber",
      defaultCurrency: "currency",
    },
  },
  quickbooks: {
    label: "QuickBooks Online",
    fields: {
      name: "Display name",
      company: "Company name",
      email: "Email address",
      currency: "Currency",
      line1: "Billing address line 1",
      line2: "Billing address line 2",
      city: "City",
      region: "State or region",
      postalCode: "Postal code",
      country: "Country",
    },
    defaultMapping: {
      name: "name",
      billingEmail: "email",
      line1: "line1",
      line2: "line2",
      city: "city",
      region: "region",
      postalCode: "postalCode",
      country: "country",
      defaultCurrency: "currency",
    },
  },
  hubspot: {
    label: "HubSpot",
    fields: {
      name: "Company, else contact name",
      company: "Company",
      contactName: "Contact name",
      email: "Email address",
      line1: "Address",
      city: "City",
      region: "State or region",
      postalCode: "Postal code",
      country: "Country",
    },
    defaultMapping: {
      name: "name",
      billingEmail: "email",
      line1: "line1",
      city: "city",
      region: "region",
      postalCode: "postalCode",
      country: "country",
    },
  },
};

// ---- Zod schemas: the trust boundary for everything a provider sends. ----

const text = z.string().nullish();
const tokenResponse = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_in: z.number().positive(),
});
const xeroConnections = z.array(z.object({ tenantId: z.string().min(1) }));
const xeroPage = z.object({ Contacts: z.array(z.unknown()) });
const xeroContact = z.object({
  ContactID: z.string().min(1),
  Name: z.string(),
  EmailAddress: text,
  TaxNumber: text,
  DefaultCurrency: text,
  Addresses: z
    .array(
      z.object({
        AddressType: z.string(),
        AddressLine1: text,
        AddressLine2: text,
        City: text,
        Region: text,
        PostalCode: text,
        Country: text,
      }),
    )
    .nullish(),
});
const quickbooksPage = z.object({ QueryResponse: z.object({ Customer: z.array(z.unknown()).optional() }) });
const quickbooksCustomer = z.object({
  Id: z.string().min(1),
  DisplayName: z.string(),
  CompanyName: text,
  PrimaryEmailAddr: z.object({ Address: text }).nullish(),
  CurrencyRef: z.object({ value: text }).nullish(),
  BillAddr: z
    .object({
      Line1: text,
      Line2: text,
      City: text,
      CountrySubDivisionCode: text,
      PostalCode: text,
      Country: text,
    })
    .nullish(),
});
const hubspotPage = z.object({
  results: z.array(z.unknown()),
  paging: z.object({ next: z.object({ after: z.string() }) }).nullish(),
});
const hubspotContact = z.object({
  id: z.string().min(1),
  properties: z.record(z.string(), z.string().nullable()),
});

const clean = (value: string | null | undefined): string => (value ?? "").trim();

// ---- One page of customers, per provider, already flattened. ----

interface Page {
  /** Parsed items: records and the ones that did not match the shape. */
  records: ExternalRecord[];
  errors: FetchResult["errors"];
  /** The cursor of the next page; undefined on the last page. */
  next: string | undefined;
}

interface Spec {
  authorizeUrl: string;
  tokenUrl: string;
  scope: string;
  /** Xero and QuickBooks send the client credentials as Basic auth; HubSpot sends them in the body. */
  basicAuth: boolean;
  /** The organisation id: from the callback query, or from the provider after the exchange. */
  accountId(get: Get, accessToken: string, query: Readonly<Record<string, string>>): Promise<string>;
  firstCursor: string;
  request(accountId: string, cursor: string): { url: string; headers: Record<string, string> };
  parse(json: unknown, cursor: string): Page;
}

type Get = <T>(url: string, headers: Record<string, string>, schema: z.ZodType<T>) => Promise<T>;

function page<T>(
  items: unknown[],
  item: z.ZodType<T>,
  idOf: (raw: unknown) => string,
  flatten: (parsed: T) => ExternalRecord,
): Pick<Page, "records" | "errors"> {
  const out: Pick<Page, "records" | "errors"> = { records: [], errors: [] };
  for (const raw of items) {
    const parsed = item.safeParse(raw);
    if (parsed.success) {
      out.records.push(flatten(parsed.data));
    } else {
      out.errors.push({ id: idOf(raw), message: "The record did not have the expected shape." });
    }
  }
  return out;
}

const rawId = (key: string) => (raw: unknown): string => {
  const id = (raw as Record<string, unknown> | null)?.[key];
  return typeof id === "string" ? id : "(unknown)";
};

const SPECS: Record<ProviderId, Spec> = {
  xero: {
    authorizeUrl: "https://login.xero.com/identity/connect/authorize",
    tokenUrl: "https://identity.xero.com/connect/token",
    scope: "offline_access accounting.contacts.read",
    basicAuth: true,
    async accountId(get, accessToken) {
      const connections = await get("https://api.xero.com/connections", bearer(accessToken), xeroConnections);
      if (connections.length === 0) {
        throw new ProviderError("Xero did not share an organisation. Connect again and choose one.");
      }
      return connections[0].tenantId;
    },
    firstCursor: "1",
    request: (tenant, cursor) => ({
      url: `https://api.xero.com/api.xro/2.0/Contacts?page=${cursor}`,
      headers: { "xero-tenant-id": tenant },
    }),
    parse(json, cursor) {
      const { Contacts } = xeroPage.parse(json);
      const parsed = page(Contacts, xeroContact, rawId("ContactID"), (contact) => {
        const address =
          contact.Addresses?.find((a) => a.AddressType === "STREET") ?? contact.Addresses?.[0];
        return {
          id: contact.ContactID,
          fields: {
            name: clean(contact.Name),
            email: clean(contact.EmailAddress),
            taxNumber: clean(contact.TaxNumber),
            currency: clean(contact.DefaultCurrency),
            line1: clean(address?.AddressLine1),
            line2: clean(address?.AddressLine2),
            city: clean(address?.City),
            region: clean(address?.Region),
            postalCode: clean(address?.PostalCode),
            country: clean(address?.Country),
          },
        };
      });
      return { ...parsed, next: Contacts.length === PAGE_SIZE ? String(Number(cursor) + 1) : undefined };
    },
  },
  quickbooks: {
    authorizeUrl: "https://appcenter.intuit.com/connect/oauth2",
    tokenUrl: "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer",
    scope: "com.intuit.quickbooks.accounting",
    basicAuth: true,
    async accountId(_get, _accessToken, query) {
      if (!query.realmId) {
        throw new ProviderError("QuickBooks Online did not share a company. Connect again and choose one.");
      }
      return query.realmId;
    },
    firstCursor: "1",
    request: (company, cursor) => ({
      url:
        `https://quickbooks.api.intuit.com/v3/company/${encodeURIComponent(company)}/query?minorversion=75&query=` +
        encodeURIComponent(`select * from Customer startposition ${cursor} maxresults ${PAGE_SIZE}`),
      headers: {},
    }),
    parse(json, cursor) {
      const customers = quickbooksPage.parse(json).QueryResponse.Customer ?? [];
      const parsed = page(customers, quickbooksCustomer, rawId("Id"), (customer) => ({
        id: customer.Id,
        fields: {
          name: clean(customer.DisplayName),
          company: clean(customer.CompanyName),
          email: clean(customer.PrimaryEmailAddr?.Address),
          currency: clean(customer.CurrencyRef?.value),
          line1: clean(customer.BillAddr?.Line1),
          line2: clean(customer.BillAddr?.Line2),
          city: clean(customer.BillAddr?.City),
          region: clean(customer.BillAddr?.CountrySubDivisionCode),
          postalCode: clean(customer.BillAddr?.PostalCode),
          country: clean(customer.BillAddr?.Country),
        },
      }));
      return { ...parsed, next: customers.length === PAGE_SIZE ? String(Number(cursor) + PAGE_SIZE) : undefined };
    },
  },
  hubspot: {
    authorizeUrl: "https://app.hubspot.com/oauth/authorize",
    tokenUrl: "https://api.hubapi.com/oauth/v1/token",
    scope: "crm.objects.contacts.read",
    basicAuth: false,
    accountId: async () => "",
    firstCursor: "",
    request: (_account, cursor) => ({
      url:
        `https://api.hubapi.com/crm/v3/objects/contacts?limit=${PAGE_SIZE}` +
        "&properties=email,firstname,lastname,company,address,city,state,zip,country" +
        (cursor ? `&after=${encodeURIComponent(cursor)}` : ""),
      headers: {},
    }),
    parse(json) {
      const { results, paging } = hubspotPage.parse(json);
      const parsed = page(results, hubspotContact, rawId("id"), (contact) => {
        const p = (key: string) => clean(contact.properties[key]);
        const contactName = `${p("firstname")} ${p("lastname")}`.trim();
        return {
          id: contact.id,
          fields: {
            name: p("company") || contactName,
            company: p("company"),
            contactName,
            email: p("email"),
            line1: p("address"),
            city: p("city"),
            region: p("state"),
            postalCode: p("zip"),
            country: p("country"),
          },
        };
      });
      return { ...parsed, next: paging?.next.after };
    },
  },
};

const bearer = (accessToken: string): Record<string, string> => ({ Authorization: `Bearer ${accessToken}` });

/** The real adapter of one provider. Nothing here logs or returns a token or a provider body. */
function createRealAdapter(id: ProviderId, env: ProviderEnv, fetcher: Fetcher, now: () => number): ProviderAdapter {
  const meta = PROVIDERS[id];
  const spec = SPECS[id];
  const prefix = id.toUpperCase();
  const clientId = env[`${prefix}_CLIENT_ID`] ?? "";
  const clientSecret = env[`${prefix}_CLIENT_SECRET`] ?? "";

  async function send(url: string, init: RequestInit): Promise<Response> {
    let response: Response;
    try {
      response = await fetcher(url, init);
    } catch {
      throw new ProviderError(`${meta.label} could not be reached. Try again later.`);
    }
    if (response.status === 401 || response.status === 403) {
      throw new ProviderError(`${meta.label} rejected the connection. Disconnect and connect again.`);
    }
    if (!response.ok) {
      throw new ProviderError(`${meta.label} returned an error (HTTP ${response.status}). Try again later.`);
    }
    return response;
  }

  const get: Get = async (url, headers, schema) => {
    const response = await send(url, { headers: { ...headers, Accept: "application/json" } });
    const parsed = schema.safeParse(await response.json().catch(() => undefined));
    if (!parsed.success) {
      throw new ProviderError(`${meta.label} sent a response that could not be read.`);
    }
    return parsed.data;
  };

  async function token(form: Record<string, string>, accountId: string | null, query: Readonly<Record<string, string>>) {
    const headers: Record<string, string> = { "Content-Type": "application/x-www-form-urlencoded" };
    const body = new URLSearchParams(form);
    if (spec.basicAuth) {
      headers.Authorization = `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`;
    } else {
      body.set("client_id", clientId);
      body.set("client_secret", clientSecret);
    }
    const response = await send(spec.tokenUrl, { method: "POST", headers, body });
    const parsed = tokenResponse.safeParse(await response.json().catch(() => undefined));
    if (!parsed.success) {
      throw new ProviderError(`${meta.label} sent a response that could not be read.`);
    }
    const { access_token, refresh_token, expires_in } = parsed.data;
    return {
      accessToken: access_token,
      refreshToken: refresh_token,
      expiresAt: now() + expires_in * 1000 - SKEW_MS,
      accountId: accountId ?? (await spec.accountId(get, access_token, query)),
    } satisfies Tokens;
  }

  return {
    id,
    label: meta.label,
    fields: meta.fields,
    defaultMapping: meta.defaultMapping,
    configured: clientId !== "" && clientSecret !== "",
    authorizeUrl(state, redirectUri) {
      const query = new URLSearchParams({
        response_type: "code",
        client_id: clientId,
        redirect_uri: redirectUri,
        scope: spec.scope,
        state,
      });
      return `${spec.authorizeUrl}?${query}`;
    },
    exchange: (code, redirectUri, query) =>
      token({ grant_type: "authorization_code", code, redirect_uri: redirectUri }, null, query),
    refresh: (tokens) =>
      token({ grant_type: "refresh_token", refresh_token: tokens.refreshToken }, tokens.accountId, {}),
    async fetchCustomers(tokens) {
      const all: FetchResult = { records: [], errors: [] };
      let cursor: string | undefined = spec.firstCursor;
      while (cursor !== undefined && all.records.length + all.errors.length < MAX_RECORDS) {
        const { url, headers } = spec.request(tokens.accountId, cursor);
        const json = await (await send(url, { headers: { ...bearer(tokens.accessToken), ...headers, Accept: "application/json" } }))
          .json()
          .catch(() => undefined);
        let result: Page;
        try {
          result = spec.parse(json, cursor);
        } catch {
          throw new ProviderError(`${meta.label} sent a response that could not be read.`);
        }
        all.records.push(...result.records);
        all.errors.push(...result.errors);
        cursor = result.next;
      }
      return all;
    },
  };
}

/** Sample customers for the fake adapter, by provider field key. */
const SAMPLES: Record<ProviderId, ExternalRecord[]> = {
  xero: [
    {
      id: "xero-1",
      fields: { name: "Harbour Cafe", email: "accounts@harbour.test", taxNumber: "GST-100", currency: "SGD", line1: "1 Quay St", line2: "", city: "Singapore", region: "", postalCode: "049001", country: "Singapore" },
    },
  ],
  quickbooks: [
    {
      id: "qb-1",
      fields: { name: "Maple Studio", company: "Maple Studio Pte", email: "pay@maple.test", currency: "USD", line1: "9 Pine Rd", line2: "", city: "Austin", region: "TX", postalCode: "73301", country: "United States" },
    },
  ],
  hubspot: [
    {
      id: "hs-1",
      fields: { name: "Orbit Labs", company: "Orbit Labs", contactName: "Sam Lee", email: "ap@orbit.test", line1: "5 Dock Ln", city: "Dublin", region: "", postalCode: "D01", country: "Ireland" },
    },
  ],
};

/** For local runs and tests: no network, no credentials. Approving access returns straight to the callback. */
export function createFakeAdapter(id: ProviderId, records: ExternalRecord[] = SAMPLES[id]): ProviderAdapter {
  const meta = PROVIDERS[id];
  const tokens: Tokens = { accessToken: "fake-access", refreshToken: "fake-refresh", expiresAt: Number.MAX_SAFE_INTEGER, accountId: "fake-account" };
  return {
    id,
    label: meta.label,
    fields: meta.fields,
    defaultMapping: meta.defaultMapping,
    configured: true,
    authorizeUrl: (state, redirectUri) => `${redirectUri}?code=fake&state=${encodeURIComponent(state)}`,
    exchange: async () => tokens,
    refresh: async () => tokens,
    fetchCustomers: async () => ({ records, errors: [] }),
  };
}

/** The three adapters of one app. `CUSTOMER_SYNC_FAKE_PROVIDERS=1` swaps in the fake ones. */
export function createProviderAdapters(
  env: ProviderEnv,
  fetcher: Fetcher = (url, init) => fetch(url, init),
  now: () => number = Date.now,
): Record<ProviderId, ProviderAdapter> {
  const make = (id: ProviderId) =>
    env.CUSTOMER_SYNC_FAKE_PROVIDERS === "1" ? createFakeAdapter(id) : createRealAdapter(id, env, fetcher, now);
  return { xero: make("xero"), quickbooks: make("quickbooks"), hubspot: make("hubspot") };
}
