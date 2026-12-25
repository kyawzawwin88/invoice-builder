import { Receiver } from "@upstash/qstash";

export type ScheduledRunEnv = Readonly<Record<string, string | undefined>>;

const text = (status: number, body: string) => new Response(body, { status });

function requireEnv(env: ScheduledRunEnv, name: string): string {
  const value = env[name];
  if (!value) {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
}

/** Strips trailing slashes in one linear pass; a `/\/+$/` regex backtracks quadratically on a long run of slashes. */
function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value[end - 1] === "/") {
    end -= 1;
  }
  return value.slice(0, end);
}

/** The public URL QStash calls for this app; the app's own variable wins, as each app has its own port. */
export function scheduledRunUrl(appId: string, path: string, env: ScheduledRunEnv, variable = "AUTOPAY_RUN_BASE_URL"): string {
  const override = `${variable}_${appId.toUpperCase().replaceAll("-", "_")}`;
  const base = env[override] || requireEnv(env, variable);
  return `${trimTrailingSlashes(base)}${path}`;
}

/**
 * The route a QStash schedule calls to run due work, such as autopay charges. It has no session: the
 * request must carry a QStash signature that verifies against the raw body and this app's URL,
 * and anything else is refused before `run` is reached. `run` answers whether it all went well;
 * on false the route answers 500 so QStash delivers again, which is safe only because what
 * `run` does is idempotent. `baseUrlVariable` names the setting that holds this app's public URL.
 */
export function createScheduledRunRoute(
  appId: string,
  path: string,
  run: () => Promise<{ ok: boolean }>,
  env: ScheduledRunEnv = process.env,
  baseUrlVariable?: string,
) {
  return {
    async POST(request: Request): Promise<Response> {
      const body = await request.text();
      const signature = request.headers.get("Upstash-Signature");
      if (!signature) {
        return text(401, "Unauthorized");
      }
      let url: string;
      let receiver: Receiver;
      try {
        url = scheduledRunUrl(appId, path, env, baseUrlVariable);
        receiver = new Receiver({
          currentSigningKey: requireEnv(env, "QSTASH_CURRENT_SIGNING_KEY"),
          nextSigningKey: requireEnv(env, "QSTASH_NEXT_SIGNING_KEY"),
        });
      } catch (error) {
        return text(500, (error as Error).message);
      }
      if (!(await receiver.verify({ signature, body, url }).catch(() => false))) {
        return text(401, "Unauthorized");
      }
      const result = await run();
      return Response.json(result, { status: result.ok ? 200 : 500 });
    },
  };
}
