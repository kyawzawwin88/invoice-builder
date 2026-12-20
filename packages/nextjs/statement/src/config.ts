import { CALLBACK_PATH } from "./contracts";

export type StatementEnv = Readonly<Record<string, string | undefined>>;

/** Strips trailing slashes in one linear pass (a `/\/+$/` regex backtracks quadratically). */
export function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value[end - 1] === "/") {
    end -= 1;
  }
  return value.slice(0, end);
}

/** Fails naming only the variable; values (tokens, keys) never appear in a message. */
export function requireEnv(env: StatementEnv, name: string): string {
  const value = env[name];
  if (!value) {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
}

/** The app's own override wins: each app listens on its own port, so one base URL cannot serve all six. */
export function callbackUrl(appId: string, env: StatementEnv): string {
  const override = `STATEMENT_CALLBACK_BASE_URL_${appId.toUpperCase().replaceAll("-", "_")}`;
  const base = env[override] || requireEnv(env, "STATEMENT_CALLBACK_BASE_URL");
  return `${trimTrailingSlashes(base)}${CALLBACK_PATH}`;
}

/** Publishes a JSON event to `destination` through the QStash REST API. */
export function createQstashPublisher(env: StatementEnv, fetchImpl: typeof fetch = fetch) {
  return async function publish(destination: string, body: string): Promise<void> {
    const url = requireEnv(env, "QSTASH_URL");
    const token = requireEnv(env, "QSTASH_TOKEN");
    const response = await fetchImpl(`${trimTrailingSlashes(url)}/v2/publish/${destination}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body,
    });
    if (!response.ok) {
      throw new Error(`QStash rejected the event (HTTP ${response.status})`);
    }
  };
}
