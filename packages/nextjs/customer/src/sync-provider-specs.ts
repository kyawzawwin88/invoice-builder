import { z } from "zod";
import type { ExternalRecord } from "./sync-mapping";
import { ProviderError, type FetchResult, type ProviderId } from "./sync-provider-types";
import { englishText } from "./problem";
import { SYNC_ERRORS } from "./messages/sync-errors";

const PAGE_SIZE = 100;

// ---- Zod schemas: the trust boundary for everything a provider sends. ----

const text = z.string().nullish();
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

export interface Page {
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

export type Get = <T>(url: string, headers: Record<string, string>, schema: z.ZodType<T>) => Promise<T>;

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
      out.errors.push({ id: idOf(raw), message: englishText(SYNC_ERRORS, { key: "badShape" }) });
    }
  }
  return out;
}

const rawId = (key: string) => (raw: unknown): string => {
  const id = (raw as Record<string, unknown> | null)?.[key];
  return typeof id === "string" ? id : "(unknown)";
};

export const SPECS: Record<ProviderId, Spec> = {
  xero: {
    authorizeUrl: "https://login.xero.com/identity/connect/authorize",
    tokenUrl: "https://identity.xero.com/connect/token",
    scope: "offline_access accounting.contacts.read",
    basicAuth: true,
    async accountId(get, accessToken) {
      const connections = await get("https://api.xero.com/connections", bearer(accessToken), xeroConnections);
      if (connections.length === 0) {
        throw new ProviderError(englishText(SYNC_ERRORS, { key: "noOrganisation" }));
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
        throw new ProviderError(englishText(SYNC_ERRORS, { key: "noCompany" }));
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

export const bearer = (accessToken: string): Record<string, string> => ({ Authorization: `Bearer ${accessToken}` });
