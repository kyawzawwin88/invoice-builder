import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** The label of each invoice status and payment status, keyed by its code. */
export const STATUS_MESSAGES = defineMessages(
  {
    draft: "Draft",
    issued: "Issued",
    "due-soon": "Due soon",
    overdue: "Overdue",
    paid: "Paid",
    void: "Void",
    unpaid: "Unpaid",
    "partially-paid": "Partially paid",
  },
  {
    draft: "မူကြမ်း",
    issued: "ထုတ်ပြီး",
    "due-soon": "ရက်နီးပြီ",
    overdue: "ရက်လွန်",
    paid: "ပေးချေပြီး",
    void: "ပယ်ဖျက်ပြီး",
    unpaid: "မပေးချေရသေး",
    "partially-paid": "တစ်စိတ်တစ်ပိုင်း ပေးချေပြီး",
  },
);
