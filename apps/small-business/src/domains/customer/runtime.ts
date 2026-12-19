import { MongoClient } from "mongodb";
import { createCustomerService, type CustomerService } from "./service";
import { createCustomerStore } from "./store";

export const APP_ID = "small-business";

export type CustomerEnv = Readonly<Record<string, string | undefined>>;

interface Runtime {
  client: MongoClient;
  service: CustomerService;
}

const RUNTIME = Symbol.for(`invoice-builder.${APP_ID}.customer.runtime`);
type Holder = { [RUNTIME]?: Promise<Runtime> };

/** This app's own database: customers of one app are never stored in another app's data. */
export function customerDbName(env: CustomerEnv): string {
  return `${env.MONGODB_DB || "invoice_builder"}_${APP_ID.replaceAll("-", "_")}`;
}

async function connect(env: CustomerEnv): Promise<Runtime> {
  if (!env.MONGODB_URI) {
    throw new Error("Missing required environment variable MONGODB_URI");
  }
  const client = await new MongoClient(env.MONGODB_URI).connect();
  const store = createCustomerStore(client.db(customerDbName(env)));
  return { client, service: createCustomerService(store) };
}

/** One MongoDB connection per server process, created on first use. */
export async function getCustomerService(env: CustomerEnv = process.env): Promise<CustomerService> {
  const holder = globalThis as Holder;
  const pending = (holder[RUNTIME] ??= connect(env));
  try {
    return (await pending).service;
  } catch (error) {
    delete holder[RUNTIME];
    throw error;
  }
}

export async function closeCustomerRuntime(): Promise<void> {
  const holder = globalThis as Holder;
  const pending = holder[RUNTIME];
  delete holder[RUNTIME];
  await (await pending)?.client.close();
}
