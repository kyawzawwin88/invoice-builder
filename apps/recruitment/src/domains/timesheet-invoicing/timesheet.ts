import { translator, type Language, type Translate } from "@invoice-builder/nextjs-app-shell/i18n";
import type { RecordKind, RecordValues } from "@invoice-builder/nextjs-customer-records";
import type { RecordSelection } from "@invoice-builder/nextjs-workspace";
import { TIMESHEET_MESSAGES } from "./messages";
import { PLACEMENT } from "./placement";

const APPROVED = "Approved";
const WORDS = TIMESHEET_MESSAGES.en;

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
  my: {
    title: "အချိန်စာရင်းများ",
    noun: "အချိန်စာရင်း",
    fields: {
      name: "အချိန်စာရင်းအမည်",
      placement: "ခန့်အပ်မှု",
      periodStart: "ကာလ စတင်ရက်",
      periodEnd: "ကာလ ပြီးဆုံးရက်",
      hours: "နာရီ",
      status: "အခြေအနေ",
    },
    options: { Pending: "စောင့်ဆိုင်းနေသည်", [APPROVED]: "အတည်ပြုပြီး" },
  },
};

/**
 * The draft line of one timesheet: its hours at its placement's rate, read as an hourly rate in the
 * invoice currency. Without a rate above zero there is no line, never a made-up price.
 */
function timesheetLine({ periodStart, periodEnd, hours }: RecordValues, placement: RecordValues | undefined) {
  if (!placement) {
    return { problem: WORDS.noPlacement };
  }
  const { candidateName, role, rate } = placement;
  if (!(Number(rate) > 0)) {
    return { problem: WORDS.noRate };
  }
  // Stored on the invoice and printed on its PDF, so it is written in English.
  const t = translator(TIMESHEET_MESSAGES, { language: "en" });
  const description = t("lineDescription", { candidate: candidateName, role, start: periodStart, end: periodEnd });
  return { description, quantity: hours, unitPrice: rate };
}

/** One message in every language, for the invoice domain to word at render. */
function inEveryLanguage(say: (t: Translate<typeof WORDS>) => string) {
  const word = (language: Language) => say(translator(TIMESHEET_MESSAGES, { language }));
  return { en: word("en"), my: word("my") };
}

/** An invoice can include its customer's approved timesheets. */
export const TIMESHEET_SELECTION: RecordSelection = {
  kind: TIMESHEET.kind,
  match: { field: "status", value: APPROVED },
  describe: ({ name, periodStart, periodEnd, hours }) => ({
    label: name,
    detail: WORDS.detail.replace("{start}", periodStart).replace("{end}", periodEnd).replace("{hours}", hours),
  }),
  messages: TIMESHEET_MESSAGES,
  title: WORDS.title,
  noCustomerText: WORDS.noCustomer,
  emptyText: WORDS.empty,
  staleText: WORDS.stale,
  invalidText: WORDS.invalid,
  unavailableText: WORDS.unavailable,
  lines: {
    refField: "placement",
    refKind: PLACEMENT.kind,
    line: timesheetLine,
    rejectedText: {
      description: WORDS.longDescription,
      quantity: WORDS.badHours,
      unitPrice: WORDS.noRate,
    },
    billingText: {
      billed: (number) => (inEveryLanguage((t) => (number ? t("billedOnInvoice", { number }) : t("billedElsewhere")))),
      repeated: (line) => inEveryLanguage((t) => t("repeated", { line })),
    },
    text: {
      buttonLabel: WORDS.button,
      nothingSelectedText: WORDS.nothingSelected,
      addedText: WORDS.added,
      presentText: WORDS.present,
      failedText: WORDS.failed,
      removedText: WORDS.removed,
    },
  },
};
