/** One invoice line as raw form text, exactly as typed. */
export interface LineItem {
  description: string;
  quantity: string;
  unitPrice: string;
  /** The record a converted line came from; only a duplicate hint, never used to look anything up. */
  sourceId?: string;
}

/** The fields a user types; errors belong to these. */
export type LineItemField = "description" | "quantity" | "unitPrice";

/** A validated invoice line as stored: trimmed description and numeric quantity and unit price. */
export interface StoredLineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  sourceId?: string;
}

const MAX_SOURCE_ID_LENGTH = 100;

/** The marker as a property to spread; anything but a short piece of text leaves the line a typed one. */
function sourceOf({ sourceId }: { sourceId?: unknown }): { sourceId?: string } {
  return typeof sourceId === "string" && sourceId !== "" && sourceId.length <= MAX_SOURCE_ID_LENGTH ? { sourceId } : {};
}

/** True when nothing is typed in the row; saving drops it. */
export function isBlankLine({ description, quantity, unitPrice }: LineItem): boolean {
  return !description.trim() && !quantity.trim() && !unitPrice.trim();
}

/** Stored lines without their source marker, for what is shown or issued. */
export function withoutSources(items: readonly StoredLineItem[]): StoredLineItem[] {
  return items.map(({ description, quantity, unitPrice }) => ({ description, quantity, unitPrice }));
}

/** Name of the single hidden form field that carries the rows as JSON. */
export const LINE_ITEMS_FIELD = "lineItems";

export const EMPTY_LINE_ITEM: LineItem = { description: "", quantity: "", unitPrice: "" };

export function addLineItem(items: readonly LineItem[]): LineItem[] {
  return [...items, { ...EMPTY_LINE_ITEM }];
}

/** The rows to show: a form always offers at least one, and saving drops a blank one. */
export function withBlankRow(items: readonly LineItem[]): LineItem[] {
  return items.length > 0 ? [...items] : addLineItem(items);
}

export function updateLineItem(
  items: readonly LineItem[],
  index: number,
  change: Partial<LineItem>,
): LineItem[] {
  return items.map((item, i) => (i === index ? { ...item, ...change } : item));
}

export function removeLineItem(items: readonly LineItem[], index: number): LineItem[] {
  return items.filter((_, i) => i !== index);
}

function isText(value: unknown): value is string {
  return typeof value === "string";
}

function isLineItem(value: unknown): value is LineItem {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const row = value as Record<string, unknown>;
  return isText(row.description) && isText(row.quantity) && isText(row.unitPrice);
}

/** Reads the submitted rows; missing or malformed input yields no rows. */
export function readLineItems(formData: FormData): LineItem[] {
  const raw = formData.get(LINE_ITEMS_FIELD);
  if (typeof raw !== "string") {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.every(isLineItem)
      ? parsed.map((row) => ({
          description: row.description,
          quantity: row.quantity,
          unitPrice: row.unitPrice,
          ...sourceOf(row),
        }))
      : [];
  } catch {
    return [];
  }
}

/** The rows to open a stored draft with, as form text; drafts saved before line items existed have none. */
export function lineItemsOf(doc: { lineItems?: StoredLineItem[] }): LineItem[] {
  return (doc.lineItems ?? []).map((line) => ({
    description: line.description,
    quantity: String(line.quantity),
    unitPrice: String(line.unitPrice),
    ...sourceOf(line),
  }));
}
