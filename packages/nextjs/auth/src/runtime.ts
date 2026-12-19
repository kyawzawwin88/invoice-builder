import { MongoClient } from "mongodb";
import { loadAuthConfig, type AuthEnv } from "./config";
import { createAuthService, type AuthService } from "./service";
import { createAuthStore } from "./store";

interface Runtime {
  client: MongoClient;
  service: AuthService;
}

const RUNTIME = Symbol.for("invoice-builder.nextjs-auth.runtime");
type Holder = { [RUNTIME]?: Promise<Runtime> };

async function connect(env: AuthEnv): Promise<Runtime> {
  const config = loadAuthConfig(env);
  const client = await new MongoClient(config.mongoUri).connect();
  const store = createAuthStore(client.db(config.dbName));
  await store.ensureIndexes();
  return { client, service: createAuthService(store, config) };
}

/** One MongoDB connection per server process, created on first use and shared by all callers. */
export async function getAuthService(env: AuthEnv = process.env): Promise<AuthService> {
  const holder = globalThis as Holder;
  const pending = (holder[RUNTIME] ??= connect(env));
  try {
    return (await pending).service;
  } catch (error) {
    delete holder[RUNTIME];
    throw error;
  }
}

export async function closeAuthRuntime(): Promise<void> {
  const holder = globalThis as Holder;
  const pending = holder[RUNTIME];
  delete holder[RUNTIME];
  await (await pending)?.client.close();
}
