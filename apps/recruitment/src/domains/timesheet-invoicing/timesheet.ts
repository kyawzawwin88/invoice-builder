import type { RecordKind, RecordValues } from "@invoice-builder/nextjs-customer-records";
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

/**
 * The draft line of one timesheet: its hours at its placement's rate, read as an hourly rate in the
 * invoice currency. Without a rate above zero there is no line, never a made-up price.
 */
function timesheetLine({ periodStart, periodEnd, hours }: RecordValues, placement: RecordValues | undefined) {
  if (!placement) {
    return { problem: "its placement is missing" };
  }
  const { candidateName, role, rate } = placement;
  if (!(Number(rate) > 0)) {
    return { problem: NO_RATE };
  }
  return { description: `${candidateName}, ${role}: ${periodStart} to ${periodEnd}`, quantity: hours, unitPrice: rate };
}

const NO_RATE = "its placement needs a rate greater than 0 with at most 2 decimals";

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
  emptyText: "This customer has no approved timesheets left to bill.",
  staleText: "Some selected timesheets are billed, no longer approved or no longer exist. They will be left out when you save.",
  invalidText: "The draft was not saved. Clear the timesheets that are billed or not approved for this customer, then save again.",
  unavailableText: "No longer available",
  lines: {
    refField: "placement",
    refKind: PLACEMENT.kind,
    line: timesheetLine,
    rejectedText: {
      description: "the candidate name and role are too long for a line description",
      quantity: "its hours must be greater than 0 with at most 2 decimals",
      unitPrice: NO_RATE,
    },
    billingText: {
      billed: (number) =>
        `This timesheet is already billed on ${number ? `invoice ${number}` : "another invoice"}. Delete this line to issue.`,
      repeated: (line) => `This timesheet is already on line item ${line}. Delete one of the two lines to issue.`,
    },
    text: {
      buttonLabel: "Add lines from selected timesheets",
      nothingSelectedText: "Select at least one timesheet, then add lines.",
      addedText: "Lines added",
      presentText: "Already on the invoice",
      failedText: "Not converted",
      removedText: "Timesheet lines removed because the customer changed",
    },
  },
};
