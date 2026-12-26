"use client";

import { GlassButton, GlassDrawer } from "@invoice-builder/nextjs-app-shell";
import { useActionState, useCallback, useState, type ReactNode } from "react";
import { EditorFields } from "./editor-fields";
import type { LineItem } from "./line-items";
import { LineItemsEditor } from "./line-items-editor";
import { RecordSelectionCard, type RecordSelectionProps } from "./record-selection-card";
import { shownErrors } from "./issuance-notices";
import type { SettlementValues } from "./settlement";
import { useSettlementFields } from "./settlement-fields";
import { previewTotals, type InvoiceTotals } from "./totals";
import { useEditorValues } from "./use-editor-values";
import { useLineItems } from "./use-line-items";
import {
  type CustomerOption,
  type FieldValues,
  type InvoiceFormState,
  type IssuanceIssues,
} from "./validation";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { EDITOR_MESSAGES } from "./messages/editor";
import { issueTexts } from "./issue-texts";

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
  /** The draft's settlement as form text; omitted by apps that do not capture it. */
  settlement?: SettlementValues;
  /** The customer's records that can go on the invoice; omitted by apps that select none. */
  selection?: RecordSelectionProps;
  submitLabel: string;
  /** Renders the add-customer form; it calls `onAdded` with each customer it creates. */
  renderAddCustomer: (onAdded: (customer: CustomerOption) => void) => ReactNode;
}

/** The stored totals until the currency, tax rate or rows change, then a preview of the new ones. */
function useShownTotals(lineItems: readonly LineItem[], { currency, taxRate }: FieldValues, stored?: InvoiceTotals) {
  const inputs = JSON.stringify([currency, taxRate, lineItems]);
  const [savedInputs] = useState(inputs);
  return stored && inputs === savedInputs ? stored : previewTotals(lineItems, currency, taxRate);
}

function LockedNotice({ href }: Readonly<{ href: string }>) {
  const t = useMessages(EDITOR_MESSAGES);
  return (
    <p role="alert">
      {t("locked")} <a href={href}>{t("view")}</a>
    </p>
  );
}

function FormActions({ state, pending, submitLabel }: Readonly<{ state: InvoiceFormState; pending: boolean; submitLabel: string }>) {
  const t = useMessages(EDITOR_MESSAGES);
  return (
    <div className="ib-form-actions ib-invoice-form__actions">
      {state?.saved ? <output>{t("saved")}</output> : null}
      {state?.lockedHref ? <LockedNotice href={state.lockedHref} /> : null}
      <GlassButton type="submit" variant="neutral" disabled={pending}>
        {submitLabel}
      </GlassButton>
    </div>
  );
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
  selection,
  settlement,
  submitLabel,
  renderAddCustomer,
}: Readonly<InvoiceEditorProps>) {
  const t = useMessages(EDITOR_MESSAGES);
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(action, undefined);
  const [adding, setAdding] = useState(false);
  const closeDrawer = useCallback(() => setAdding(false), []);
  const { values, customers, added, pick, change } = useEditorValues(initial, initialCustomers, closeDrawer);
  const { lineItems, setLineItems, status, convert } = useLineItems(initialLineItems, state, values.customerId, selection?.convert);
  const shown = shownErrors(state, initialIssues && issueTexts(initialIssues, locale), lineItems);
  const settlementFields = useSettlementFields(settlement, values.currency, shown.errors);
  const totals = useShownTotals(lineItems, values, initialTotals);

  return (
    <>
      <form action={formAction} noValidate className="ib-invoice-form">
        <EditorFields
          values={values}
          errors={shown.errors}
          onChange={change}
          afterCurrency={settlementFields}
          picker={{ customers, onPick: pick, onAddCustomer: () => setAdding(true) }}
        />
        {selection ? (
          <RecordSelectionCard
            {...selection}
            customerId={values.customerId}
            invalidIds={state?.invalidRecordIds}
            saved={state?.saved}
            status={status}
            onConvert={convert}
          />
        ) : null}
        <LineItemsEditor
          items={lineItems}
          errors={shown.lineItemErrors}
          missingError={shown.errors.lineItems}
          currency={values.currency}
          totals={totals}
          onChange={setLineItems}
        />
        <FormActions state={state} pending={pending} submitLabel={submitLabel} />
      </form>
      <GlassDrawer open={adding} onClose={() => setAdding(false)} title={t("newCustomer")}>
        {renderAddCustomer(added)}
      </GlassDrawer>
    </>
  );
}
