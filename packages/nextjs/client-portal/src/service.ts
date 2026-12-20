import type { InvoiceRow } from "@invoice-builder/nextjs-invoice/status";
import { OPEN_STATUSES } from "@invoice-builder/nextjs-invoice/status";
import type { Notifier } from "@invoice-builder/nextjs-notification";
import type { InvoicePayment, PayResult } from "@invoice-builder/nextjs-payments";
import { openInvoiceContent, type StatementContent } from "@invoice-builder/nextjs-statement/open-invoices";
import type { LinkDoc, PortalStore } from "./store";
import { generateToken, hashToken } from "./token";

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

export type SendLinkResult = { ok: true; sentTo: string } | { ok: false; error: string } | { ok: false; notFound: true };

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
  currency: string;
  /** Issued invoices only, never drafts. */
  invoices: InvoiceRow[];
  statement: StatementContent;
}

export type PayOutcome = { ok: true } | { ok: false; error: string } | { ok: false; notFound: true };

export interface PortalDeps {
  store: PortalStore;
  loadSubject: LoadSubject;
  notifier: Notifier;
  /** The URL a customer opens to log in, for a link token. */
  linkUrl: (token: string) => string;
  payInvoice: (ownerId: string, request: InvoicePayment) => Promise<PayResult>;
  /** Marks the owner's invoice paid; false when it no longer exists. */
  markPaid: (ownerId: string, invoiceId: string) => Promise<boolean>;
  now?: () => Date;
}

const NO_EMAIL = "Add an email address for this customer before sending a portal link";
const SEND_FAILED = "The email could not be sent";

/** Whole minor units of an amount, using the currency's own number of decimals (2 for USD, 0 for JPY). */
export function toMinorUnits(amount: number, currency: string): number {
  const digits = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits as number;
  return Math.round(amount * 10 ** digits);
}

export function createPortalService({ store, loadSubject, notifier, linkUrl, payInvoice, markPaid, now = () => new Date() }: PortalDeps) {
  const stateOf = (link: LinkDoc): LinkState => {
    if (link.revokedAt) {
      return "revoked";
    }
    return link.expiresAt.getTime() <= now().getTime() ? "expired" : "active";
  };

  return {
    /** Creates a link for one of the owner's customers and emails it to the customer. */
    async sendLink(ownerId: string, customerId: string): Promise<SendLinkResult> {
      const subject = await loadSubject(ownerId, customerId);
      if (!subject) {
        return { ok: false, notFound: true };
      }
      if (!subject.recipient) {
        return { ok: false, error: NO_EMAIL };
      }
      const token = generateToken();
      const createdAt = now();
      const id = await store.insertLink({
        ownerId,
        customerId,
        tokenHash: hashToken(token),
        sentTo: subject.recipient,
        createdAt,
        expiresAt: new Date(createdAt.getTime() + LINK_TTL_MS),
      });
      try {
        await notifier.send({
          to: [subject.recipient],
          cc: [],
          subject: "Your invoices and statement",
          text: `Hello ${subject.customerName},\n\nOpen your client portal to view your invoices and statement and to pay what is open:\n\n${linkUrl(token)}\n\nThe link works for 7 days. Do not forward it: anyone with it can open your portal.\n`,
        });
      } catch {
        // A link nobody received must not stay usable.
        await store.revokeLink(ownerId, id.toHexString(), now());
        return { ok: false, error: SEND_FAILED };
      }
      return { ok: true, sentTo: subject.recipient };
    },

    /** The customer's recent links with their state; null when the owner has no such customer. */
    async listLinks(ownerId: string, customerId: string): Promise<LinkView[] | null> {
      if (!(await loadSubject(ownerId, customerId))) {
        return null;
      }
      return (await store.listLinks(ownerId, customerId)).map((link) => ({
        id: link._id.toHexString(),
        sentTo: link.sentTo,
        createdAt: link.createdAt,
        expiresAt: link.expiresAt,
        state: stateOf(link),
      }));
    },

    /** Revokes one of the owner's active links; the sessions it started stop working at once. */
    revokeLink: (ownerId: string, linkId: string): Promise<boolean> => store.revokeLink(ownerId, linkId, now()),

    /** Trades a link token for a portal session token; null for an unknown, expired or revoked link. */
    async startSession(linkToken: string): Promise<{ token: string; expiresAt: Date } | null> {
      const link = await store.findLinkByHash(hashToken(linkToken));
      if (!link || stateOf(link) !== "active") {
        return null;
      }
      const createdAt = now();
      const token = generateToken();
      const expiresAt = new Date(Math.min(createdAt.getTime() + SESSION_TTL_MS, link.expiresAt.getTime()));
      await store.insertSession({
        tokenHash: hashToken(token),
        linkId: link._id,
        ownerId: link.ownerId,
        customerId: link.customerId,
        createdAt,
        expiresAt,
      });
      return { token, expiresAt };
    },

    /** The session a token belongs to, while it and its link are still valid. */
    async resolve(sessionToken: string): Promise<PortalSession | null> {
      const session = await store.findSessionByHash(hashToken(sessionToken));
      if (!session || session.expiresAt.getTime() <= now().getTime()) {
        return null;
      }
      const link = await store.findLinkById(session.linkId);
      if (!link || stateOf(link) !== "active") {
        return null;
      }
      return { ownerId: session.ownerId, customerId: session.customerId };
    },

    endSession: (sessionToken: string): Promise<void> => store.deleteSession(hashToken(sessionToken)),

    /** The session's own customer's issued invoices and open-invoice statement; null when the customer is gone. */
    async overview({ ownerId, customerId }: PortalSession): Promise<PortalOverview | null> {
      const subject = await loadSubject(ownerId, customerId);
      if (!subject) {
        return null;
      }
      const invoices = subject.invoices.filter((row) => row.status !== "draft");
      return {
        customerName: subject.customerName,
        currency: subject.currency,
        invoices,
        statement: openInvoiceContent(invoices),
      };
    },

    /** Pays one open invoice of the session's own customer with a provider token. */
    async pay({ ownerId, customerId }: PortalSession, invoiceId: string, setupToken: string): Promise<PayOutcome> {
      const subject = await loadSubject(ownerId, customerId);
      const invoice = subject?.invoices.find((row) => row.id === invoiceId);
      if (!subject || !invoice) {
        return { ok: false, notFound: true };
      }
      if (!OPEN_STATUSES.includes(invoice.status)) {
        return { ok: false, error: "This invoice is not open for payment" };
      }
      if (invoice.amount <= 0) {
        return { ok: false, error: "This invoice has no amount to pay yet" };
      }
      const result = await payInvoice(ownerId, {
        customerId,
        invoiceId,
        amountMinor: toMinorUnits(invoice.amount, subject.currency),
        currency: subject.currency,
        setupToken,
      });
      if (result.status === "notFound") {
        return { ok: false, notFound: true };
      }
      if (result.status === "rejected") {
        return { ok: false, error: result.error };
      }
      if (result.status === "pending") {
        return { ok: false, error: "Your payment is still being processed. Try again in a moment" };
      }
      if (result.status === "failed") {
        return { ok: false, error: "The payment was declined. Try another payment method" };
      }
      await markPaid(ownerId, invoiceId);
      return { ok: true };
    },
  };
}

export type PortalService = ReturnType<typeof createPortalService>;
