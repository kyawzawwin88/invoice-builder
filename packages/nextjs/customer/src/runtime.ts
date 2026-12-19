import { MongoClient } from "mongodb";
import { createCustomerService, type CustomerService } from "./service";
import { createCustomerStore } from "./store";

export type CustomerEnv = Readonly<Record<string, string | undefined>>;

interface Runtime {
  client: MongoClient;
  service: CustomerService;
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
  const store = createCustomerStore(client.db(customerDbName(appId, env)));
  return { client, service: createCustomerService(store) };
}

/** The customer runtime of one app; the app id is injected, never hard-coded here. */
export function createCustomerRuntime(appId: string) {
  const RUNTIME = Symbol.for(`invoice-builder.${appId}.customer.runtime`);
  const holder = globalThis as unknown as Holder;

  return {
    /** One MongoDB connection per server process, created on first use. */
    async getCustomerService(env: CustomerEnv = process.env): Promise<CustomerService> {
      const pending = (holder[RUNTIME] ??= connect(appId, env));
      try {
        return (await pending).service;
      } catch (error) {
        delete holder[RUNTIME];
        throw error;
      }
    },

    async closeCustomerRuntime(): Promise<void> {
      const pending = holder[RUNTIME];
      delete holder[RUNTIME];
      await (await pending)?.client.close();
    },
  };
}

export type CustomerRuntime = ReturnType<typeof createCustomerRuntime>;
