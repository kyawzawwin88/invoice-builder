import type { Charged, InvoiceCharge, ResolvedPaymentsDeps } from "./service-types";

/**
 * Claims `chargeKey`, charges once and settles it. A retry sends the inputs stored when the charge
 * was claimed, never the current ones, so one key always means one provider request.
 */
export async function executeCharge(
  { store, provider, notices, now }: ResolvedPaymentsDeps,
  ownerId: string,
  request: InvoiceCharge,
  chargeKey: string,
  refs: { customerRef: string; methodRef: string },
  failedNotice: (reason: string) => string,
): Promise<Charged> {
  const began = await store.beginCharge({
    ownerId,
    customerId: request.customerId,
    chargeKey,
    customerRef: refs.customerRef,
    methodRef: refs.methodRef,
    amountMinor: request.amountMinor,
    currency: request.currency,
    status: "pending",
    createdAt: now(),
  });
  const previous = began.claimed ? undefined : began.existing;
  if (previous?.status === "succeeded") {
    return { status: "succeeded", chargeRef: previous.chargeRef as string, duplicate: true };
  }
  if (previous?.status === "failed") {
    return { status: "failed", reason: previous.reason as string, duplicate: true };
  }
  let outcome;
  try {
    outcome = await provider.charge({
      idempotencyKey: chargeKey,
      customerRef: (previous ?? refs).customerRef,
      methodRef: (previous ?? refs).methodRef,
      amountMinor: (previous ?? request).amountMinor,
      currency: (previous ?? request).currency,
    });
  } catch {
    return { status: "pending" };
  }
  if (outcome.ok) {
    await store.settleCharge(ownerId, chargeKey, { status: "succeeded", chargeRef: outcome.chargeRef }, now());
    return { status: "succeeded", chargeRef: outcome.chargeRef, duplicate: previous !== undefined };
  }
  // The notice is idempotent on the key, so it is written before settling: a crash in between
  // replays the same failed outcome and does not notify twice.
  await notices.add(ownerId, `charge-failed:${chargeKey}`, request.customerId, failedNotice(outcome.reason));
  await store.settleCharge(ownerId, chargeKey, { status: "failed", reason: outcome.reason }, now());
  return { status: "failed", reason: outcome.reason, duplicate: previous !== undefined };
}
