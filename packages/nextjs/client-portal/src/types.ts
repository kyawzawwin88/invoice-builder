import type { InvoiceRow } from "@invoice-builder/nextjs-invoice/status";
import type { Notifier } from "@invoice-builder/nextjs-notification";
import type { InvoicePayment, PayResult } from "@invoice-builder/nextjs-payments";
import type { StatementContent } from "@invoice-builder/nextjs-statement/open-invoices";
import type { PortalErrorKey } from "./messages/errors";
import type { LinkDoc, PortalStore } from "./store";

/** A link works for 7 days after it is sent. */
export const LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** A portal visit lasts at most a day, and never longer than the link that started it. */
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

/** What the portal learns about a customer; the composition layer supplies it from the owner's data only. */
export interface PortalSubject {
  customerName: string;
  currency: string;
  invoices: readonly InvoiceRow[];
  recipient: string | null;
}

/** Null when the owner has no such customer: another workspace's id looks like a missing one. */
export type LoadSubject = (ownerId: string, customerId: string) => Promise<PortalSubject | null>;

/** Who a portal session belongs to. It comes from the server-side session, never from a request. */
export interface PortalSession {
  ownerId: string;
  customerId: string;
}

export type SendLinkResult = { ok: true; sentTo: string } | { ok: false; error: PortalErrorKey } | { ok: false; notFound: true };

export type LinkState = "active" | "expired" | "revoked";

export interface LinkView {
  id: string;
  sentTo: string;
  createdAt: Date;
  expiresAt: Date;
  state: LinkState;
}

export interface PortalOverview {
  customerName: string;
  /** False while no payment port is supplied; no payment form is offered then. */
  paymentAvailable: boolean;
  /** Issued invoices only, never drafts. */
  invoices: InvoiceRow[];
  statement: StatementContent;
}

export type PayOutcome = { ok: true } | { ok: false; error: PortalErrorKey } | { ok: false; notFound: true };

/** Taking money: both halves or neither. */
export interface PortalPayment {
  payInvoice: (ownerId: string, request: InvoicePayment) => Promise<PayResult>;
  /** Marks the owner's invoice paid; false when it no longer exists. */
  markPaid: (ownerId: string, invoiceId: string) => Promise<boolean>;
}

export interface PortalDeps {
  store: PortalStore;
  loadSubject: LoadSubject;
  notifier: Notifier;
  /** The URL a customer opens to log in, for a link token. */
  linkUrl: (token: string) => string;
  /** Without it the portal shows balances and takes no payments. */
  payment?: PortalPayment;
  now?: () => Date;
}

/** The dependencies with the clock filled in, as the parts of the service share them. */
export type PortalContext = PortalDeps & { now: () => Date };

export function linkStateOf(link: LinkDoc, now: Date): LinkState {
  if (link.revokedAt) {
    return "revoked";
  }
  return link.expiresAt.getTime() <= now.getTime() ? "expired" : "active";
}
