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
