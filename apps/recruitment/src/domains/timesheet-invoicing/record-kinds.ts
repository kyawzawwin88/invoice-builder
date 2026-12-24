import type { RecordKind } from "@invoice-builder/nextjs-customer-records";
import { PLACEMENT } from "./placement";
import { TIMESHEET } from "./timesheet";

/** The kinds of record this app keeps on a customer. */
export const RECORD_KINDS: readonly RecordKind[] = [PLACEMENT, TIMESHEET];
