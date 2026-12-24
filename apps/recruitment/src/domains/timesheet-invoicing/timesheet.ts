import type { RecordKind } from "@invoice-builder/nextjs-customer-records";
import type { RecordSelection } from "@invoice-builder/nextjs-workspace";
import { PLACEMENT } from "./placement";

const APPROVED = "Approved";

/** The hours one placement worked in a period. It is approved by setting its status. */
export const TIMESHEET: RecordKind = {
  kind: "timesheet",
  title: "Timesheets",
  noun: "timesheet",
  fields: [
    // First: a record is titled by its first field.
    { name: "name", label: "Timesheet name", type: "text", required: true },
    { name: "placement", label: "Placement", type: "reference", required: true, refKind: PLACEMENT.kind },
    { name: "periodStart", label: "Period start", type: "date", required: true },
    { name: "periodEnd", label: "Period end", type: "date", required: true, notBefore: "periodStart" },
    { name: "hours", label: "Hours", type: "amount", required: true },
    // A new record takes the first option, so it is never approved by default.
    { name: "status", label: "Status", type: "select", required: true, options: ["Pending", APPROVED] },
  ],
};

/** An invoice can include its customer's approved timesheets. */
export const TIMESHEET_SELECTION: RecordSelection = {
  kind: TIMESHEET.kind,
  match: { field: "status", value: APPROVED },
  describe: ({ name, periodStart, periodEnd, hours }) => ({
    label: name,
    detail: `${periodStart} to ${periodEnd} · ${hours} hours`,
  }),
  title: "Approved timesheets",
  noCustomerText: "Choose a customer to see their approved timesheets.",
  emptyText: "This customer has no approved timesheets.",
  staleText: "Some selected timesheets are no longer approved or no longer exist. They will be left out when you save.",
  invalidText: "The draft was not saved. Clear the timesheets that are not approved for this customer, then save again.",
  unavailableText: "No longer approved",
};
