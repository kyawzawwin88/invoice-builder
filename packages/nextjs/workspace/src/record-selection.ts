import { createRecordsRuntime, type OwnsCustomer, type RecordValues } from "@invoice-builder/nextjs-customer-records";
import {
  validateLineItems,
  type BillingText,
  type ConvertText,
  type LineItem,
  type LineItemField,
  type ListSelectable,
  type RecordSelectionProps,
  type SelectionOption,
  type SelectionText,
} from "@invoice-builder/nextjs-invoice";

/** Which of an app's customer records its invoices can include, and how the editor words it. */
export interface RecordSelection extends Omit<SelectionText, "convert"> {
  /** The record kind to choose from. */
  kind: string;
  /** A record is selectable only while this field holds this value. */
  match: { field: string; value: string };
  describe: (values: RecordValues) => Pick<SelectionOption, "label" | "detail">;
  /** How a selected record becomes a draft line; omitted by an app that converts none. */
  lines?: LineConversion;
}

export interface LineConversion {
  /** The record field that references another record of the same customer, and that record's kind. */
  refField: string;
  refKind: string;
  /** `referenced` is undefined when the owner's customer has no such record. */
  line: (values: RecordValues, referenced: RecordValues | undefined) => Omit<LineItem, "sourceId"> | { problem: string };
  /** The message for a line the row rules reject, by the rejected field. */
  rejectedText: Readonly<Record<LineItemField, string>>;
  text: ConvertText;
  /** Why a converted line cannot be issued; the shared words when omitted. */
  billingText?: BillingText;
}

/** The line of one record, held to the same rules as a typed row. */
function lineOf({ line, rejectedText }: LineConversion, values: RecordValues, referenced: RecordValues | undefined) {
  const built = line(values, referenced);
  if ("problem" in built) {
    return built;
  }
  const checked = validateLineItems([built]);
  if (checked.ok) {
    return { line: built };
  }
  const rejected = Object.keys(checked.errors[0]) as LineItemField[];
  return { problem: rejected.map((field) => rejectedText[field]).join(", ") };
}

/** The port the invoice domain checks and lists selectable records through, by owner-scoped queries. */
export function selectableRecords(appId: string, selection: RecordSelection, owns: OwnsCustomer): ListSelectable {
  // Matching reads no kind definitions, so none are passed.
  const { getRecordService } = createRecordsRuntime(appId, [], owns);
  const { kind, match, describe, lines } = selection;
  return async (ownerId, customerIds) => {
    const service = await getRecordService();
    const [records, referenced] = await Promise.all([
      service.listMatching(ownerId, customerIds, kind, match.field, match.value),
      lines ? service.listAcross(ownerId, customerIds, lines.refKind) : [],
    ]);
    // Keyed with the customer, so another customer's record counts as missing.
    const found = new Map(referenced.map((other) => [`${other.customerId}:${other.id}`, other.values]));
    const byCustomer = new Map<string, SelectionOption[]>();
    for (const { id, customerId, values } of records) {
      const converted = lines && lineOf(lines, values, found.get(`${customerId}:${values[lines.refField]}`));
      const option = { id, ...describe(values), ...converted };
      const options = byCustomer.get(customerId);
      if (options) {
        options.push(option);
      } else {
        byCustomer.set(customerId, [option]);
      }
    }
    return byCustomer;
  };
}

/** What the editor gets: the words and the options, never the records themselves. */
export async function selectionProps(
  selection: RecordSelection | undefined,
  list: ListSelectable | undefined,
  ownerId: string,
  customers: readonly { id: string }[],
  initial: string[],
): Promise<RecordSelectionProps | undefined> {
  if (!selection || !list) {
    return undefined;
  }
  const { title, noCustomerText, emptyText, staleText, invalidText, unavailableText } = selection;
  const options = Object.fromEntries(await list(ownerId, customers.map(({ id }) => id)));
  const convert = selection.lines && { convert: selection.lines.text };
  return { title, noCustomerText, emptyText, staleText, invalidText, unavailableText, ...convert, options, initial };
}
