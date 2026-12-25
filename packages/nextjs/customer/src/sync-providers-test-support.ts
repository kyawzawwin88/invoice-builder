import { randomUUID } from "node:crypto";
import { createProviderAdapters, type Fetcher, type ProviderId } from "./sync-providers";

export const env = {
  XERO_CLIENT_ID: "xid",
  XERO_CLIENT_SECRET: randomUUID(),
  QUICKBOOKS_CLIENT_ID: "qid",
  QUICKBOOKS_CLIENT_SECRET: randomUUID(),
  HUBSPOT_CLIENT_ID: "hid",
  HUBSPOT_CLIENT_SECRET: randomUUID(),
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

interface Call {
  url: string;
  init?: RequestInit;
}

/** A fetcher that answers from a queue and records every call. */
export function stub(...answers: (Response | Error)[]): { fetcher: Fetcher; calls: Call[] } {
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

export const tokenBody = { access_token: "AT", refresh_token: "RT", expires_in: 1800 };
export const tokens = { accessToken: "AT", refreshToken: "RT", expiresAt: 1, accountId: "acct" };
export const adapter = (id: ProviderId, fetcher: Fetcher, extra: Record<string, string> = {}) =>
  createProviderAdapters({ ...env, ...extra }, fetcher, () => 1_000_000)[id];
