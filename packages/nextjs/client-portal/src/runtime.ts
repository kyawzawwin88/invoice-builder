import { createNotifier } from "@invoice-builder/nextjs-notification";
import { MongoClient } from "mongodb";
import { linkUrl, type PortalEnv } from "./config";
import { createPortalService, type LoadSubject, type PortalDeps, type PortalService } from "./service";
import { createPortalStore } from "./store";

type Holder = Record<symbol, Promise<MongoClient> | undefined>;

/** The ports the composition layer supplies: what the owner's customer, invoice and payments domains know. */
export type PortalPorts = Pick<PortalDeps, "payInvoice" | "markPaid"> & { loadSubject: LoadSubject };

/** An app's own database: one app's links and sessions are never stored in another app's data. */
export function portalDbName(appId: string, env: PortalEnv): string {
  return `${env.MONGODB_DB || "invoice_builder"}_${appId.replaceAll("-", "_")}`;
}

async function connect(appId: string, env: PortalEnv): Promise<MongoClient> {
  if (!env.MONGODB_URI) {
    throw new Error("Missing required environment variable MONGODB_URI");
  }
  const client = await new MongoClient(env.MONGODB_URI).connect();
  await createPortalStore(client.db(portalDbName(appId, env))).ensureIndexes();
  return client;
}

/** The portal runtime of one app; the app id is injected, never hard-coded here. */
export function createPortalRuntime(appId: string, ports: PortalPorts) {
  const RUNTIME = Symbol.for(`invoice-builder.${appId}.portal.runtime`);
  const holder = globalThis as unknown as Holder;

  return {
    /** One MongoDB connection per server process, created on first use. */
    async getPortalService(env: PortalEnv = process.env): Promise<PortalService> {
      const pending = (holder[RUNTIME] ??= connect(appId, env));
      try {
        const db = (await pending).db(portalDbName(appId, env));
        return createPortalService({
          ...ports,
          store: createPortalStore(db),
          // Resolved on send, so a portal without email settings still shows invoices and takes payments.
          notifier: { send: (message) => createNotifier(env).send(message) },
          linkUrl: (token) => linkUrl(appId, token, env),
        });
      } catch (error) {
        delete holder[RUNTIME];
        throw error;
      }
    },

    async closePortalRuntime(): Promise<void> {
      const pending = holder[RUNTIME];
      delete holder[RUNTIME];
      await (await pending)?.close();
    },
  };
}

export type PortalRuntime = ReturnType<typeof createPortalRuntime>;
