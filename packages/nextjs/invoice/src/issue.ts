import { numbering, withCheckedDraft, type Refusal } from "./assign-number";
import type { OwnsCustomer } from "./issuance";
import type { Assignment } from "./number-store";
import { snapshotOf } from "./snapshot";
import type { InvoiceDoc, InvoiceStore, IssuedSnapshot } from "./store";

/** The customer's current name, or null when the owner has no such customer; the route layer supplies it. */
export type CustomerName = (ownerId: string, customerId: string) => Promise<string | null>;

export type IssueResult = ({ ok: true; snapshot: IssuedSnapshot } & Assignment) | Refusal;

export interface IssuePorts {
  store: InvoiceStore;
  ownsCustomer: OwnsCustomer;
  customerName: CustomerName;
  now: () => Date;
}

/** The stored values of an invoice that was already issued, whatever its status is by now. */
function issuedOf({ snapshot, number, issuedAt, dueDate }: InvoiceDoc): IssueResult | undefined {
  return snapshot ? { ok: true, number: number!, issuedAt: issuedAt!, dueDate: dueDate!, snapshot } : undefined;
}

const NO_CUSTOMER: Refusal = {
  ok: false,
  reason: "incomplete",
  errors: { customerId: "Choose one of your customers" },
  lineItemErrors: {},
};

/**
 * Issues the owner's ready draft: status, number, dates and snapshot in one write, so no partly
 * issued invoice exists. Repeating it, also concurrently, returns what was first issued.
 */
export function issueInvoice(ports: IssuePorts, ownerId: string, id: string): Promise<IssueResult> {
  const { store, customerName, now } = ports;
  const assignmentFor = numbering(store, now, ownerId);
  return withCheckedDraft<IssueResult>(
    ports,
    ownerId,
    id,
    async (doc, claimWrite) => {
      // Read before a number is taken: the customer may have gone since the check.
      const name = (await customerName(ownerId, doc.customerId))?.trim();
      if (!name) {
        return NO_CUSTOMER;
      }
      claimWrite();
      const assignment = await assignmentFor(doc);
      const snapshot = snapshotOf(doc, name);
      const written = await store.writeIssue(doc, assignment, snapshot, now());
      return written ? { ok: true, ...assignment, snapshot } : undefined;
    },
    issuedOf,
  );
}
