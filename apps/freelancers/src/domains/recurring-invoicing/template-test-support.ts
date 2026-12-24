/** A valid post of the template form, as the browser sends it. */
export const TEMPLATE_ROWS = [
  { description: "Hosting", quantity: "2", unitPrice: "10.25" },
  { description: "Support", quantity: "1.5", unitPrice: "40" },
];

export const TEMPLATE_FIELDS: Record<string, string> = {
  name: "Retainer",
  intervalMonths: "1",
  nextDue: "2026-03-15",
  status: "active",
  sellerName: "Kim Studio",
  sellerBillingAddress: "1 Main St",
  currency: "USD",
  paymentTerms: "14",
  billingAddress: "2 Side Rd\nBangkok",
  taxRate: "7",
  language: "en",
  reminderSchedule: "after-3",
};

export function templateForm(fields: Record<string, string> = {}, rows: unknown = TEMPLATE_ROWS): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries({ ...TEMPLATE_FIELDS, ...fields })) {
    data.set(name, value);
  }
  data.set("lineItems", JSON.stringify(rows));
  return data;
}
