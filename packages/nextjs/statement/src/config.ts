import { appCallbackUrl, type QueueEnv } from "@invoice-builder/nextjs-queue";
import { CALLBACK_PATH } from "./contracts";

export { createQstashPublisher, requireEnv, trimTrailingSlashes } from "@invoice-builder/nextjs-queue";

export type StatementEnv = QueueEnv;

export function callbackUrl(appId: string, env: StatementEnv): string {
  return appCallbackUrl("STATEMENT_CALLBACK_BASE_URL", CALLBACK_PATH, appId, env);
}
