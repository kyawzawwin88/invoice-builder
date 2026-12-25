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
) {
  const RUNTIME = Symbol.for(`invoice-builder.${appId}.invoice.runtime`);
  const holder = globalThis as unknown as Holder;

  /** One MongoDB connection per server process, created on first use; a failure is cleared so the next call reconnects. */
  async function withRuntime<T>(env: InvoiceEnv, build: (runtime: Runtime) => T): Promise<T> {
    const pending = (holder[RUNTIME] ??= connect(appId, env));
    try {
      return build(await pending);
    } catch (error) {
      delete holder[RUNTIME];
      throw error;
    }
  }

  /** Queue and worker settings are read when used, so an app missing them still runs everything else. */
  function getInvoicePdfService(env: InvoiceEnv = process.env): Promise<InvoicePdfService> {
    return withRuntime(env, ({ store, pdfJobs }) =>
      createInvoicePdfService({
        invoices: store,
        jobs: pdfJobs,
        publish: createQstashPublisher(env),
        workerUrl: () => requireEnv(env, "INVOICE_PDF_WORKER_URL"),
        callbackUrl: () => invoicePdfCallbackUrl(appId, env),
      }),
    );
  }

  function getDeliveryService(env: InvoiceEnv = process.env): Promise<DeliveryService> {
    return withRuntime(env, ({ deliveries }) => createDeliveryService({ deliveries }));
  }

  function getReminderService(env: InvoiceEnv = process.env): Promise<ReminderService> {
    return withRuntime(env, ({ store, reminders }) => createReminderService({ reminders, invoices: store }));
  }

  return {
    getInvoicePdfService,
    getDeliveryService,
    getReminderService,

    getInvoiceService(env: InvoiceEnv = process.env): Promise<InvoiceService> {
      return withRuntime(env, ({ store }) =>
        createInvoiceService(store, ownsCustomer, undefined, listSelectable, customerName),
      );
    },

    async closeInvoiceRuntime(): Promise<void> {
      const pending = holder[RUNTIME];
      delete holder[RUNTIME];
      await (await pending)?.client.close();
    },
  };
}

export type InvoiceRuntime = ReturnType<typeof createInvoiceRuntime>;
