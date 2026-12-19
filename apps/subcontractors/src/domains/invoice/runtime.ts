import { MongoClient } from "mongodb";
import {
  createInvoiceService,
  ownsNoCustomer,
  type InvoiceService,
  type OwnsCustomer,
} from "./service";
import { createInvoiceStore, type InvoiceStore } from "./store";

export const APP_ID = "subcontractors";

export type InvoiceEnv = Readonly<Record<string, string | undefined>>;

interface Runtime {
  client: MongoClient;
  store: InvoiceStore;
}

const RUNTIME = Symbol.for(`invoice-builder.${APP_ID}.invoice.runtime`);
type Holder = { [RUNTIME]?: Promise<Runtime> };

let boundOwnsCustomer: OwnsCustomer = ownsNoCustomer;

/** Route layer wires the customer-domain check; domains must not import each other. */
export function bindCustomerOwnership(ownsCustomer: OwnsCustomer): void {
  boundOwnsCustomer = ownsCustomer;
}

/** This app's own database: invoices of one app are never stored in another app's data. */
export function invoiceDbName(env: InvoiceEnv): string {
  return `${env.MONGODB_DB || "invoice_builder"}_${APP_ID.replaceAll("-", "_")}`;
}

async function connect(env: InvoiceEnv): Promise<Runtime> {
  if (!env.MONGODB_URI) {
    throw new Error("Missing required environment variable MONGODB_URI");
  }
  const client = await new MongoClient(env.MONGODB_URI).connect();
  const store = createInvoiceStore(client.db(invoiceDbName(env)));
  return { client, store };
}

/**
 * One MongoDB connection per server process, created on first use. Writes need `ownsCustomer`;
 * without it every customer is rejected.
 */
export async function getInvoiceService(
  env: InvoiceEnv = process.env,
  ownsCustomer: OwnsCustomer = boundOwnsCustomer,
): Promise<InvoiceService> {
  const holder = globalThis as Holder;
  const pending = (holder[RUNTIME] ??= connect(env));
  try {
    return createInvoiceService((await pending).store, ownsCustomer);
  } catch (error) {
    delete holder[RUNTIME];
    throw error;
  }
}

export async function closeInvoiceRuntime(): Promise<void> {
  boundOwnsCustomer = ownsNoCustomer;
  const holder = globalThis as Holder;
  const pending = holder[RUNTIME];
  delete holder[RUNTIME];
  await (await pending)?.client.close();
}
