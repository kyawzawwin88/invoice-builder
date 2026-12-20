import type { ExternalRecord } from "./sync-mapping";
import { PROVIDERS } from "./sync-provider-meta";
import type { ProviderAdapter, ProviderId, Tokens } from "./sync-provider-types";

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
