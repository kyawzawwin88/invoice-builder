import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** The line item table of the editor. */
export const LINE_MESSAGES = defineMessages(
  {
    title: "Line items",
    description: "Description",
    quantity: "Qty",
    quantityName: "Quantity",
    unitPrice: "Unit price",
    amount: "Amount",
    remove: "Remove",
    cell: "{label} {row}",
    removeRow: "Remove line item {row}",
    removeTitle: "Remove line item {row}?",
    removeText: "{description} is removed from the invoice.",
    thisRow: "This row",
    add: "Add line item",
  },
  {
    title: "စာကြောင်းများ",
    description: "ဖော်ပြချက်",
    quantity: "အရေအတွက်",
    quantityName: "အရေအတွက်",
    unitPrice: "တစ်ခုဈေး",
    amount: "ပမာဏ",
    remove: "ဖယ်ရှားရန်",
    cell: "{label} {row}",
    removeRow: "စာကြောင်း {row} ကို ဖယ်ရှားရန်",
    removeTitle: "စာကြောင်း {row} ကို ဖယ်ရှားမလား။",
    removeText: "{description} ကို ငွေတောင်းခံလွှာမှ ဖယ်ရှားပါမည်။",
    thisRow: "ဤစာကြောင်း",
    add: "စာကြောင်း ထည့်ရန်",
  },
);

/** One sentence of what converting records did; the label is in the app's words. */
export const CONVERSION_MESSAGES = defineMessages(
  {
    part: "{label}: {value}.",
  },
  {
    part: "{label} - {value}။",
  },
);
