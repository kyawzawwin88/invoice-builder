import { ObjectId } from "mongodb";
import type { DeliveryDoc, DeliveryStatus, DeliveryStore } from "./delivery-store";

/** An attempt with no recorded outcome for this long is shown as unconfirmed. */
export const DELIVERY_STALE_AFTER_MS = 5 * 60 * 1000;
/**
 * How long after its first attempt an unconfirmed delivery may be retried. Resend keeps an
 * idempotency key for 24 hours; the margin keeps a retry from arriving after that.
 */
export const DELIVERY_RETRY_WINDOW_MS = 24 * 60 * 60 * 1000 - DELIVERY_STALE_AFTER_MS;

const NOT_SENT = "The email could not be sent";

export interface DeliveryRecipients {
  to: string[];
  cc: string[];
}

/** What the sender learnt: `failed` means the provider cannot have accepted the message. */
export type Transmission = { outcome: "sent" } | { outcome: "failed" | "unconfirmed"; message: string };

/** Sends the invoice email; the key is the same for every attempt of one delivery. */
export type Transmit = (recipients: DeliveryRecipients, idempotencyKey: string) => Promise<Transmission>;

export type DeliveryReport =
  | ({ status: "sent" } & DeliveryRecipients)
  | { status: "failed" | "unconfirmed"; message: string }
  | { status: "sending" | "busy" | "expired" };

export interface DeliveryView extends DeliveryRecipients {
  id: string;
  status: DeliveryStatus;
  /** `expired`: unconfirmed for too long to be retried safely. */
  retry: "offered" | "expired" | "none";
  attempts: { startedAt: Date; outcome: DeliveryStatus; message?: string }[];
}

export interface DeliveryServiceDeps {
  deliveries: DeliveryStore;
  now?: () => Date;
  newAttemptId?: () => string;
}

function retryOf({ status, attempts }: DeliveryDoc, now: Date): DeliveryView["retry"] {
  if (status === "failed") {
    return "offered";
  }
  if (status !== "unconfirmed") {
    return "none";
  }
  return now.getTime() - attempts[0].startedAt.getTime() < DELIVERY_RETRY_WINDOW_MS ? "offered" : "expired";
}

function viewOf(doc: DeliveryDoc, now: Date): DeliveryView {
  const { _id, to, cc, status, attempts } = doc;
  return {
    id: _id.toHexString(),
    to,
    cc,
    status,
    retry: retryOf(doc, now),
    attempts: attempts.map(({ startedAt, outcome, message }, index) => ({
      startedAt,
      outcome: outcome ?? (status === "sending" && index === attempts.length - 1 ? "sending" : "unconfirmed"),
      ...(message && { message }),
    })),
  };
}

function reportOf({ status, to, cc, attempts }: DeliveryDoc): DeliveryReport {
  if (status === "sent") {
    return { status, to, cc };
  }
  if (status === "sending") {
    return { status };
  }
  return { status, message: attempts[attempts.length - 1].message ?? NOT_SENT };
}

/** Calls the provider for the delivery's latest attempt, which is already stored, and settles it. */
function createRun(deliveries: DeliveryStore, now: () => Date) {
  /** `unsure`: an earlier attempt may have been accepted, so the delivery can no longer be `failed`. */
  return async function run(doc: DeliveryDoc, unsure: boolean, transmit: Transmit): Promise<DeliveryReport> {
    const { _id, to, cc, attempts } = doc;
    const index = attempts.length - 1;
    const attemptId = attempts[index].id;
    let result: Transmission;
    try {
      result = await transmit({ to, cc }, `invoice-delivery-${_id.toHexString()}`);
    } catch {
      result = { outcome: "unconfirmed", message: NOT_SENT };
    }
    const status = result.outcome === "failed" && unsure ? "unconfirmed" : result.outcome;
    try {
      if (result.outcome === "sent") {
        await deliveries.accept(_id, attemptId, now());
      } else {
        const ended = { id: attemptId, endedAt: now(), outcome: result.outcome, message: result.message };
        await deliveries.reject(_id, index, ended, status as "failed" | "unconfirmed");
      }
    } catch {
      // The delivery stays `sending` and is later shown as unconfirmed. The error is not logged:
      // it can carry the recipients.
      console.error("Recording an invoice email delivery failed");
    }
    return result.outcome === "sent"
      ? { status: "sent", to, cc }
      : { status: status as "failed" | "unconfirmed", message: result.message };
  };
}

export function createDeliveryService({ deliveries, now = () => new Date(), newAttemptId = () => crypto.randomUUID() }: DeliveryServiceDeps) {
  const run = createRun(deliveries, now);
  const attempt = () => ({ id: newAttemptId(), startedAt: now() });
  const expire = (ownerId: string, invoiceId: string) =>
    deliveries.expire(ownerId, invoiceId, new Date(now().getTime() - DELIVERY_STALE_AFTER_MS));

  return {
    /** The deliveries of the owner's invoice, newest first. */
    async list(ownerId: string, invoiceId: string): Promise<DeliveryView[]> {
      await expire(ownerId, invoiceId);
      return (await deliveries.list(ownerId, invoiceId)).map((doc) => viewOf(doc, now()));
    },

    /** Sends a new delivery once; the same key again only reports the stored one. */
    async send(
      ownerId: string,
      invoiceId: string,
      { key, to, cc }: DeliveryRecipients & { key: string },
      transmit: Transmit,
    ): Promise<DeliveryReport> {
      await expire(ownerId, invoiceId);
      const stored = await deliveries.findByKey(ownerId, invoiceId, key);
      if (stored) {
        return reportOf(stored);
      }
      const first = attempt();
      const doc: DeliveryDoc = { _id: new ObjectId(), ownerId, invoiceId, key, to, cc, status: "sending", attemptedAt: first.startedAt, attempts: [first] };
      if (await deliveries.insert(doc)) {
        return run(doc, false, transmit);
      }
      const raced = await deliveries.findByKey(ownerId, invoiceId, key);
      return raced ? reportOf(raced) : { status: "busy" };
    },

    /** Retries to the stored recipients. Null when the owner's invoice has no such delivery. */
    async retry(ownerId: string, invoiceId: string, id: string, transmit: Transmit): Promise<DeliveryReport | null> {
      await expire(ownerId, invoiceId);
      const doc = await deliveries.find(ownerId, invoiceId, id);
      if (!doc) {
        return null;
      }
      const retry = retryOf(doc, now());
      if (retry !== "offered") {
        return retry === "expired" ? { status: "expired" } : reportOf(doc);
      }
      const next = attempt();
      if (await deliveries.restart(doc, next)) {
        const attempts = [...doc.attempts, next];
        return run({ ...doc, attempts }, doc.status === "unconfirmed", transmit);
      }
      const current = (await deliveries.find(ownerId, invoiceId, id)) as DeliveryDoc;
      return current.attempts.length > doc.attempts.length ? reportOf(current) : { status: "busy" };
    },
  };
}

export type DeliveryService = ReturnType<typeof createDeliveryService>;
