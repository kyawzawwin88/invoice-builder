import { FAILURE_MESSAGES } from "./messages/failures";
import { STATEMENT_EVENTS, type RequestedEvent } from "./contracts";
import { openInvoiceContent } from "./open-invoices";
import { presentStatement } from "./present";
import { sendStatement } from "./send";
import type { Snapshot } from "./store";
import { NOT_FOUND, safeMessage, staleBefore, type StatementContext, type StatementResult } from "./types";

const { notQueued: QUEUE_FAILED, alreadyGenerating: ALREADY_GENERATING, nothingToRetry: NOTHING_TO_RETRY } = FAILURE_MESSAGES.en;

async function publishRequest(context: StatementContext, ownerId: string, id: string, content: Snapshot): Promise<StatementResult> {
  const { store, publish, workerUrl, callbackUrl, now } = context;
  try {
    const event: RequestedEvent = {
      event: STATEMENT_EVENTS.requested,
      statementId: id,
      ownerId,
      callbackUrl: callbackUrl(),
      customerName: content.customerName,
      generatedAt: now().toISOString().slice(0, 10),
      balances: content.balances,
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

async function snapshotOf({ loadSubject }: StatementContext, ownerId: string, customerId: string): Promise<Snapshot | null> {
  const subject = await loadSubject(ownerId, customerId);
  return subject && { customerName: subject.customerName, ...openInvoiceContent(subject.invoices, subject.currency) };
}

/** Snapshots the customer's open invoices into a new statement and asks the worker for its PDF. */
export async function generateStatement(context: StatementContext, ownerId: string, customerId: string): Promise<StatementResult> {
  const { store, now } = context;
  const content = await snapshotOf(context, ownerId, customerId);
  if (!content) {
    return { ok: false, error: NOT_FOUND };
  }
  const latest = await store.latest(ownerId, customerId);
  if (latest && presentStatement(latest, now()).status === "requested") {
    return { ok: false, error: ALREADY_GENERATING };
  }
  const id = await store.insert({ ownerId, customerId, ...content }, now());
  return publishRequest(context, ownerId, id, content);
}

/** Retries whatever failed: generation asks the worker again, sending resends the stored PDF. */
export async function retryStatement(context: StatementContext, ownerId: string, customerId: string): Promise<StatementResult> {
  const { store, now } = context;
  const latest = await store.latest(ownerId, customerId);
  const view = latest ? presentStatement(latest, now()) : null;
  if (view?.status !== "failed") {
    return { ok: false, error: NOTHING_TO_RETRY };
  }
  if (view.failureStage === "sending") {
    return sendStatement(context, ownerId, customerId);
  }
  const content = await snapshotOf(context, ownerId, customerId);
  if (!content) {
    return { ok: false, error: NOT_FOUND };
  }
  const reset = await store.resetForRetry(view.id, ownerId, customerId, content, staleBefore(context), now());
  return reset ? publishRequest(context, ownerId, view.id, content) : { ok: false, error: NOTHING_TO_RETRY };
}
