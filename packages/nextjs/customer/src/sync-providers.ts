import { z } from "zod";
import { createFakeAdapter } from "./sync-provider-fake";
import { PROVIDERS } from "./sync-provider-meta";
import { bearer, SPECS, type Get, type Page } from "./sync-provider-specs";
import {
  ProviderError,
  type Fetcher,
  type FetchResult,
  type ProviderAdapter,
  type ProviderEnv,
  type ProviderId,
  type Tokens,
} from "./sync-provider-types";

export { createFakeAdapter } from "./sync-provider-fake";
export {
  isProviderId,
  PROVIDER_IDS,
  ProviderError,
  type Fetcher,
  type FetchResult,
  type ProviderAdapter,
  type ProviderEnv,
  type ProviderId,
  type Tokens,
} from "./sync-provider-types";

/** The most customers one sync reads from a provider. */
export const MAX_RECORDS = 5000;
const SKEW_MS = 60_000;

const tokenResponse = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_in: z.number().positive(),
});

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
      const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
      headers.Authorization = `Basic ${credentials}`;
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
