import { createQstashCallbackRoute, type QueueEnv } from "@invoice-builder/nextjs-queue";
import { createPaymentRecordActionsFor } from "./actions";
import { callbackSchema } from "./contracts";
import { createPaymentRecordRuntime, paymentCallbackUrl } from "./runtime";

export type { ImportState, PaymentRecordActions } from "./actions";
export { createPaymentRecordPages, type PaymentRecordPagesOptions } from "./pages";

/**
 * Payment record import for one app. An app opts in by re-exporting these actions from its own
 * `"use server"` module and adding the pages and the callback route; without them it has nothing.
 */
export function createPaymentRecordActions(appId: string) {
  return createPaymentRecordActionsFor(createPaymentRecordRuntime(appId).getService);
}

/** The callback QStash delivers the parsed payment file to. */
export function createPaymentRecordCallbackRoute(appId: string, env: QueueEnv = process.env) {
  const runtime = createPaymentRecordRuntime(appId);
  return createQstashCallbackRoute({
    env,
    url: () => paymentCallbackUrl(appId, env),
    schema: callbackSchema,
    invalidMessage: "Invalid payment CSV event",
    apply: async (event) => (await runtime.getService(env)).applyCallback(event),
  });
}
