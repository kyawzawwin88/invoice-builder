import { createQstashCallbackRoute } from "@invoice-builder/nextjs-queue";
import { callbackUrl, type CsvJobEnv } from "./csv-job-config";
import { callbackEventSchema } from "./csv-job-contracts";
import type { CsvJobService } from "./csv-job-service";

/** The callback QStash delivers the CSV worker's answer to. */
export function createCsvJobCallbackRoute(
  appId: string,
  getService: () => Promise<CsvJobService>,
  env: CsvJobEnv = process.env,
) {
  return createQstashCallbackRoute({
    env,
    url: () => callbackUrl(appId, env),
    schema: callbackEventSchema,
    invalidMessage: "Invalid customer CSV event",
    apply: async (event) => (await getService()).applyCallback(event),
  });
}
