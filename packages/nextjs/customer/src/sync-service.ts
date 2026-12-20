import { randomBytes } from "node:crypto";
import { ObjectId } from "mongodb";
import { duplicateWarnings, findDuplicate } from "./duplicates";
import { toValues } from "./service";
import type { CustomerService } from "./service-types";
import { open, seal } from "./sync-crypto";
import {
  mapRecord,
  mappingComplete,
  SYNC_FIELDS,
  type ExternalRecord,
  type Mapping,
  type SyncValues,
} from "./sync-mapping";
import { ProviderError, PROVIDER_IDS, type ProviderAdapter, type ProviderId, type Tokens } from "./sync-providers";
import type { Conflict, ConnectionDoc, RecordError, RunDoc, SyncStore } from "./sync-store";
import type { CustomerDoc, CustomerStore } from "./store";
import { EMPTY_VALUES, validateCustomer, type FieldValues } from "./validation";

const LEASE_MS = 5 * 60_000;
const STATE_MS = 10 * 60_000;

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

const joined = (errors: Record<string, string>): string => Object.values(errors).join("; ");

export function createSyncService(deps: SyncDeps): SyncService {
  const { adapters, key, customers, customerStore, store } = deps;
  const now = deps.now ?? (() => new Date());
  const newToken = () => randomBytes(24).toString("base64url");
  const available = (adapter: ProviderAdapter) => adapter.configured && key !== null;

  async function readTokens(adapter: ProviderAdapter, connection: ConnectionDoc): Promise<Tokens> {
    try {
      return JSON.parse(open(connection.tokens, key as Buffer)) as Tokens;
    } catch {
      throw new ProviderError(`The saved ${adapter.label} connection could not be read. Disconnect and connect again.`);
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

  /** Runs every record of one provider against the owner's customers. */
  async function importRecords(
    ownerId: string,
    adapter: ProviderAdapter,
    mapping: Mapping,
    records: readonly ExternalRecord[],
  ) {
    const provider = adapter.id;
    const docs: CustomerDoc[] = await customerStore.listOwned(ownerId);
    const byId = new Map(docs.map((doc) => [doc._id.toHexString(), doc]));
    const links = new Map((await store.listLinks(ownerId, provider)).map((link) => [link.externalId, link]));
    const claimed = new Set([...links.values()].map((link) => link.customerId));
    const counts = { created: 0, updated: 0, linked: 0, unchanged: 0, conflicts: 0, failed: 0 };
    const conflicts: Conflict[] = [];
    const errors: RecordError[] = [];

    for (const record of records) {
      const wanted = mapRecord(record, mapping);
      const at = now();
      const fail = (message: string) => errors.push({ externalId: record.id, name: wanted.name || record.id, message });
      const link = links.get(record.id);
      const doc = link ? byId.get(link.customerId) : undefined;

      if (link && doc) {
        const local = toValues(doc);
        const next: SyncValues = { ...link.values };
        const apply: Partial<FieldValues> = {};
        const found: Conflict[] = [];
        for (const field of SYNC_FIELDS) {
          const remote = wanted[field];
          if (remote === undefined) {
            continue;
          }
          const base = link.values[field] ?? local[field];
          if (remote === base) {
            next[field] = base;
          } else if (local[field] === base) {
            apply[field] = next[field] = remote;
          } else if (local[field] === remote) {
            next[field] = remote;
          } else {
            next[field] = base;
            found.push({
              externalId: record.id,
              customerId: link.customerId,
              customerName: local.name,
              field,
              local: local[field],
              provider: remote,
            });
          }
        }
        if (Object.keys(apply).length > 0) {
          const values = { ...local, ...apply };
          const checked = validateCustomer(values);
          if (!checked.ok) {
            fail(joined(checked.errors));
            continue;
          }
          if (!(await customers.update(ownerId, link.customerId, values, true)).ok) {
            fail("The customer could not be updated.");
            continue;
          }
          counts.updated += 1;
        } else if (found.length === 0) {
          counts.unchanged += 1;
        }
        counts.conflicts += found.length;
        conflicts.push(...found);
        if (SYNC_FIELDS.some((field) => next[field] !== link.values[field])) {
          await store.saveLink({ ...link, values: next, syncedAt: at });
        }
        continue;
      }

      const details = { name: wanted.name ?? "", billingEmail: wanted.billingEmail ?? "" };
      const match = findDuplicate(
        docs.filter((candidate) => !claimed.has(candidate._id.toHexString())),
        details,
      );
      if (match) {
        const customerId = match._id.toHexString();
        claimed.add(customerId);
        await store.saveLink({ ownerId, provider, externalId: record.id, customerId, values: wanted, syncedAt: at });
        counts.linked += 1;
        continue;
      }
      const warnings = duplicateWarnings(docs, details);
      if (Object.keys(warnings).length > 0) {
        fail(`${joined(warnings)}. It was already synced from another ${adapter.label} record.`);
        continue;
      }
      const values = { ...EMPTY_VALUES, ...wanted };
      const checked = validateCustomer(values);
      if (!checked.ok) {
        fail(joined(checked.errors));
        continue;
      }
      const created = await customers.create(ownerId, values, true);
      if (!created.ok) {
        fail("limitReached" in created ? "The active customer limit for your plan was reached." : "The customer could not be created.");
        continue;
      }
      docs.push({ ...checked.value, _id: new ObjectId(created.id), ownerId, createdAt: at, updatedAt: at });
      claimed.add(created.id);
      await store.saveLink({ ownerId, provider, externalId: record.id, customerId: created.id, values: wanted, syncedAt: at });
      counts.created += 1;
    }
    counts.failed = errors.length;
    return { counts, conflicts, errors };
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
      return {
        ...base,
        finishedAt: now(),
        status: failed === 0 ? "succeeded" : done > 0 ? "partial" : "failed",
        counts: { ...result.counts, failed },
        conflicts: result.conflicts,
        errors,
      };
    } catch (error) {
      const message =
        error instanceof ProviderError ? error.message : `${adapter.label} could not be synced. Try again.`;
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
