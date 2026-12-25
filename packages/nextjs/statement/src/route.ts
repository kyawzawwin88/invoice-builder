import { translator } from "@invoice-builder/nextjs-app-shell/i18n";
import { getLanguage } from "@invoice-builder/nextjs-app-shell/i18n/server";
import { createAuth } from "@invoice-builder/nextjs-auth";
import { Receiver } from "@upstash/qstash";
import { callbackUrl, requireEnv, type StatementEnv } from "./config";
import { callbackEventSchema } from "./contracts";
import { ROUTE_MESSAGES } from "./messages/route";
import type { StatementService } from "./service";

const text = (status: number, body: string) => new Response(body, { status });

/**
 * The callback QStash delivers the worker's answer to. The signature is verified against the
 * raw body and this app's callback URL before anything is parsed, so an unsigned, forged or
 * replayed-elsewhere request changes nothing. Duplicate deliveries answer 200 and apply once.
 */
export function createStatementCallbackRoute(
  appId: string,
  getService: () => Promise<StatementService>,
  env: StatementEnv = process.env,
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
        return text(400, "Invalid statement event");
      }
      await (await getService()).applyCallback(parsed.data);
      return text(200, "OK");
    },
  };
}

function safeJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

/** Downloads the latest statement PDF of a customer the signed-in user owns. */
export function createStatementPdfRoute(getService: () => Promise<StatementService>, auth = createAuth()) {
  return {
    async GET(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
      const user = await auth.requireSession();
      const { id } = await params;
      const pdf = await (await getService()).pdf(user.userId, id.toLowerCase());
      if (!pdf) {
        return text(404, translator(ROUTE_MESSAGES, { language: await getLanguage() })("notFound"));
      }
      return new Response(new Uint8Array(pdf), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": 'attachment; filename="statement.pdf"',
          "Cache-Control": "private, no-store",
        },
      });
    },
  };
}
