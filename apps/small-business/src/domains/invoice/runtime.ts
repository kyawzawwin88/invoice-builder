import { MongoClient } from "mongodb";
import { createInvoiceService, type InvoiceService } from "./service";
import { createInvoiceStore } from "./store";

export const APP_ID = "small-business";

export type InvoiceEnv = Readonly<Record<string, string | undefined>>;

interface Runtime {
  client: MongoClient;
  service: InvoiceService;
}

const RUNTIME = Symbol.for(`invoice-builder.${APP_ID}.invoice.runtime`);
type Holder = { [RUNTIME]?: Promise<Runtime> };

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
  return { client, service: createInvoiceService(store) };
}

/** One MongoDB connection per server process, created on first use. */
export async function getInvoiceService(env: InvoiceEnv = process.env): Promise<InvoiceService> {
  const holder = globalThis as Holder;
  const pending = (holder[RUNTIME] ??= connect(env));
  try {
    return (await pending).service;
  } catch (error) {
    delete holder[RUNTIME];
    throw error;
  }
}

export async function closeInvoiceRuntime(): Promise<void> {
  const holder = globalThis as Holder;
  const pending = holder[RUNTIME];
  delete holder[RUNTIME];
  await (await pending)?.client.close();
}
