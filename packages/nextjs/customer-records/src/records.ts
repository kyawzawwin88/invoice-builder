import type { Term } from "@invoice-builder/nextjs-app-shell/i18n";
import { createRecordActions } from "./actions";
import type { RecordKind } from "./definition";
import { createRecordsRuntime } from "./runtime";
import type { OwnsCustomer } from "./service";

/** The records of one app: the kinds it tracks, its service on the app's database, and the action bodies. */
export function createCustomerRecords(
  appId: string,
  kinds: readonly RecordKind[],
  owns: OwnsCustomer,
  term: Term = "customer",
) {
  const { getRecordService } = createRecordsRuntime(appId, kinds, owns);
  return { kinds, getRecordService, actions: createRecordActions(kinds, getRecordService, term) };
}
