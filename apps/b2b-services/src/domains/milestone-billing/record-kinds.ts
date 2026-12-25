import { CONTRACT_AND_PROJECT_KINDS, type RecordKind } from "@invoice-builder/nextjs-customer-records";
import { MILESTONE } from "./milestone";

/** The kinds of record this app keeps on a customer. */
export const RECORD_KINDS: readonly RecordKind[] = [...CONTRACT_AND_PROJECT_KINDS, MILESTONE];
