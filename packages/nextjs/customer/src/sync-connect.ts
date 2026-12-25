import { randomBytes } from "node:crypto";
import { seal } from "./sync-crypto";
import { mappingComplete } from "./sync-mapping";
import type { ProviderAdapter } from "./sync-providers";
import type { SyncDeps, SyncService } from "./sync-service-types";

const STATE_MS = 10 * 60_000;

export const newToken = () => randomBytes(24).toString("base64url");

/** A provider can be used only when it is set up and there is a key to seal its tokens with. */
export const available = (adapter: ProviderAdapter, key: Buffer | null) => adapter.configured && key !== null;

/** Connecting a provider, disconnecting it and saving how its fields map. */
export function createConnectMethods(
  { adapters, key, store }: SyncDeps,
  now: () => Date,
): Pick<SyncService, "beginConnect" | "completeConnect" | "disconnect" | "saveMapping"> {
  return {
    async beginConnect(ownerId, provider, redirectUri) {
      const adapter = adapters[provider];
      if (!available(adapter, key)) {
        return { ok: false, problem: "not-configured" };
      }
      const state = newToken();
      await store.createState(state, ownerId, provider, new Date(now().getTime() + STATE_MS));
      return { ok: true, url: adapter.authorizeUrl(state, redirectUri) };
    },

    async completeConnect(ownerId, provider, query, redirectUri) {
      const adapter = adapters[provider];
      if (!available(adapter, key)) {
        return { ok: false, problem: "not-configured" };
      }
      if (!(await store.consumeState(query.state ?? "", ownerId, provider, now()))) {
        return { ok: false, problem: "invalid-state" };
      }
      if (query.error || !query.code) {
        return { ok: false, problem: "denied" };
      }
      try {
        const tokens = await adapter.exchange(query.code, redirectUri, query);
        await store.saveConnection({
          ownerId,
          provider,
          tokens: seal(JSON.stringify(tokens), key as Buffer),
          accountId: tokens.accountId,
          mapping: adapter.defaultMapping,
          connectedAt: now(),
        });
        return { ok: true };
      } catch {
        return { ok: false, problem: "connect-failed" };
      }
    },

    async disconnect(ownerId, provider) {
      await store.deleteConnection(ownerId, provider);
    },

    async saveMapping(ownerId, provider, mapping) {
      if (!mappingComplete(mapping)) {
        return { ok: false, problem: "mapping-incomplete" };
      }
      if ((await store.findConnection(ownerId, provider)) === null) {
        return { ok: false, problem: "not-connected" };
      }
      await store.setMapping(ownerId, provider, mapping);
      return { ok: true };
    },
  };
}
