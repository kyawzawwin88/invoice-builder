import type { LineItem } from "./line-items";

/** One record the invoice can include, as the browser shows it. */
export interface SelectionOption {
  id: string;
  label: string;
  detail: string;
  /** The draft line the record converts into, built on the server. */
  line?: LineItem;
  /** Why the record has no line, when it cannot be converted. */
  problem?: string;
}

/** The words of converting selected records into lines; each app supplies its own. */
export interface ConvertText {
  buttonLabel: string;
  /** The button was used with nothing selected. */
  nothingSelectedText: string;
  /** Each of these is followed by a count or, for failures, by the records and reasons. */
  addedText: string;
  presentText: string;
  failedText: string;
  removedText: string;
}

/**
 * The owner's selectable records of each of the given customers, keyed by customer id. Wired by the
 * page layer because domains must not import each other.
 */
export type ListSelectable = (ownerId: string, customerIds: readonly string[]) => Promise<Map<string, SelectionOption[]>>;

/** The words of the selection card; each app supplies its own. */
export interface SelectionText {
  title: string;
  noCustomerText: string;
  emptyText: string;
  /** Some stored ids can no longer be selected. */
  staleText: string;
  /** A save was refused because of the selection. */
  invalidText: string;
  /** Marks the option the save was refused for. */
  unavailableText: string;
  /** Present when the records can be converted into draft lines. */
  convert?: ConvertText;
}

/** The form field that carries the chosen ids as one JSON list. */
export const RECORD_IDS_FIELD = "selectedRecordIds";

/** The submitted ids. Anything that is not a list of text is kept as one id, so the check rejects it. */
export function readRecordIds(formData: FormData): string[] {
  const raw = formData.get(RECORD_IDS_FIELD);
  if (raw === null) {
    return [];
  }
  try {
    const ids: unknown = JSON.parse(String(raw));
    if (Array.isArray(ids) && ids.every((id) => typeof id === "string")) {
      return ids;
    }
  } catch {
    // Not JSON: rejected below.
  }
  return [String(raw)];
}

/** The ids without duplicates, and those that are not selectable for this owner and customer. */
export async function checkRecordIds(
  list: ListSelectable | undefined,
  ownerId: string,
  customerId: string,
  ids: readonly string[],
) {
  const unique = [...new Set(ids)];
  if (unique.length === 0) {
    return { unique, invalid: unique };
  }
  const options = list ? (await list(ownerId, [customerId])).get(customerId) : undefined;
  const allowed = new Set(options?.map((option) => option.id));
  return { unique, invalid: unique.filter((id) => !allowed.has(id)) };
}
