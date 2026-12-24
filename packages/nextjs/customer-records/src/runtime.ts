import { customerDbName } from "@invoice-builder/nextjs-customer";
import { MongoClient } from "mongodb";
import type { RecordKind } from "./definition";
import { createRecordService, type OwnsCustomer, type RecordService } from "./service";
import { createRecordStore, type RecordStore } from "./store";

export type RecordsEnv = Readonly<Record<string, string | undefined>>;

type Connection = { client: MongoClient; store: RecordStore };
type Holder = Record<symbol, Promise<Connection> | undefined>;

/**
 * The record service of one app, on the app's own database. The app id, the kinds it tracks and
 * how it knows a customer belongs to an owner are all injected; none is named here.
 */
export function createRecordsRuntime(appId: string, kinds: readonly RecordKind[], owns: OwnsCustomer) {
  const RUNTIME = Symbol.for(`invoice-builder.${appId}.customer-records.runtime`);
  const holder = globalThis as unknown as Holder;

  async function connect(env: RecordsEnv) {
    if (!env.MONGODB_URI) {
      throw new Error("Missing required environment variable MONGODB_URI");
    }
    const client = await new MongoClient(env.MONGODB_URI).connect();
    return { client, store: createRecordStore(client.db(customerDbName(appId, env))) };
  }

  /** This caller's service: only the connection is shared, so every caller keeps its own kinds. */
  let own: { store: RecordStore; service: RecordService } | undefined;

  return {
    /** One MongoDB connection per server process, created on first use. */
    async getRecordService(env: RecordsEnv = process.env): Promise<RecordService> {
      const pending = (holder[RUNTIME] ??= connect(env));
      try {
        const { store } = await pending;
        if (own?.store !== store) {
          own = { store, service: createRecordService(store, kinds, owns) };
        }
        return own.service;
      } catch (error) {
        delete holder[RUNTIME];
        throw error;
      }
    },

    async closeRecordsRuntime(): Promise<void> {
      const pending = holder[RUNTIME];
      delete holder[RUNTIME];
      await (await pending)?.client.close();
    },
  };
}
