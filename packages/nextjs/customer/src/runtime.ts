import { MongoClient } from "mongodb";
import { callbackUrl, createQstashPublisher, requireEnv } from "./csv-job-config";
import { createCsvJobService, type CsvJobService } from "./csv-job-service";
import { createCsvJobStore, type CsvJobStore } from "./csv-job-store";
import { createCustomerService, type CustomerService } from "./service";
import { createCustomerStore } from "./store";
import { parseTokenKey } from "./sync-crypto";
import { createProviderAdapters } from "./sync-providers";
import { createSyncService, type SyncService } from "./sync-service";
import { createSyncStore } from "./sync-store";
import { createTaxIdChecker } from "./tax-id";

export type CustomerEnv = Readonly<Record<string, string | undefined>>;

interface Runtime {
  client: MongoClient;
  service: CustomerService;
  sync: SyncService;
  csvJobs: CsvJobStore;
}

type Holder = Record<symbol, Promise<Runtime> | undefined>;

/** An app's own database: customers of one app are never stored in another app's data. */
export function customerDbName(appId: string, env: CustomerEnv): string {
  return `${env.MONGODB_DB || "invoice_builder"}_${appId.replaceAll("-", "_")}`;
}

async function connect(appId: string, env: CustomerEnv): Promise<Runtime> {
  if (!env.MONGODB_URI) {
    throw new Error("Missing required environment variable MONGODB_URI");
  }
  const client = await new MongoClient(env.MONGODB_URI).connect();
  const db = client.db(customerDbName(appId, env));
  const store = createCustomerStore(db);
  const service = createCustomerService(store, undefined, undefined, createTaxIdChecker());
  const syncStore = createSyncStore(db);
  await syncStore.ensureIndexes();
  const sync = createSyncService({
    adapters: createProviderAdapters(env),
    key: parseTokenKey(env.CUSTOMER_SYNC_TOKEN_KEY),
    customers: service,
    customerStore: store,
    store: syncStore,
  });
  return { client, service, sync, csvJobs: createCsvJobStore(db) };
}

/** The customer runtime of one app; the app id is injected, never hard-coded here. */
export function createCustomerRuntime(appId: string) {
  const RUNTIME = Symbol.for(`invoice-builder.${appId}.customer.runtime`);
  const holder = globalThis as unknown as Holder;

  async function runtime(env: CustomerEnv): Promise<Runtime> {
    const pending = (holder[RUNTIME] ??= connect(appId, env));
    try {
      return await pending;
    } catch (error) {
      delete holder[RUNTIME];
      throw error;
    }
  }

  return {
    /** One MongoDB connection per server process, created on first use. */
    async getCustomerService(env: CustomerEnv = process.env): Promise<CustomerService> {
      return (await runtime(env)).service;
    },

    /** The provider sync of the same app, on the same connection. */
    async getSyncService(env: CustomerEnv = process.env): Promise<SyncService> {
      return (await runtime(env)).sync;
    },

    /** Customer CSV import and export jobs; queue and worker settings are read when a job starts. */
    async getCsvJobService(env: CustomerEnv = process.env): Promise<CsvJobService> {
      const { service, csvJobs } = await runtime(env);
      return createCsvJobService({
        store: csvJobs,
        customers: service,
        publish: createQstashPublisher(env),
        workerUrl: () => requireEnv(env, "CUSTOMER_CSV_WORKER_URL"),
        callbackUrl: () => callbackUrl(appId, env),
      });
    },

    async closeCustomerRuntime(): Promise<void> {
      const pending = holder[RUNTIME];
      delete holder[RUNTIME];
      await (await pending)?.client.close();
    },
  };
}

export type CustomerRuntime = ReturnType<typeof createCustomerRuntime>;
