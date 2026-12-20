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
 * Reads the request body without ever holding more than `max` bytes: it stops at the first chunk
 * that crosses the ceiling and cancels the rest of the stream. Returns null when the body is over.
 */
async function readBounded(request: Request, max: number): Promise<string | null> {
  const reader = request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    total += value.byteLength;
    if (total > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/**
 * The callback QStash delivers the worker's answer to. The signature is verified against the
 * raw body, read up to 1 MB, and this app's callback URL before anything is parsed, so an unsigned, forged or
 * replayed-elsewhere request changes nothing. Duplicate deliveries answer 200 and apply once.
 */
export function createCsvJobCallbackRoute(
  appId: string,
  getService: () => Promise<CsvJobService>,
  env: CsvJobEnv = process.env,
) {
  return {
    async POST(request: Request): Promise<Response> {
      const signature = request.headers.get("Upstash-Signature");
      if (!signature) {
        return text(401, "Unauthorized");
      }
      const body = await readBounded(request, MAX_MESSAGE_BYTES);
      if (body === null) {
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
