import { openInvoiceContent } from "@invoice-builder/nextjs-statement/open-invoices";
import { linkOperations } from "./links";
import { payInvoiceOf } from "./pay";
import { sessionOperations } from "./sessions";
import type { PortalContext, PortalDeps, PortalOverview, PortalSession } from "./types";

export {
  LINK_TTL_MS,
  SESSION_TTL_MS,
  type LinkState,
  type LinkView,
  type LoadSubject,
  type PayOutcome,
  type PortalDeps,
  type PortalOverview,
  type PortalPayment,
  type PortalSession,
  type PortalSubject,
  type SendLinkResult,
} from "./types";

export function createPortalService(deps: PortalDeps) {
  const context: PortalContext = { ...deps, now: deps.now ?? (() => new Date()) };
  const { loadSubject, payment } = context;
  return {
    ...linkOperations(context),
    ...sessionOperations(context),

    /** The session's own customer's issued invoices and open-invoice statement; null when the customer is gone. */
    async overview({ ownerId, customerId }: PortalSession): Promise<PortalOverview | null> {
      const subject = await loadSubject(ownerId, customerId);
      if (!subject) {
        return null;
      }
      const invoices = subject.invoices.filter((row) => row.status !== "draft");
      return {
        customerName: subject.customerName,
        paymentAvailable: payment !== undefined,
        invoices,
        statement: openInvoiceContent(invoices, subject.currency),
      };
    },

    pay: (session: PortalSession, invoiceId: string, setupToken: string) =>
      payInvoiceOf(context, session, invoiceId, setupToken),
  };
}

export type PortalService = ReturnType<typeof createPortalService>;
