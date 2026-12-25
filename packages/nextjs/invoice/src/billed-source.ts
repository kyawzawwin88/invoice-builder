import type { IndexDescription } from "mongodb";
import type { StoredLineItem } from "./line-items";

/** One issued invoice per owner and source. Invoices without a claim are outside the index. */
export const BILLED_SOURCE_INDEX: IndexDescription = {
  key: { ownerId: 1, billedSourceIds: 1 },
  unique: true,
  partialFilterExpression: { billedSourceIds: { $type: "string" } },
};

/** The distinct sources the lines were made from; typed lines have none. */
export function sourceIdsOf(lines: readonly StoredLineItem[] = []): string[] {
  return [...new Set(lines.flatMap(({ sourceId }) => (sourceId ? [sourceId] : [])))];
}
