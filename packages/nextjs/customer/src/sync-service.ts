import { available, createConnectMethods, newToken } from "./sync-connect";
import { executeRun } from "./sync-execute";
import { PROVIDER_IDS } from "./sync-providers";
import { createRecordImporter } from "./sync-records";
import type { SyncDeps, SyncService } from "./sync-service-types";

export type { ProviderView, SyncDeps, SyncProblem, SyncResult, SyncService } from "./sync-service-types";

const LEASE_MS = 5 * 60_000;

export function createSyncService(deps: SyncDeps): SyncService {
  const { adapters, key, customers, customerStore, store } = deps;
  const now = deps.now ?? (() => new Date());
  const importRecords = createRecordImporter({ customers, customerStore, store, now });
  const context = { key, store, now, importRecords };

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
            configured: available(adapter, key),
            connected: connection !== null,
            mapping: connection?.mapping ?? adapter.defaultMapping,
            run,
          };
        }),
      );
    },

    ...createConnectMethods(deps, now),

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
        const run = await executeRun(context, ownerId, adapter, connection);
        await store.saveRun(run);
        return { ok: true, run };
      } finally {
        await store.release(ownerId, provider, token);
      }
    },
  };
}
