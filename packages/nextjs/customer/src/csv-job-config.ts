import { CALLBACK_PATH } from "./csv-job-contracts";

export type CsvJobEnv = Readonly<Record<string, string | undefined>>;

/** Fails naming only the variable; values (tokens, keys) never appear in a message. */
export function requireEnv(env: CsvJobEnv, name: string): string {
  const value = env[name];
  if (!value) {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
}

/** The lookbehind starts a match only at the first slash of a run, which keeps the scan linear. */
function withoutTrailingSlashes(url: string): string {
  return url.replace(/(?<!\/)\/+$/, "");
}

/** The app's own override wins: each app listens on its own port, so one base URL cannot serve all six. */
export function callbackUrl(appId: string, env: CsvJobEnv): string {
  const override = `CUSTOMER_CSV_CALLBACK_BASE_URL_${appId.toUpperCase().replaceAll("-", "_")}`;
  const base = env[override] || requireEnv(env, "CUSTOMER_CSV_CALLBACK_BASE_URL");
  return `${withoutTrailingSlashes(base)}${CALLBACK_PATH}`;
}

/** Publishes a JSON event to `destination` through the QStash REST API. */
export function createQstashPublisher(env: CsvJobEnv, fetchImpl: typeof fetch = fetch) {
  return async function publish(destination: string, body: string): Promise<void> {
    const url = requireEnv(env, "QSTASH_URL");
    const token = requireEnv(env, "QSTASH_TOKEN");
    const response = await fetchImpl(`${withoutTrailingSlashes(url)}/v2/publish/${destination}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body,
    });
    if (!response.ok) {
      throw new Error(`QStash rejected the event (HTTP ${response.status})`);
    }
  };
}
