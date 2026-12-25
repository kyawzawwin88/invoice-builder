import { sourceIdsOf } from "./billed-source";
import type { ListSelectable } from "./record-selection";
import type { InvoiceDoc, InvoiceStore } from "./store";
import type { LineItemErrors } from "./validation";

/** Why a line cannot be issued, in an app's words; each says what to do. */
export interface BillingText {
  /** `number` is of the invoice that billed the source; undefined when it has none. */
  billed: (number: string | undefined) => string;
  /** `line` is the number of the earlier line with the same source. */
  repeated: (line: number) => string;
}

export const BILLING_TEXT: BillingText = {
  billed: (number) => `Already billed on ${number ? `invoice ${number}` : "another invoice"}. Delete this line to issue.`,
  repeated: (line) => `Same source as line item ${line}. Delete one of the two lines to issue.`,
};

/**
 * The errors of the draft's lines whose source is on an earlier line, or is billed on another of
 * the owner's invoices. They sit on the description, by line position.
 */
export async function billingErrors(store: InvoiceStore, doc: InvoiceDoc, text: BillingText): Promise<LineItemErrors> {
  const lines = doc.lineItems ?? [];
  const billed = await store.findBilled(doc.ownerId, sourceIdsOf(lines), doc._id);
  const errors: LineItemErrors = {};
  const seen = new Map<string, number>();
  lines.forEach(({ sourceId }, index) => {
    if (!sourceId) {
      return;
    }
    const earlier = seen.get(sourceId);
    if (billed.has(sourceId)) {
      errors[index] = { description: text.billed(billed.get(sourceId)) };
    } else if (earlier !== undefined) {
      errors[index] = { description: text.repeated(earlier + 1) };
    }
    seen.set(sourceId, earlier ?? index);
  });
  return errors;
}

/** The selectable records without those the owner has already billed. */
export function unbilledOnly(store: Pick<InvoiceStore, "findBilled">, list: ListSelectable): ListSelectable {
  return async (ownerId, customerIds) => {
    const options = await list(ownerId, customerIds);
    const ids = [...options.values()].flat().map(({ id }) => id);
    const billed = await store.findBilled(ownerId, ids);
    return new Map(
      [...options].map(([customerId, records]) => [customerId, records.filter(({ id }) => !billed.has(id))]),
    );
  };
}
