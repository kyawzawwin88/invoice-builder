import { CONTRACT, type RecordKind } from "@invoice-builder/nextjs-customer-records";

/** One billing item of a subcontractor's contract, with its cumulative progress to date. */
export const BILLING_ITEM: RecordKind = {
  kind: "billing-item",
  title: "Billing items",
  noun: "billing item",
  fields: [
    { name: "name", label: "Name", type: "text", required: true },
    { name: "contract", label: "Contract", type: "reference", required: true, refKind: CONTRACT.kind },
    { name: "amount", label: "Contract amount", type: "amount", required: true },
    { name: "progress", label: "Progress (%)", type: "percent", required: true },
  ],
  my: {
    title: "ငွေတောင်းခံ အချက်များ",
    noun: "ငွေတောင်းခံ အချက်",
    fields: { name: "အမည်", contract: "စာချုပ်", amount: "စာချုပ်ပမာဏ", progress: "ပြီးစီးမှု (%)" },
  },
};
