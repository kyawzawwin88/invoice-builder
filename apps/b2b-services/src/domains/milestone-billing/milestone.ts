import { PROJECT, type RecordKind } from "@invoice-builder/nextjs-customer-records";

/** A milestone of one of a customer's projects, with the amount to bill for it. */
export const MILESTONE: RecordKind = {
  kind: "milestone",
  title: "Milestones",
  noun: "milestone",
  fields: [
    { name: "name", label: "Name", type: "text", required: true },
    { name: "project", label: "Project", type: "reference", required: true, refKind: PROJECT.kind },
    { name: "amount", label: "Billable amount", type: "amount", required: true },
    { name: "status", label: "Status", type: "select", required: true, options: ["Pending", "Approved"] },
  ],
};
