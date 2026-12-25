import { sourceIdsOf } from "./billed-source";
import type { ListSelectable } from "./record-selection";
import type { InvoiceDoc, InvoiceStore } from "./store";
import type { ErrorMessage } from "./error-text";
import type { LineItemProblems } from "./validation";
import type { Language } from "@invoice-builder/nextjs-app-shell/i18n";

/** An app's own words: one English text, or one for each language. */
type AppText = string | Readonly<Record<Language, string>>;

/** Why a line cannot be issued, in an app's words; each says what to do. */
export interface BillingText {
  /** `number` is of the invoice that billed the source; undefined when it has none. */
  billed: (number: string | undefined) => AppText;
  /** `line` is the number of the earlier line with the same source. */
  repeated: (line: number) => AppText;
}

/** An app that words this in English only is shown in English. */
const inEveryLanguage = (text: AppText): ErrorMessage => (typeof text === "string" ? { en: text, my: text } : text);

const billedMessage = (number: string | undefined, text?: BillingText): ErrorMessage => {
  if (text) {
    return inEveryLanguage(text.billed(number));
  }
  return number ? { key: "billedOnInvoice", values: { number } } : "billedElsewhere";
};

const repeatedMessage = (line: number, text?: BillingText): ErrorMessage =>
  text ? inEveryLanguage(text.repeated(line)) : { key: "repeatedSource", values: { line } };

/**
 * The errors of the draft's lines whose source is on an earlier line, or is billed on another of
 * the owner's invoices. They sit on the description, by line position.
 */
export async function billingErrors(store: InvoiceStore, doc: InvoiceDoc, text?: BillingText): Promise<LineItemProblems> {
  const lines = doc.lineItems ?? [];
  const billed = await store.findBilled(doc.ownerId, sourceIdsOf(lines), doc._id);
  const errors: LineItemProblems = {};
  const seen = new Map<string, number>();
  lines.forEach(({ sourceId }, index) => {
    if (!sourceId) {
      return;
    }
    const earlier = seen.get(sourceId);
    if (billed.has(sourceId)) {
      errors[index] = { description: billedMessage(billed.get(sourceId), text) };
    } else if (earlier !== undefined) {
      errors[index] = { description: repeatedMessage(earlier + 1, text) };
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
