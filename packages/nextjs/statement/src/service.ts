import { STATEMENT_EVENTS, type CallbackEvent } from "./contracts";
import { presentStatement } from "./present";
import { generateStatement, retryStatement } from "./request";
import { pdfBytes, sendStatement } from "./send";
import type { StatementContext, StatementDeps, StatementPanelData } from "./types";

export {
  STALE_AFTER_MS,
  type LoadSubject,
  type StatementDeps,
  type StatementPanelData,
  type StatementResult,
  type StatementSubject,
  type StatementView,
} from "./types";

function reads({ store, loadSubject, now }: StatementContext) {
  return {
    /** The latest statement of the customer and where it would be sent. */
    async panel(ownerId: string, customerId: string): Promise<StatementPanelData> {
      const [subject, latest, sent] = await Promise.all([
        loadSubject(ownerId, customerId),
        store.latest(ownerId, customerId),
        store.lastSent(ownerId, customerId),
      ]);
      return {
        statement: subject && latest ? presentStatement(latest, now()) : null,
        recipient: subject?.recipient ?? null,
        lastSent: subject && sent?.sentAt && sent.sentTo ? { at: sent.sentAt, to: sent.sentTo } : null,
      };
    },

    /** The stored PDF of the customer's latest statement, or null. */
    async pdf(ownerId: string, customerId: string): Promise<Buffer | null> {
      const [subject, latest] = await Promise.all([loadSubject(ownerId, customerId), store.latest(ownerId, customerId)]);
      return subject && latest?.pdf ? pdfBytes(latest.pdf) : null;
    },
  };
}

export function createStatementService(deps: StatementDeps) {
  const context: StatementContext = { ...deps, now: deps.now ?? (() => new Date()) };
  const { store, now } = context;
  return {
    ...reads(context),
    generate: (ownerId: string, customerId: string) => generateStatement(context, ownerId, customerId),
    retry: (ownerId: string, customerId: string) => retryStatement(context, ownerId, customerId),
    send: (ownerId: string, customerId: string) => sendStatement(context, ownerId, customerId),

    /** Applies the worker's verified answer. Duplicates and late answers change nothing. */
    async applyCallback(event: CallbackEvent): Promise<"applied" | "ignored"> {
      const applied =
        event.event === STATEMENT_EVENTS.generated
          ? await store.completeGeneration(event.statementId, event.ownerId, Buffer.from(event.pdfBase64, "base64"), now())
          : await store.failGeneration(event.statementId, event.ownerId, event.reason, now());
      return applied ? "applied" : "ignored";
    },
  };
}

export type StatementService = ReturnType<typeof createStatementService>;
