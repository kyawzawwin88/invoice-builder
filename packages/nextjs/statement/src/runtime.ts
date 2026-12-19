import { createNotifier } from "@invoice-builder/nextjs-notification";
import { MongoClient } from "mongodb";
import { callbackUrl, createQstashPublisher, requireEnv, type StatementEnv } from "./config";
import { createStatementService, type LoadSubject, type StatementService } from "./service";
import { createStatementStore, type StatementStore } from "./store";

interface Runtime {
  client: MongoClient;
  store: StatementStore;
}

type Holder = Record<symbol, Promise<Runtime> | undefined>;

/** The app's own database, the same one its customers and invoices live in. */
export function statementDbName(appId: string, env: StatementEnv): string {
  return `${env.MONGODB_DB || "invoice_builder"}_${appId.replaceAll("-", "_")}`;
}

async function connect(appId: string, env: StatementEnv): Promise<Runtime> {
  const client = await new MongoClient(requireEnv(env, "MONGODB_URI")).connect();
  return { client, store: createStatementStore(client.db(statementDbName(appId, env))) };
}

/**
 * The statement runtime of one app. `loadSubject` is wired by the composition layer, because
 * statements must not import the customer domain. Queue, worker and mail settings are read
 * when used, so an app missing them still runs everything else.
 */
export function createStatementRuntime(appId: string, loadSubject: LoadSubject) {
  const RUNTIME = Symbol.for(`invoice-builder.${appId}.statement.runtime`);
  const holder = globalThis as unknown as Holder;

  return {
    async getStatementService(env: StatementEnv = process.env): Promise<StatementService> {
      const pending = (holder[RUNTIME] ??= connect(appId, env));
      try {
        return createStatementService({
          store: (await pending).store,
          loadSubject,
          publish: createQstashPublisher(env),
          workerUrl: () => requireEnv(env, "STATEMENT_PDF_WORKER_URL"),
          callbackUrl: () => callbackUrl(appId, env),
          notifier: () => createNotifier(env),
        });
      } catch (error) {
        delete holder[RUNTIME];
        throw error;
      }
    },

    async closeStatementRuntime(): Promise<void> {
      const pending = holder[RUNTIME];
      delete holder[RUNTIME];
      await (await pending)?.client.close();
    },
  };
}
