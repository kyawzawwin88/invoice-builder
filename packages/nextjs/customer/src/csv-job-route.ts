import { Receiver } from "@upstash/qstash";
import { callbackUrl, requireEnv, type CsvJobEnv } from "./csv-job-config";
import { callbackEventSchema, MAX_MESSAGE_BYTES } from "./csv-job-contracts";
import type { CsvJobService } from "./csv-job-service";

const text = (status: number, body: string) => new Response(body, { status });

function safeJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

/**
 * The callback QStash delivers the worker's answer to. The signature is verified against the
 * raw body and this app's callback URL before anything is parsed, so an unsigned, forged or
 * replayed-elsewhere request changes nothing. Duplicate deliveries answer 200 and apply once.
 */
export function createCsvJobCallbackRoute(
  appId: string,
  getService: () => Promise<CsvJobService>,
  env: CsvJobEnv = process.env,
) {
  return {
    async POST(request: Request): Promise<Response> {
      const body = await request.text();
      const signature = request.headers.get("Upstash-Signature");
      if (!signature) {
        return text(401, "Unauthorized");
      }
      if (Buffer.byteLength(body) > MAX_MESSAGE_BYTES) {
        return text(413, "Payload too large");
      }
      let url: string;
      let receiver: Receiver;
      try {
        url = callbackUrl(appId, env);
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
      const parsed = callbackEventSchema.safeParse(safeJson(body));
      if (!parsed.success) {
        return text(400, "Invalid customer CSV event");
      }
      await (await getService()).applyCallback(parsed.data);
      return text(200, "OK");
    },
  };
}
