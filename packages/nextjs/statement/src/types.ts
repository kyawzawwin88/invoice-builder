import type { InvoiceRow, Money } from "@invoice-builder/nextjs-invoice/status";
import type { Notifier } from "@invoice-builder/nextjs-notification";
import type { StatementLine } from "./open-invoices";
import type { FailureStage, StatementStatus, StatementStore } from "./store";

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
  balances: Money[];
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

/** The dependencies with the clock filled in, as the parts of the service share them. */
export type StatementContext = StatementDeps & { now: () => Date };

/** A request or send that has not finished in this long is shown as failed and may be retried. */
export const STALE_AFTER_MS = 5 * 60 * 1000;

export const staleBefore = ({ now }: StatementContext) => new Date(now().getTime() - STALE_AFTER_MS);

export const NOT_FOUND = "Customer not found";
export const NO_RECIPIENT = "This customer has no email address to send the statement to";
const MISSING_ENV = /^Missing required environment variable [A-Z][A-Z0-9_]*$/;

/** Only a missing-variable message (which names the variable and nothing else) may reach the user. */
export function safeMessage(error: unknown, fallback: string): string {
  return error instanceof Error && MISSING_ENV.test(error.message) ? error.message : fallback;
}
