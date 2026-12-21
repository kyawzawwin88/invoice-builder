import { Binary, ObjectId, type Db } from "mongodb";
import type { StatementLine } from "./open-invoices";

export type StatementStatus = "requested" | "generated" | "sending" | "sent" | "failed";
export type FailureStage = "generation" | "sending";

export interface StatementDoc {
  _id: ObjectId;
  ownerId: string;
  customerId: string;
  status: StatementStatus;
  failureStage?: FailureStage;
  failureMessage?: string;
  customerName: string;
  currency: string;
  balance: number;
  invoices: StatementLine[];
  pdf?: Binary;
  sentTo?: string;
  requestedAt: Date;
  updatedAt: Date;
  generatedAt?: Date;
  sentAt?: Date;
}

export type NewStatement = Pick<
  StatementDoc,
  "ownerId" | "customerId" | "customerName" | "currency" | "balance" | "invoices"
>;

/** What a request is built from again on retry. */
export type Snapshot = Pick<StatementDoc, "customerName" | "currency" | "balance" | "invoices">;

function toId(id: string): ObjectId | null {
  return ObjectId.isValid(id) && id.length === 24 ? new ObjectId(id) : null;
}

/**
 * Every query carries `ownerId` and `customerId`, so a statement is only reachable through the
 * customer it was made for. State changes are conditional updates on the expected status, which
 * makes duplicate or out-of-order deliveries harmless.
 */
export function createStatementStore(db: Db) {
  const statements = db.collection<StatementDoc>("statements");

  async function transition(
    id: string,
    scope: { ownerId: string; customerId?: string },
    from: Record<string, unknown>,
    set: Partial<StatementDoc>,
    unset: readonly string[] = [],
  ): Promise<StatementDoc | null> {
    const _id = toId(id);
    if (!_id) {
      return null;
    }
    return statements.findOneAndUpdate(
      { _id, ...scope, ...from },
      { $set: set, ...(unset.length > 0 && { $unset: Object.fromEntries(unset.map((key) => [key, ""])) }) },
      { returnDocument: "after" },
    );
  }

  return {
    async insert(doc: NewStatement, now: Date): Promise<string> {
      const result = await statements.insertOne({
        ...doc,
        _id: new ObjectId(),
        status: "requested",
        requestedAt: now,
        updatedAt: now,
      });
      return result.insertedId.toHexString();
    },

    async latest(ownerId: string, customerId: string): Promise<StatementDoc | null> {
      return statements.findOne({ ownerId, customerId }, { sort: { requestedAt: -1, _id: -1 } });
    },

    /** The customer's most recently emailed statement, which a newer unsent one may follow. */
    async lastSent(ownerId: string, customerId: string): Promise<Pick<StatementDoc, "sentAt" | "sentTo"> | null> {
      return statements.findOne(
        { ownerId, customerId, sentAt: { $exists: true } },
        { sort: { sentAt: -1 }, projection: { _id: 0, sentAt: 1, sentTo: 1 } },
      );
    },

    async findForCustomer(id: string, ownerId: string, customerId: string): Promise<StatementDoc | null> {
      const _id = toId(id);
      return _id ? statements.findOne({ _id, ownerId, customerId }) : null;
    },

    /** The worker's answer, applied once: only a `requested` statement of the same owner moves. */
    completeGeneration(id: string, ownerId: string, pdf: Buffer, now: Date) {
      return transition(
        id,
        { ownerId },
        { status: "requested" },
        { status: "generated", pdf: new Binary(pdf), generatedAt: now, updatedAt: now },
        ["failureStage", "failureMessage"],
      );
    },

    failGeneration(id: string, ownerId: string, message: string, now: Date) {
      return transition(
        id,
        { ownerId },
        { status: "requested" },
        { status: "failed", failureStage: "generation", failureMessage: message, updatedAt: now },
      );
    },

    /** Retry of failed generation: the same statement goes back to `requested` with fresh content. */
    resetForRetry(id: string, ownerId: string, customerId: string, snapshot: Snapshot, staleBefore: Date, now: Date) {
      return transition(
        id,
        { ownerId, customerId },
        {
          $or: [
            { status: "failed", failureStage: "generation" },
            { status: "requested", updatedAt: { $lte: staleBefore } },
          ],
        },
        { ...snapshot, status: "requested", requestedAt: now, updatedAt: now },
        ["failureStage", "failureMessage", "pdf", "generatedAt"],
      );
    },

    /** Claims a statement for sending; fails when someone else is already sending it. */
    beginSending(id: string, ownerId: string, customerId: string, staleBefore: Date, now: Date) {
      return transition(
        id,
        { ownerId, customerId },
        {
          $or: [
            { status: "generated" },
            { status: "sent" },
            { status: "failed", failureStage: "sending" },
            { status: "sending", updatedAt: { $lte: staleBefore } },
          ],
        },
        { status: "sending", updatedAt: now },
        ["failureStage", "failureMessage"],
      );
    },

    markSent(id: string, ownerId: string, sentTo: string, now: Date) {
      return transition(
        id,
        { ownerId },
        { status: "sending" },
        { status: "sent", sentTo, sentAt: now, updatedAt: now },
      );
    },

    failSending(id: string, ownerId: string, message: string, now: Date) {
      return transition(
        id,
        { ownerId },
        { status: "sending" },
        { status: "failed", failureStage: "sending", failureMessage: message, updatedAt: now },
      );
    },
  };
}

export type StatementStore = ReturnType<typeof createStatementStore>;
