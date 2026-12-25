import { englishText } from "./problem";
import { SYNC_ERRORS } from "./messages/sync-errors";
import { open, seal } from "./sync-crypto";
import { ProviderError, type ProviderAdapter, type Tokens } from "./sync-providers";
import type { createRecordImporter } from "./sync-records";
import type { ConnectionDoc, RunDoc, SyncStore } from "./sync-store";

export interface ExecutionContext {
  key: Buffer | null;
  store: SyncStore;
  now: () => Date;
  importRecords: ReturnType<typeof createRecordImporter>;
}

/** A run with failed records is partial when some records still went through. */
function runStatusWithFailures(done: number): RunDoc["status"] {
  return done > 0 ? "partial" : "failed";
}

async function readTokens({ key }: ExecutionContext, adapter: ProviderAdapter, connection: ConnectionDoc): Promise<Tokens> {
  try {
    return JSON.parse(open(connection.tokens, key as Buffer)) as Tokens;
  } catch {
    throw new ProviderError(englishText(SYNC_ERRORS, { key: "savedUnreadable", values: { provider: adapter.label } }));
  }
}

/** The stored tokens, refreshed and saved first when they have run out. */
async function freshTokens(
  context: ExecutionContext,
  ownerId: string,
  adapter: ProviderAdapter,
  connection: ConnectionDoc,
): Promise<Tokens> {
  const { key, store, now } = context;
  const tokens = await readTokens(context, adapter, connection);
  if (tokens.expiresAt > now().getTime()) {
    return tokens;
  }
  const refreshed = await adapter.refresh(tokens);
  await store.setTokens(ownerId, adapter.id, seal(JSON.stringify(refreshed), key as Buffer));
  return refreshed;
}

export async function executeRun(
  context: ExecutionContext,
  ownerId: string,
  adapter: ProviderAdapter,
  connection: ConnectionDoc,
): Promise<RunDoc> {
  const { now, importRecords } = context;
  const base = { ownerId, provider: adapter.id, startedAt: now() };
  const counts = { created: 0, updated: 0, linked: 0, unchanged: 0, conflicts: 0, failed: 0 };
  try {
    const tokens = await freshTokens(context, ownerId, adapter, connection);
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
