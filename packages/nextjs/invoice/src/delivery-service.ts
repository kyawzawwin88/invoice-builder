import { ObjectId } from "mongodb";
import type { DeliveryDoc, DeliveryStatus, DeliveryStore } from "./delivery-store";
import { english } from "./messages/errors";

/** An attempt with no recorded outcome for this long is shown as unconfirmed. */
export const DELIVERY_STALE_AFTER_MS = 5 * 60 * 1000;
/**
 * How long after its first attempt an unconfirmed delivery may be retried. Resend keeps an
 * idempotency key for 24 hours; the margin keeps a retry from arriving after that.
 */
export const DELIVERY_RETRY_WINDOW_MS = 24 * 60 * 60 * 1000 - DELIVERY_STALE_AFTER_MS;

const NOT_SENT = english("emailNotSent");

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
  /** `no-retry`: the delivery is of a kind that is never sent again. */
  | { status: "sending" | "busy" | "expired" | "no-retry" };

export interface DeliveryView extends DeliveryRecipients {
  id: string;
  kind: "invoice" | "reminder";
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

function retryOf({ kind, status, attempts }: DeliveryDoc, now: Date): DeliveryView["retry"] {
  // A retry builds the invoice email, so it must never run for a reminder.
  if (kind === "reminder") {
    return "none";
  }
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
    kind: doc.kind ?? "invoice",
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

type Send = DeliveryRecipients & { key: string; kind?: "reminder" };
/** `fresh`: this call stored the delivery and called the provider. */
export type ReminderDelivery = { fresh: boolean; report: DeliveryReport };

/** Stores and sends a new delivery; the same key again only reports the stored one. */
function createStart(deliveries: DeliveryStore, now: () => Date, newAttemptId: () => string) {
  const run = createRun(deliveries, now);
  return async function start(ownerId: string, invoiceId: string, send: Send, transmit: Transmit): Promise<ReminderDelivery> {
    const { key, kind, to, cc } = send;
    const stored = await deliveries.findByKey(ownerId, invoiceId, key);
    if (stored) {
      return { fresh: false, report: reportOf(stored) };
    }
    const first = { id: newAttemptId(), startedAt: now() };
    const doc: DeliveryDoc = { _id: new ObjectId(), ownerId, invoiceId, key, to, cc, status: "sending", attemptedAt: first.startedAt, attempts: [first], ...(kind && { kind }) };
    if (await deliveries.insert(doc)) {
      return { fresh: true, report: await run(doc, false, transmit) };
    }
    const raced = await deliveries.findByKey(ownerId, invoiceId, key);
    return { fresh: false, report: raced ? reportOf(raced) : { status: "busy" } };
  };
}

/** Runs one more attempt of a stored delivery, when it may still be retried. */
function createRetry(deliveries: DeliveryStore, now: () => Date, newAttemptId: () => string) {
  const run = createRun(deliveries, now);
  const attempt = () => ({ id: newAttemptId(), startedAt: now() });
  return async function retry(ownerId: string, invoiceId: string, id: string, transmit: Transmit): Promise<DeliveryReport | null> {
    const doc = await deliveries.find(ownerId, invoiceId, id);
    if (!doc) {
      return null;
    }
    if (doc.kind === "reminder") {
      return { status: "no-retry" };
    }
    const offer = retryOf(doc, now());
    if (offer !== "offered") {
      return offer === "expired" ? { status: "expired" } : reportOf(doc);
    }
    const next = attempt();
    if (await deliveries.restart(doc, next)) {
      const attempts = [...doc.attempts, next];
      return run({ ...doc, attempts }, doc.status === "unconfirmed", transmit);
    }
    const current = (await deliveries.find(ownerId, invoiceId, id)) as DeliveryDoc;
    return current.attempts.length > doc.attempts.length ? reportOf(current) : { status: "busy" };
  };
}

export function createDeliveryService({ deliveries, now = () => new Date(), newAttemptId = () => crypto.randomUUID() }: DeliveryServiceDeps) {
  const start = createStart(deliveries, now, newAttemptId);
  const retryStored = createRetry(deliveries, now, newAttemptId);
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
      return (await start(ownerId, invoiceId, { key, to, cc }, transmit)).report;
    },

    /** The one reminder of an invoice and UTC reminder day; no later call sends it again. */
    async sendReminder(
      ownerId: string,
      invoiceId: string,
      { day, to, cc }: DeliveryRecipients & { day: Date },
      transmit: Transmit,
    ): Promise<ReminderDelivery> {
      await expire(ownerId, invoiceId);
      const key = `reminder-${day.toISOString().slice(0, 10)}`;
      return start(ownerId, invoiceId, { key, kind: "reminder", to, cc }, transmit);
    },

    /** Retries to the stored recipients. Null when the owner's invoice has no such delivery. */
    async retry(ownerId: string, invoiceId: string, id: string, transmit: Transmit): Promise<DeliveryReport | null> {
      await expire(ownerId, invoiceId);
      return retryStored(ownerId, invoiceId, id, transmit);
    },
  };
}

export type DeliveryService = ReturnType<typeof createDeliveryService>;
