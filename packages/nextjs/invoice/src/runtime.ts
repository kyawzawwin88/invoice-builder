import { unbilledOnly, type BillingText } from "./billing";
import { createDeliveryService, type DeliveryService } from "./delivery-service";
import { createDeliveryStore, type DeliveryStore } from "./delivery-store";
import { createQstashPublisher, requireEnv } from "@invoice-builder/nextjs-queue";
import { MongoClient } from "mongodb";
import { invoicePdfCallbackUrl } from "./pdf-route";
import { createReminderService, createReminderStore, type ReminderService } from "./reminder-due";
import { createInvoicePdfService, type InvoicePdfService } from "./pdf-service";
import { createPdfJobStore, type PdfJobStore } from "./pdf-store";
import {
  createInvoiceService,
  noCustomerName,
  ownsNoCustomer,
  type CustomerName,
  type InvoiceService,
  type OwnsCustomer,
} from "./service";
import type { ListSelectable } from "./record-selection";
import { createInvoiceStore, type InvoiceStore } from "./store";

export type InvoiceEnv = Readonly<Record<string, string | undefined>>;

interface Runtime {
  client: MongoClient;
  store: InvoiceStore;
  pdfJobs: PdfJobStore;
  deliveries: DeliveryStore;
  reminders: ReturnType<typeof createReminderStore>;
}

type Holder = Record<symbol, Promise<Runtime> | undefined>;

/** An app's own database: invoices of one app are never stored in another app's data. */
export function invoiceDbName(appId: string, env: InvoiceEnv): string {
  return `${env.MONGODB_DB || "invoice_builder"}_${appId.replaceAll("-", "_")}`;
}

async function connect(appId: string, env: InvoiceEnv): Promise<Runtime> {
  if (!env.MONGODB_URI) {
    throw new Error("Missing required environment variable MONGODB_URI");
  }
  const client = await new MongoClient(env.MONGODB_URI).connect();
  const db = client.db(invoiceDbName(appId, env));
  const store = createInvoiceStore(db);
  const pdfJobs = createPdfJobStore(db);
  const deliveries = createDeliveryStore(db);
  const reminders = createReminderStore(db);
  await Promise.all([store.ensureIndexes(), pdfJobs.ensureIndexes(), deliveries.ensureIndexes(), reminders.ensureIndexes()]);
  return { client, store, pdfJobs, deliveries, reminders };
}

/** One connection per app and server process, opened on first use; a failed attempt is not kept. */
function connector(appId: string) {
  const RUNTIME = Symbol.for(`invoice-builder.${appId}.invoice.runtime`);
  const holder = globalThis as unknown as Holder;
  return {
    async connected(env: InvoiceEnv): Promise<Runtime> {
      const pending = (holder[RUNTIME] ??= connect(appId, env));
      try {
        return await pending;
      } catch (error) {
        delete holder[RUNTIME];
        throw error;
      }
    },

    async close(): Promise<void> {
      const pending = holder[RUNTIME];
      delete holder[RUNTIME];
      await (await pending)?.client.close();
    },
  };
}

/** The services that only need the connection. Settings are read when used. */
function workerServices(appId: string, connected: (env: InvoiceEnv) => Promise<Runtime>) {
  return {
    /** Queue and worker settings are read when used, so an app missing them still runs everything else. */
    async getInvoicePdfService(env: InvoiceEnv = process.env): Promise<InvoicePdfService> {
      const { store, pdfJobs } = await connected(env);
      return createInvoicePdfService({
        invoices: store,
        jobs: pdfJobs,
        publish: createQstashPublisher(env),
        workerUrl: () => requireEnv(env, "INVOICE_PDF_WORKER_URL"),
        callbackUrl: () => invoicePdfCallbackUrl(appId, env),
      });
    },

    async getDeliveryService(env: InvoiceEnv = process.env): Promise<DeliveryService> {
      return createDeliveryService({ deliveries: (await connected(env)).deliveries });
    },

    async getReminderService(env: InvoiceEnv = process.env): Promise<ReminderService> {
      const { store, reminders } = await connected(env);
      return createReminderService({ reminders, invoices: store });
    },
  };
}

/**
 * The invoice runtime of one app; the app id is injected, never hard-coded here. Writes need
 * `ownsCustomer`, wired by the page layer because domains must not import each other; without
 * it every customer is rejected. Issuing also needs `customerName`, or every draft is refused.
 */
export function createInvoiceRuntime(
  appId: string,
  ownsCustomer: OwnsCustomer = ownsNoCustomer,
  listSelectable?: ListSelectable,
  customerName: CustomerName = noCustomerName,
  billingText?: BillingText,
) {
  const { connected, close } = connector(appId);
  /** The selectable records without the billed ones, for the pages; undefined without a selection. */
  const unbilled: ListSelectable | undefined =
    listSelectable &&
    (async (ownerId, customerIds) =>
      unbilledOnly((await connected(process.env)).store, listSelectable)(ownerId, customerIds));

  return {
    ...workerServices(appId, connected),
    listSelectable: unbilled,

    async getInvoiceService(env: InvoiceEnv = process.env): Promise<InvoiceService> {
      const { store } = await connected(env);
      return createInvoiceService(store, ownsCustomer, undefined, listSelectable, customerName, billingText);
    },

    closeInvoiceRuntime: close,
  };
}

export type InvoiceRuntime = ReturnType<typeof createInvoiceRuntime>;
