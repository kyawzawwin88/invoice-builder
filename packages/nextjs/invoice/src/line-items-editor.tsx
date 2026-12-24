"use client";

import { useConfirm } from "@invoice-builder/nextjs-app-shell";
import { useEffect, useRef } from "react";
import { LineItemRow, focusCell } from "./line-item-row";
import {
  LINE_ITEMS_FIELD,
  addLineItem,
  removeLineItem,
  updateLineItem,
  withBlankRow,
  type LineItem,
} from "./line-items";
import type { InvoiceTotals } from "./totals";
import { TotalsSummary } from "./totals-summary";
import type { LineItemErrors } from "./validation";

interface LineItemsEditorProps {
  /** At least one row; see `withBlankRow`. */
  items: readonly LineItem[];
  /** Errors of the last save, keyed by row index. */
  errors?: LineItemErrors;
  /** Why the stored draft cannot be issued when it has no line items. */
  missingError?: string;
  currency: string;
  totals: InvoiceTotals;
  onChange: (items: LineItem[]) => void;
}

const MISSING_ERROR_ID = "line-items-error";

function isBlank(item: LineItem): boolean {
  return Object.values(item).every((text: string) => text.trim() === "");
}

function removeQuestion(item: LineItem, row: number) {
  return {
    title: `Remove line item ${row}?`,
    description: `${item.description.trim() || "This row"} is removed from the invoice.`,
    confirmLabel: "Remove",
    tone: "danger",
  } as const;
}

function MissingError({ message }: Readonly<{ message?: string }>) {
  return message ? (
    <p id={MISSING_ERROR_ID} role="alert">
      {message}
    </p>
  ) : null;
}

function ColumnHeads() {
  return (
    <thead>
      <tr>
        <th scope="col">Description</th>
        <th scope="col" className="ib-line-items__quantity ib-num">Qty</th>
        <th scope="col" className="ib-line-items__price ib-num">Unit price</th>
        <th scope="col" className="ib-line-items__amount ib-num">Amount</th>
        <th scope="col" className="ib-line-items__remove">
          <span className="ib-visually-hidden">Remove</span>
        </th>
      </tr>
    </thead>
  );
}

/** The invoice's lines as one table with its totals; the rows travel with the form as one JSON field. */
export function LineItemsEditor({ items, errors = {}, missingError, currency, totals, onChange }: Readonly<LineItemsEditorProps>) {
  const { confirm, dialog } = useConfirm();

  const rowAdded = useRef(false);

  // A new row can only take focus once it is on the page.
  useEffect(() => {
    if (rowAdded.current) {
      rowAdded.current = false;
      focusCell(items.length, "description");
    }
  }, [items.length]);

  function addRow() {
    rowAdded.current = true;
    onChange(addLineItem(items));
  }

  function remove(index: number) {
    onChange(withBlankRow(removeLineItem(items, index)));
  }

  return (
    <section className="ib-card ib-panel" aria-labelledby="line-items-title">
      <div className="ib-panel__head">
        <h2 id="line-items-title">Line items</h2>
      </div>
      <MissingError message={missingError} />
      <input type="hidden" name={LINE_ITEMS_FIELD} value={JSON.stringify(items)} />
      <table className="ib-line-items">
        <ColumnHeads />
        {items.map((item, index) => (
          <LineItemRow
            key={index + 1}
            item={item}
            row={index + 1}
            currency={currency}
            errors={errors[index] ?? {}}
            describedBy={index === 0 && missingError ? MISSING_ERROR_ID : undefined}
            onEdit={(change) => onChange(updateLineItem(items, index, change))}
            onEnter={(field) => (index === items.length - 1 ? addRow() : focusCell(index + 2, field))}
            onRemove={
              items.length === 1 && isBlank(item)
                ? undefined
                : () => confirm(removeQuestion(item, index + 1), () => remove(index))
            }
          />
        ))}
      </table>
      <div className="ib-line-items-foot">
        <button type="button" className="ib-text-button" onClick={addRow}>
          Add line item
        </button>
        <TotalsSummary totals={totals} currency={currency} />
      </div>
      {dialog}
    </section>
  );
}
