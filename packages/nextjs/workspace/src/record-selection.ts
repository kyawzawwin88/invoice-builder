import { createRecordsRuntime, type OwnsCustomer, type RecordValues } from "@invoice-builder/nextjs-customer-records";
import type { ListSelectable, RecordSelectionProps, SelectionOption, SelectionText } from "@invoice-builder/nextjs-invoice";

/** Which of an app's customer records its invoices can include, and how the editor words it. */
export interface RecordSelection extends SelectionText {
  /** The record kind to choose from. */
  kind: string;
  /** A record is selectable only while this field holds this value. */
  match: { field: string; value: string };
  describe: (values: RecordValues) => Omit<SelectionOption, "id">;
}

/** The port the invoice domain checks and lists selectable records through: one owner-scoped query. */
export function selectableRecords(appId: string, selection: RecordSelection, owns: OwnsCustomer): ListSelectable {
  // Matching reads no kind definitions, so none are passed.
  const { getRecordService } = createRecordsRuntime(appId, [], owns);
  const { kind, match, describe } = selection;
  return async (ownerId, customerIds) => {
    const records = await (await getRecordService()).listMatching(ownerId, customerIds, kind, match.field, match.value);
    const byCustomer = new Map<string, SelectionOption[]>();
    for (const { id, customerId, values } of records) {
      byCustomer.set(customerId, [...(byCustomer.get(customerId) ?? []), { id, ...describe(values) }]);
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
  return { title, noCustomerText, emptyText, staleText, invalidText, unavailableText, options, initial };
}
