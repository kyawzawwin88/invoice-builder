import { invoiceDbName } from "@invoice-builder/nextjs-invoice";
import { appCallbackUrl, createQstashPublisher, requireEnv, type QueueEnv } from "@invoice-builder/nextjs-queue";
import { MongoClient } from "mongodb";
import { PAYMENT_CALLBACK_PATH } from "./contracts";
import { createPaymentRecordService, type PaymentRecordService } from "./service";
import { createPaymentRecordStore, type PaymentRecordStore } from "./store";

interface Connection {
  client: MongoClient;
  store: PaymentRecordStore;
}

type Holder = Record<symbol, Promise<Connection> | undefined>;

/** The parser is the customer CSV worker, so its callback base URL serves payment records too. */
export function paymentCallbackUrl(appId: string, env: QueueEnv): string {
  return appCallbackUrl("CUSTOMER_CSV_CALLBACK_BASE_URL", PAYMENT_CALLBACK_PATH, appId, env);
}

async function connect(appId: string, env: QueueEnv): Promise<Connection> {
  const client = await new MongoClient(requireEnv(env, "MONGODB_URI")).connect();
  // The app's own database, the one that holds its invoices.
  const store = createPaymentRecordStore(client.db(invoiceDbName(appId, env)));
  await store.ensureIndexes();
  return { client, store };
}

/** The payment record runtime of one app; one MongoDB connection per server process. */
export function createPaymentRecordRuntime(appId: string) {
  const RUNTIME = Symbol.for(`invoice-builder.${appId}.payment-records.runtime`);
  const holder = globalThis as unknown as Holder;

  return {
    async getService(env: QueueEnv = process.env): Promise<PaymentRecordService> {
      const pending = (holder[RUNTIME] ??= connect(appId, env));
      const { store } = await pending.catch((error: unknown) => {
        delete holder[RUNTIME];
        throw error;
      });
      return createPaymentRecordService({
        store,
        publish: createQstashPublisher(env),
        workerUrl: () => requireEnv(env, "CUSTOMER_CSV_WORKER_URL"),
        callbackUrl: () => paymentCallbackUrl(appId, env),
      });
    },

    async close(): Promise<void> {
      const pending = holder[RUNTIME];
      delete holder[RUNTIME];
      await (await pending)?.client.close();
    },
  };
}
