import { createScheduledRunRoute } from "@invoice-builder/nextjs-payments";
import { createRecurringService } from "../../../../domains/recurring-invoicing/runtime";
import { app } from "../../../../domains/recurring-invoicing/entry";

export const AUTOPAY_RUN_PATH = "/api/webhooks/autopay-run";

/**
 * Called by a QStash schedule, not by a signed-in user (the login gate lets `/api/webhooks/`
 * through). The route verifies the QStash signature before anything runs, then drafts and charges what
 * is due for every owner, each owner on their own data.
 */
export const POST = createScheduledRunRoute(app.id, AUTOPAY_RUN_PATH, async () => {
  const summary = await createRecurringService().runAllDue();
  return { ok: summary.failedOwners === 0 && summary.draftsFailed === 0, ...summary };
}).POST;
