import type { RecordKind } from "@invoice-builder/nextjs-customer-records";

/** A recruitment agency's placement of a candidate with a customer. */
export const PLACEMENT: RecordKind = {
  kind: "placement",
  title: "Placements",
  noun: "placement",
  fields: [
    { name: "candidateName", label: "Candidate name", type: "text", required: true },
    { name: "role", label: "Role", type: "text", required: true },
    { name: "startDate", label: "Start date", type: "date", required: true },
    { name: "endDate", label: "End date", type: "date", required: false, notBefore: "startDate" },
    { name: "rate", label: "Rate", type: "amount", required: true },
  ],
};

/** The kinds of record this app keeps on a customer. */
export const RECORD_KINDS: readonly RecordKind[] = [PLACEMENT];
