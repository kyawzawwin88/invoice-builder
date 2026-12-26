import { Receiver } from "@upstash/qstash";
import type { z } from "zod";
import { requireEnv, type QueueEnv } from "./env";

/** QStash accepts messages up to 1 MB, in either direction. */
export const MAX_MESSAGE_BYTES = 1_000_000;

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

export interface CallbackRouteOptions<Event> {
  env: QueueEnv;
  /** This app's public callback URL, which the signature's subject must equal. */
  url: () => string;
  schema: z.ZodType<Event>;
  /** Answered with a 400 when a signed message does not match the schema. */
  invalidMessage: string;
  apply: (event: Event) => Promise<unknown>;
}

/**
 * The callback QStash delivers a worker's answer to. The signature is verified against the raw
 * body, read up to 1 MB, and the callback URL before anything is parsed, so an unsigned, forged or
 * replayed-elsewhere request changes nothing. `apply` must be idempotent: every accepted delivery
 * answers 200, so QStash stops redelivering it.
 */
export function createQstashCallbackRoute<Event>({ env, url, schema, invalidMessage, apply }: CallbackRouteOptions<Event>) {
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
      let subject: string;
      let receiver: Receiver;
      try {
        subject = url();
        receiver = new Receiver({
          currentSigningKey: requireEnv(env, "QSTASH_CURRENT_SIGNING_KEY"),
          nextSigningKey: requireEnv(env, "QSTASH_NEXT_SIGNING_KEY"),
        });
      } catch (error) {
        return text(500, (error as Error).message);
      }
      if (!(await receiver.verify({ signature, body, url: subject }).catch(() => false))) {
        return text(401, "Unauthorized");
      }
      const parsed = schema.safeParse(safeJson(body));
      if (!parsed.success) {
        return text(400, invalidMessage);
      }
      await apply(parsed.data);
      return text(200, "OK");
    },
  };
}
