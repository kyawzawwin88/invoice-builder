import type { InvoiceRow } from "@invoice-builder/nextjs-invoice/status";
import type { Notifier } from "@invoice-builder/nextjs-notification";
import { STATEMENT_EVENTS, type CallbackEvent, type RequestedEvent } from "./contracts";
import { openInvoiceContent, type StatementLine } from "./open-invoices";
import type { FailureStage, StatementDoc, StatementStatus, StatementStore } from "./store";

/** A request or send that has not finished in this long is shown as failed and may be retried. */
export const STALE_AFTER_MS = 5 * 60 * 1000;

/** Everything about the customer the statement needs, resolved by the app's composition layer. */
export interface StatementSubject {
  customerName: string;
  currency: string;
  invoices: readonly InvoiceRow[];
  /** The primary contact's email, else the customer's own; null when neither exists. */
  recipient: string | null;
}

/** Returns null when the customer does not exist or belongs to another owner. */
export type LoadSubject = (ownerId: string, customerId: string) => Promise<StatementSubject | null>;

export interface StatementDeps {
  store: StatementStore;
  loadSubject: LoadSubject;
  /** Publishes a JSON event to a URL through QStash. */
  publish: (destination: string, body: string) => Promise<void>;
  workerUrl: () => string;
  callbackUrl: () => string;
  notifier: () => Notifier;
  now?: () => Date;
}

export interface StatementView {
  id: string;
  status: StatementStatus;
  failureStage?: FailureStage;
  failureMessage?: string;
  customerName: string;
  currency: string;
  balance: number;
  invoices: StatementLine[];
  requestedAt: Date;
  generatedAt?: Date;
  sentAt?: Date;
  sentTo?: string;
  hasPdf: boolean;
}

export interface StatementPanelData {
  statement: StatementView | null;
  /** Where "Send" would deliver; null disables sending. */
  recipient: string | null;
  /** The last statement email of this customer, from any of their statements; null when never sent. */
  lastSent: { at: Date; to: string } | null;
}

export type StatementResult = { ok: true } | { ok: false; error: string };

const QUEUE_FAILED = "The statement could not be queued for generation";
const TIMED_OUT = "The statement took too long";
const SEND_FAILED = "The email could not be sent";
const NO_RECIPIENT = "This customer has no email address to send the statement to";
const NOT_FOUND = "Customer not found";
const MISSING_ENV = /^Missing required environment variable [A-Z][A-Z0-9_]*$/;

/** Only a missing-variable message (which names the variable and nothing else) may reach the user. */
function safeMessage(error: unknown, fallback: string): string {
  return error instanceof Error && MISSING_ENV.test(error.message) ? error.message : fallback;
}

