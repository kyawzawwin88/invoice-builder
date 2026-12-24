"use client";

import { GlassButton, GlassDrawer } from "@invoice-builder/nextjs-app-shell";
import { useActionState, useCallback, useState, type ReactNode } from "react";
import { EditorFields } from "./editor-fields";
import { withBlankRow, type LineItem } from "./line-items";
import { LineItemsEditor } from "./line-items-editor";
import { shownErrors, trackStoredRows } from "./issuance-notices";
import { previewTotals, type InvoiceTotals } from "./totals";
import { useEditorValues } from "./use-editor-values";
import {
  type CustomerOption,
  type FieldValues,
  type InvoiceFormState,
  type IssuanceIssues,
} from "./validation";

interface InvoiceEditorProps {
  action: (state: InvoiceFormState, formData: FormData) => Promise<InvoiceFormState>;
  initial: FieldValues;
  /** Rows of the stored draft; omitted for drafts saved before line items existed. */
  initialLineItems?: LineItem[];
  /** The draft's stored totals; shown until the currency, tax rate or rows change. */
  initialTotals?: InvoiceTotals;
  /** What still stops the stored draft from being issued; omitted for a new invoice. */
  initialIssues?: IssuanceIssues;
  customers: CustomerOption[];
  submitLabel: string;
  /** Renders the add-customer form; it calls `onAdded` with each customer it creates. */
  renderAddCustomer: (onAdded: (customer: CustomerOption) => void) => ReactNode;
}

/**
 * Draft-invoice editor. Field values live in client state, so adding a customer in place never
 * resets them; picking or adding a customer copies that customer's defaults onto the invoice.
 */
export function InvoiceEditor({
  action,
  initial,
  initialLineItems = [],
  initialTotals,
  initialIssues,
  customers: initialCustomers,
  submitLabel,
  renderAddCustomer,
}: Readonly<InvoiceEditorProps>) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [lineItems, setLineItems] = useState(() => withBlankRow(trackStoredRows(initialLineItems)));
  const [adding, setAdding] = useState(false);
  const closeDrawer = useCallback(() => setAdding(false), []);
  const { values, customers, added, pick, change } = useEditorValues(initial, initialCustomers, closeDrawer);
  const shown = shownErrors(state, initialIssues, lineItems);
  const inputs = JSON.stringify([values.currency, values.taxRate, lineItems]);
  const [savedInputs] = useState(inputs);
  const totals =
    initialTotals && inputs === savedInputs
      ? initialTotals
      : previewTotals(lineItems, values.currency, values.taxRate);

  return (
    <>
      <form action={formAction} noValidate className="ib-invoice-form">
        <EditorFields
          values={values}
          errors={shown.errors}
          customers={customers}
          onPick={pick}
          onChange={change}
          onAddCustomer={() => setAdding(true)}
        />
        <LineItemsEditor
          items={lineItems}
          errors={shown.lineItemErrors}
          missingError={shown.errors.lineItems}
          currency={values.currency}
          totals={totals}
          onChange={setLineItems}
        />
        <div className="ib-form-actions ib-invoice-form__actions">
          {state?.saved ? <output>Invoice saved</output> : null}
          <GlassButton type="submit" variant="neutral" disabled={pending}>
            {submitLabel}
          </GlassButton>
        </div>
      </form>
      <GlassDrawer open={adding} onClose={() => setAdding(false)} title="New customer">
        {renderAddCustomer(added)}
      </GlassDrawer>
    </>
  );
}
