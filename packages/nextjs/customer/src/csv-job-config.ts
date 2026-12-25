import { appCallbackUrl, type QueueEnv } from "@invoice-builder/nextjs-queue";
import { CALLBACK_PATH } from "./csv-job-contracts";

export { createQstashPublisher, requireEnv } from "@invoice-builder/nextjs-queue";

export type CsvJobEnv = QueueEnv;

export function callbackUrl(appId: string, env: CsvJobEnv): string {
  return appCallbackUrl("CUSTOMER_CSV_CALLBACK_BASE_URL", CALLBACK_PATH, appId, env);
}