export function createStatementService({ store, loadSubject, publish, workerUrl, callbackUrl, notifier, now = () => new Date() }: StatementDeps) {
  const staleBefore = () => new Date(now().getTime() - STALE_AFTER_MS);

  /** In-flight work that outlived STALE_AFTER_MS is presented as failed so it can be retried. */
  function present(doc: StatementDoc): StatementView {
    const stale = now().getTime() - doc.updatedAt.getTime() >= STALE_AFTER_MS;
    const timedOut = stale && (doc.status === "requested" || doc.status === "sending");
    const timedOutStage: FailureStage = doc.status === "requested" ? "generation" : "sending";
    const stage: FailureStage | undefined = timedOut ? timedOutStage : doc.failureStage;
    return {
      id: doc._id.toHexString(),
      status: timedOut ? "failed" : doc.status,
      ...(stage && { failureStage: stage }),
      ...((timedOut || doc.failureMessage) && { failureMessage: timedOut ? TIMED_OUT : doc.failureMessage }),
      customerName: doc.customerName,
      currency: doc.currency,
      balance: doc.balance,
      invoices: doc.invoices,
      requestedAt: doc.requestedAt,
      ...(doc.generatedAt && { generatedAt: doc.generatedAt }),
      ...(doc.sentAt && { sentAt: doc.sentAt }),
      ...(doc.sentTo && { sentTo: doc.sentTo }),
      hasPdf: doc.pdf !== undefined,
    };
  }

  async function publishRequest(ownerId: string, id: string, content: RequestedEventContent): Promise<StatementResult> {
    try {
      const event: RequestedEvent = {
        event: STATEMENT_EVENTS.requested,
        statementId: id,
        ownerId,
        callbackUrl: callbackUrl(),
        customerName: content.customerName,
        currency: content.currency,
        generatedAt: now().toISOString().slice(0, 10),
        balance: content.balance,
        invoices: content.invoices,
      };
      await publish(workerUrl(), JSON.stringify(event));
      return { ok: true };
    } catch (error) {
      const message = safeMessage(error, QUEUE_FAILED);
      await store.failGeneration(id, ownerId, message, now());
      return { ok: false, error: message };
    }
  }

  async function snapshotOf(ownerId: string, customerId: string) {
    const subject = await loadSubject(ownerId, customerId);
    if (!subject) {
      return null;
    }
    return { subject, content: openInvoiceContent(subject.invoices) };
  }

  /** Emails the latest generated statement, with its PDF attached, to the customer. */
  async function send(ownerId: string, customerId: string): Promise<StatementResult> {
    const subject = await loadSubject(ownerId, customerId);
    if (!subject) {
      return { ok: false, error: NOT_FOUND };
    }
    if (!subject.recipient) {
      return { ok: false, error: NO_RECIPIENT };
    }
    const latest = await store.latest(ownerId, customerId);
    const claimed = latest
      ? await store.beginSending(latest._id.toHexString(), ownerId, customerId, staleBefore(), now())
      : null;
    if (!claimed?.pdf) {
      return { ok: false, error: "There is no generated statement to send" };
    }
    const id = claimed._id.toHexString();
    try {
      await notifier().send({
        to: [subject.recipient],
        cc: [],
        subject: `Statement of open invoices for ${claimed.customerName}`,
        text: `Please find attached your statement of open invoices. The total balance is ${claimed.currency} ${claimed.balance.toFixed(2)}.`,
        attachments: [
          {
            filename: "statement.pdf",
            contentType: "application/pdf",
            content: Buffer.from(claimed.pdf.buffer.subarray(0, claimed.pdf.length())).toString("base64"),
          },
        ],
      });
    } catch (error) {
      const message = safeMessage(error, SEND_FAILED);
      await store.failSending(id, ownerId, message, now());
      return { ok: false, error: message };
    }
    await store.markSent(id, ownerId, subject.recipient, now());
    return { ok: true };
  }

  return {
    /** The latest statement of the customer and where it would be sent. */
    async panel(ownerId: string, customerId: string): Promise<StatementPanelData> {
      const [subject, latest, sent] = await Promise.all([
        loadSubject(ownerId, customerId),
        store.latest(ownerId, customerId),
        store.lastSent(ownerId, customerId),
      ]);
      return {
        statement: subject && latest ? present(latest) : null,
        recipient: subject?.recipient ?? null,
        lastSent: subject && sent?.sentAt && sent.sentTo ? { at: sent.sentAt, to: sent.sentTo } : null,
      };
    },

    /** Snapshots the customer's open invoices into a new statement and asks the worker for its PDF. */
    async generate(ownerId: string, customerId: string): Promise<StatementResult> {
      const snapshot = await snapshotOf(ownerId, customerId);
      if (!snapshot) {
        return { ok: false, error: NOT_FOUND };
      }
      const latest = await store.latest(ownerId, customerId);
      if (latest && present(latest).status === "requested") {
        return { ok: false, error: "A statement is already being generated" };
      }
      const content = { customerName: snapshot.subject.customerName, currency: snapshot.subject.currency, ...snapshot.content };
      const id = await store.insert({ ownerId, customerId, ...content }, now());
      return publishRequest(ownerId, id, content);
    },

    /** Retries whatever failed: generation asks the worker again, sending resends the stored PDF. */
    async retry(ownerId: string, customerId: string): Promise<StatementResult> {
      const latest = await store.latest(ownerId, customerId);
      const view = latest ? present(latest) : null;
      if (view?.status !== "failed") {
        return { ok: false, error: "There is nothing to retry" };
      }
      if (view.failureStage === "sending") {
        return send(ownerId, customerId);
      }
      const snapshot = await snapshotOf(ownerId, customerId);
      if (!snapshot) {
        return { ok: false, error: NOT_FOUND };
      }
      const content = { customerName: snapshot.subject.customerName, currency: snapshot.subject.currency, ...snapshot.content };
      const reset = await store.resetForRetry(view.id, ownerId, customerId, content, staleBefore(), now());
      return reset ? publishRequest(ownerId, view.id, content) : { ok: false, error: "There is nothing to retry" };
    },

    send,

    /** Applies the worker's verified answer. Duplicates and late answers change nothing. */
    async applyCallback(event: CallbackEvent): Promise<"applied" | "ignored"> {
      const applied =
        event.event === STATEMENT_EVENTS.generated
          ? await store.completeGeneration(event.statementId, event.ownerId, Buffer.from(event.pdfBase64, "base64"), now())
          : await store.failGeneration(event.statementId, event.ownerId, event.reason, now());
      return applied ? "applied" : "ignored";
    },

    /** The stored PDF of the customer's latest statement, or null. */
    async pdf(ownerId: string, customerId: string): Promise<Buffer | null> {
      const [subject, latest] = await Promise.all([loadSubject(ownerId, customerId), store.latest(ownerId, customerId)]);
      return subject && latest?.pdf ? Buffer.from(latest.pdf.buffer.subarray(0, latest.pdf.length())) : null;
    },
  };
}

type RequestedEventContent = Pick<RequestedEvent, "customerName" | "currency" | "balance" | "invoices">;

export type StatementService = ReturnType<typeof createStatementService>;
