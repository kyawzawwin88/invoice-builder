import { createInAppNotifications } from "@invoice-builder/nextjs-notification/in-app";
import { MongoClient } from "mongodb";
import { createPaymentProvider } from "./provider";
import { createPaymentsService, ownsNoCustomer, type OwnsCustomer, type PaymentsService } from "./service";
import { createPaymentsStore } from "./store";

export type PaymentsEnv = Readonly<Record<string, string | undefined>>;

type Holder = Record<symbol, Promise<MongoClient> | undefined>;

/** An app's own database: one app's saved methods and charges are never stored in another app's data. */
export function paymentsDbName(appId: string, env: PaymentsEnv): string {
  return `${env.MONGODB_DB || "invoice_builder"}_${appId.replaceAll("-", "_")}`;
}

async function connect(appId: string, env: PaymentsEnv): Promise<MongoClient> {
  if (!env.MONGODB_URI) {
    throw new Error("Missing required environment variable MONGODB_URI");
  }
  const client = await new MongoClient(env.MONGODB_URI).connect();
  const db = client.db(paymentsDbName(appId, env));
  await Promise.all([createPaymentsStore(db).ensureIndexes(), createInAppNotifications(db).ensureIndexes()]);
  return client;
}

/**
 * The payments runtime of one app; the app id is injected, never hard-coded here. Saving a method
 * needs `ownsCustomer`, wired by the composition layer; without it every customer is rejected.
 */
export function createPaymentsRuntime(appId: string, ownsCustomer: OwnsCustomer = ownsNoCustomer) {
  const RUNTIME = Symbol.for(`invoice-builder.${appId}.payments.runtime`);
  const holder = globalThis as unknown as Holder;

  return {
    /** One MongoDB connection per server process, created on first use. */
    async getPaymentsService(env: PaymentsEnv = process.env): Promise<PaymentsService> {
      const pending = (holder[RUNTIME] ??= connect(appId, env));
      try {
        const db = (await pending).db(paymentsDbName(appId, env));
        return createPaymentsService({
          store: createPaymentsStore(db),
          provider: createPaymentProvider(env),
          notices: createInAppNotifications(db),
          ownsCustomer,
        });
      } catch (error) {
        delete holder[RUNTIME];
        throw error;
      }
    },

    async closePaymentsRuntime(): Promise<void> {
      const pending = holder[RUNTIME];
      delete holder[RUNTIME];
      await (await pending)?.close();
    },
  };
}

export type PaymentsRuntime = ReturnType<typeof createPaymentsRuntime>;
