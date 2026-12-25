import { randomBytes } from "node:crypto";
import { englishText } from "./problem";
import { SYNC_ERRORS } from "./messages/sync-errors";
import { open, seal } from "./sync-crypto";
import { mappingComplete } from "./sync-mapping";
import { ProviderError, PROVIDER_IDS, type ProviderAdapter, type Tokens } from "./sync-providers";
import { createRecordImporter } from "./sync-records";
import type { SyncDeps, SyncService } from "./sync-service-types";
import type { ConnectionDoc, RunDoc } from "./sync-store";

export type { ProviderView, SyncDeps, SyncProblem, SyncResult, SyncService } from "./sync-service-types";

/** A run with failed records is partial when some records still went through. */
function runStatusWithFailures(done: number): RunDoc["status"] {
  return done > 0 ? "partial" : "failed";
}

const LEASE_MS = 5 * 60_000;
const STATE_MS = 10 * 60_000;

export function createSyncService(deps: SyncDeps): SyncService {
  const { adapters, key, customers, customerStore, store } = deps;
  const now = deps.now ?? (() => new Date());
  const newToken = () => randomBytes(24).toString("base64url");
  const available = (adapter: ProviderAdapter) => adapter.configured && key !== null;
  const importRecords = createRecordImporter({ customers, customerStore, store, now });

  async function readTokens(adapter: ProviderAdapter, connection: ConnectionDoc): Promise<Tokens> {
    try {
      return JSON.parse(open(connection.tokens, key as Buffer)) as Tokens;
    } catch {
      throw new ProviderError(englishText(SYNC_ERRORS, { key: "savedUnreadable", values: { provider: adapter.label } }));
    }
  }

  /** The stored tokens, refreshed and saved first when they have run out. */
  async function freshTokens(ownerId: string, adapter: ProviderAdapter, connection: ConnectionDoc): Promise<Tokens> {
    const tokens = await readTokens(adapter, connection);
    if (tokens.expiresAt > now().getTime()) {
      return tokens;
    }
    const refreshed = await adapter.refresh(tokens);
    await store.setTokens(ownerId, adapter.id, seal(JSON.stringify(refreshed), key as Buffer));
    return refreshed;
  }

  async function execute(ownerId: string, adapter: ProviderAdapter, connection: ConnectionDoc): Promise<RunDoc> {
    const base = { ownerId, provider: adapter.id, startedAt: now() };
    const counts = { created: 0, updated: 0, linked: 0, unchanged: 0, conflicts: 0, failed: 0 };
    try {
      const tokens = await freshTokens(ownerId, adapter, connection);
      const fetched = await adapter.fetchCustomers(tokens);
      const result = await importRecords(ownerId, adapter, connection.mapping, fetched.records);
      const errors = [
        ...fetched.errors.map(({ id, message }) => ({ externalId: id, name: id, message })),
        ...result.errors,
      ];
      const failed = errors.length;
      const done = fetched.records.length - result.errors.length;
      const status = failed === 0 ? "succeeded" : runStatusWithFailures(done);
      return {
        ...base,
        finishedAt: now(),
        status,
        counts: { ...result.counts, failed },
        conflicts: result.conflicts,
        errors,
      };
    } catch (error) {
      const message =
        error instanceof ProviderError ? error.message : englishText(SYNC_ERRORS, { key: "notSynced", values: { provider: adapter.label } });
      return { ...base, finishedAt: now(), status: "failed", counts, conflicts: [], errors: [], message };
    }
  }

  return {
    async overview(ownerId) {
      return Promise.all(
        PROVIDER_IDS.map(async (id) => {
          const adapter = adapters[id];
          const [connection, run] = await Promise.all([store.findConnection(ownerId, id), store.latestRun(ownerId, id)]);
          return {
            id,
            label: adapter.label,
            fields: adapter.fields,
            configured: available(adapter),
            connected: connection !== null,
            mapping: connection?.mapping ?? adapter.defaultMapping,
            run,
          };
        }),
      );
    },

    async beginConnect(ownerId, provider, redirectUri) {
      const adapter = adapters[provider];
      if (!available(adapter)) {
        return { ok: false, problem: "not-configured" };
      }
      const state = newToken();
      await store.createState(state, ownerId, provider, new Date(now().getTime() + STATE_MS));
      return { ok: true, url: adapter.authorizeUrl(state, redirectUri) };
    },

    async completeConnect(ownerId, provider, query, redirectUri) {
      const adapter = adapters[provider];
      if (!available(adapter)) {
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

    async sync(ownerId, provider) {
      const adapter = adapters[provider];
      const connection = await store.findConnection(ownerId, provider);
      if (connection === null) {
        return { ok: false, problem: "not-connected" };
      }
      if (key === null) {
        return { ok: false, problem: "not-configured" };
      }
      const token = newToken();
      if (!(await store.acquire(ownerId, provider, token, new Date(now().getTime() + LEASE_MS), now()))) {
        return { ok: false, problem: "busy" };
      }
      try {
        const run = await execute(ownerId, adapter, connection);
        await store.saveRun(run);
        return { ok: true, run };
      } finally {
        await store.release(ownerId, provider, token);
      }
    },
  };
}
