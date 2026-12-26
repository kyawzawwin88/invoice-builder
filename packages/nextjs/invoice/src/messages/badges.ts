import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** The overdue badge of one of a billed party's invoices. */
export const BADGE_MESSAGES = defineMessages(
  {
    dayOverdue: "{count} day overdue",
    daysOverdue: "{count} days overdue",
  },
  {
    dayOverdue: "{count} ရက် ကျော်လွန်",
    daysOverdue: "{count} ရက် ကျော်လွန်",
  },
);
