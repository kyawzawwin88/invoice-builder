import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** Invoice statuses as the person billed reads them; the keys are the status values. */
export const STATUS_MESSAGES = defineMessages(
  { draft: "Draft", issued: "Issued", "due-soon": "Due soon", overdue: "Overdue", paid: "Paid", void: "Void" },
  { draft: "မူကြမ်း", issued: "ထုတ်ပြီး", "due-soon": "ပေးရန် နီးပြီ", overdue: "ရက်လွန်", paid: "ပေးချေပြီး", void: "ပယ်ဖျက်ပြီး" },
);
