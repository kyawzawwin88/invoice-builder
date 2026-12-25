import { amountsOf } from "./amounts";
import type { FailureStage, StatementDoc } from "./store";
import { STALE_AFTER_MS, type StatementView } from "./types";

const TIMED_OUT = "The statement took too long";

/** In-flight work that outlived STALE_AFTER_MS is presented as failed so it can be retried. */
export function presentStatement(doc: StatementDoc, now: Date): StatementView {
  const stale = now.getTime() - doc.updatedAt.getTime() >= STALE_AFTER_MS;
  const timedOut = stale && (doc.status === "requested" || doc.status === "sending");
  const timedOutStage: FailureStage = doc.status === "requested" ? "generation" : "sending";
  const stage: FailureStage | undefined = timedOut ? timedOutStage : doc.failureStage;
  return {
    id: doc._id.toHexString(),
    status: timedOut ? "failed" : doc.status,
    ...(stage && { failureStage: stage }),
    ...((timedOut || doc.failureMessage) && { failureMessage: timedOut ? TIMED_OUT : doc.failureMessage }),
    customerName: doc.customerName,
    ...amountsOf(doc),
    requestedAt: doc.requestedAt,
    ...(doc.generatedAt && { generatedAt: doc.generatedAt }),
    ...(doc.sentAt && { sentAt: doc.sentAt }),
    ...(doc.sentTo && { sentTo: doc.sentTo }),
    hasPdf: doc.pdf !== undefined,
  };
}
