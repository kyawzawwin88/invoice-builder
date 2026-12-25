import { translateStored, type Catalog, type Language } from "@invoice-builder/nextjs-app-shell/i18n";
import { getLanguage } from "@invoice-builder/nextjs-app-shell/i18n/server";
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
  /** Every English sentence above, and of `describe` and `line`, with its translation. */
  messages?: Catalog<Readonly<Record<string, string>>>;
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

type Words = (stored: string) => string;

/** A sentence of the selection, or the sentences `lineOf` joined, in the page's language. */
function wordsIn(messages: RecordSelection["messages"], language: Language): Words {
  if (!messages) {
    return (stored) => stored;
  }
  const one: Words = (stored) => translateStored(messages, language, stored);
  return (stored) => {
    const whole = one(stored);
    return whole === stored && language !== "en" ? stored.split(", ").map(one).join("၊ ") : whole;
  };
}

function worded<T extends object>(texts: T, words: Words): T {
  return Object.fromEntries(Object.entries(texts as Readonly<Record<string, string>>).map(([key, text]) => [key, words(text)])) as T;
}

function wordedOption(option: SelectionOption, words: Words): SelectionOption {
  return {
    ...option,
    ...(option.detail !== undefined && { detail: words(option.detail) }),
    ...("problem" in option && option.problem !== undefined && { problem: words(option.problem) }),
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
  const words = wordsIn(selection.messages, selection.messages ? await getLanguage() : "en");
  const listed = await list(ownerId, customers.map(({ id }) => id));
  const options = Object.fromEntries([...listed].map(([id, found]) => [id, found.map((option) => wordedOption(option, words))]));
  const convert = selection.lines && { convert: worded(selection.lines.text, words) };
  const texts = worded({ title, noCustomerText, emptyText, staleText, invalidText, unavailableText }, words);
  return { ...texts, ...convert, options, initial };
}
