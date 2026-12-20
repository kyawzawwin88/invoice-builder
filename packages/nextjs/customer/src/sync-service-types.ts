import type { CustomerService } from "./service-types";
import type { Mapping } from "./sync-mapping";
import type { ProviderAdapter, ProviderId } from "./sync-providers";
import type { RunDoc, SyncStore } from "./sync-store";
import type { CustomerStore } from "./store";

/** Why a connect, mapping, or sync request was refused. The page words each one. */
export type SyncProblem =
  | "not-configured"
  | "invalid-state"
  | "denied"
  | "connect-failed"
  | "not-connected"
  | "busy"
  | "mapping-incomplete";

export type SyncResult<T = object> = ({ ok: true } & T) | { ok: false; problem: SyncProblem };

/** What the sync page shows for one provider. Never holds a token. */
export interface ProviderView {
  id: ProviderId;
  label: string;
  fields: Readonly<Record<string, string>>;
  /** False when the app has no credentials for this provider. */
  configured: boolean;
  connected: boolean;
  mapping: Mapping;
  run: RunDoc | null;
}

export interface SyncService {
  overview(ownerId: string): Promise<ProviderView[]>;
  /** The provider's authorization page to send the user to. */
  beginConnect(ownerId: string, provider: ProviderId, redirectUri: string): Promise<SyncResult<{ url: string }>>;
  /** `query` is the callback's query string. */
  completeConnect(
    ownerId: string,
    provider: ProviderId,
    query: Readonly<Record<string, string>>,
    redirectUri: string,
  ): Promise<SyncResult>;
  disconnect(ownerId: string, provider: ProviderId): Promise<void>;
  saveMapping(ownerId: string, provider: ProviderId, mapping: Mapping): Promise<SyncResult>;
  /** Imports the provider's customers. Safe to repeat: it is also the retry. */
  sync(ownerId: string, provider: ProviderId): Promise<SyncResult<{ run: RunDoc }>>;
}

export interface SyncDeps {
  adapters: Record<ProviderId, ProviderAdapter>;
  /** Null when no valid token key is set; no provider can then connect. */
  key: Buffer | null;
  customers: CustomerService;
  customerStore: CustomerStore;
  store: SyncStore;
  now?: () => Date;
}
