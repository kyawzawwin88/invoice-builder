export type QueueEnv = Readonly<Record<string, string | undefined>>;

/** Strips trailing slashes in one linear pass (a `/\/+$/` regex backtracks quadratically). */
export function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value[end - 1] === "/") {
    end -= 1;
  }
  return value.slice(0, end);
}

/** Fails naming only the variable; values (tokens, keys) never appear in a message. */
export function requireEnv(env: QueueEnv, name: string): string {
  const value = env[name];
  if (!value) {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
}

/**
 * Where a worker's answer is delivered: `<prefix>_<APP_ID>` wins over `<prefix>`, because each app
 * listens on its own port, so one base URL cannot serve all six.
 */
export function appCallbackUrl(prefix: string, path: string, appId: string, env: QueueEnv): string {
  const override = `${prefix}_${appId.toUpperCase().replaceAll("-", "_")}`;
  const base = env[override] || requireEnv(env, prefix);
  return `${trimTrailingSlashes(base)}${path}`;
}

/** Publishes a JSON event to `destination` through the QStash REST API. */
export function createQstashPublisher(env: QueueEnv, fetchImpl: typeof fetch = fetch) {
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
