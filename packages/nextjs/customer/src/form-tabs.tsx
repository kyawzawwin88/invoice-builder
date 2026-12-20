import { GlassTabs, type GlassTabItem } from "@invoice-builder/nextjs-app-shell";
import type { ReactNode } from "react";
import { InvoiceDefaultsFields, ReminderScheduleField } from "./form-fields";
import type { FieldHelpers } from "./form-helpers";
import type { FieldErrors, FieldName, FieldValues } from "./validation";

/** What the edit page puts in the tabs besides the form's own fields. */
export interface CustomerFormSections {
  /** Recurring invoice content for the customer; a short empty state shows when absent. */
  recurring?: ReactNode;
  notes: ReactNode;
  tags: ReactNode;
  /** Shown with the reminder schedule, such as autopay and payment insights. */
  payment?: ReactNode;
}

const INVOICE_FIELDS: readonly FieldName[] = [
  "defaultCurrency",
  "defaultPaymentTerms",
  "defaultTaxRate",
  "defaultLanguage",
];

/** After a rejected save, open the first tab that holds a field with an error. */
function firstTabWithError(errors: FieldErrors) {
  if (INVOICE_FIELDS.some((name) => errors[name])) {
    return "invoice";
  }
  return errors.defaultReminderSchedule ? "payment" : undefined;
}

/** Invoice, Recurring Invoice, Notes, Tags and Payment behaviour tabs of the edit customer form. */
export function CustomerFormTabs({
  values,
  errors,
  helpers,
  sections,
}: Readonly<{
  values: FieldValues;
  errors: FieldErrors;
  helpers: FieldHelpers;
  sections: CustomerFormSections;
}>) {
  // Panels outside the form element hold fields attached to it through their `form` attribute.
  const items: GlassTabItem[] = [
    {
      id: "invoice",
      label: "Invoice",
      content: (
        <div className="ib-form-fields">
          <InvoiceDefaultsFields values={values} helpers={helpers} />
        </div>
      ),
    },
    {
      id: "recurring",
      label: "Recurring Invoice",
      content: sections.recurring ?? <p>No recurring invoices for this customer yet.</p>,
    },
    { id: "notes", label: "Notes", content: sections.notes },
    { id: "tags", label: "Tags", content: sections.tags },
    {
      id: "payment",
      label: "Payment behaviour",
      content: (
        <>
          <div className="ib-form-fields">
            <ReminderScheduleField values={values} helpers={helpers} />
          </div>
          {sections.payment}
        </>
      ),
    },
  ];
  return <GlassTabs label="Customer sections" items={items} defaultTab={firstTabWithError(errors)} />;
}
