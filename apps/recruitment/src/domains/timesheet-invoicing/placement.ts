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
  my: {
    title: "ခန့်အပ်မှုများ",
    noun: "ခန့်အပ်မှု",
    fields: { candidateName: "လျှောက်ထားသူအမည်", role: "ရာထူး", startDate: "စတင်ရက်", endDate: "ပြီးဆုံးရက်", rate: "နှုန်းထား" },
  },
};
