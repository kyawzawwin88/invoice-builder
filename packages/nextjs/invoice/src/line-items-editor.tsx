"use client";

import { useConfirm } from "@invoice-builder/nextjs-app-shell";
import { useEffect, useRef } from "react";
import { LineItemRow, focusCell } from "./line-item-row";
import {
  LINE_ITEMS_FIELD,
  addLineItem,
  isBlankLine,
  removeLineItem,
  updateLineItem,
  withBlankRow,
  type LineItem,
} from "./line-items";
import type { InvoiceTotals } from "./totals";
import { TotalsSummary } from "./totals-summary";
import type { LineItemErrors } from "./validation";
import type { Catalog, Translate } from "@invoice-builder/nextjs-app-shell/i18n";
import { useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { LINE_MESSAGES } from "./messages/lines";
import { useMessageText } from "./use-message-text";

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
  /** The app's own line errors; see `InvoiceEditor`. */
  billingMessages?: Catalog;
}

const MISSING_ERROR_ID = "line-items-error";

function removeQuestion(item: LineItem, row: number, t: Translate<(typeof LINE_MESSAGES)["en"]>) {
  return {
    title: t("removeTitle", { row }),
    description: t("removeText", { description: item.description.trim() || t("thisRow") }),
    confirmLabel: t("remove"),
    tone: "danger",
  } as const;
}

function MissingError({ message }: Readonly<{ message?: string }>) {
  const say = useMessageText();
  return message ? (
    <p id={MISSING_ERROR_ID} role="alert">
      {say(message)}
    </p>
  ) : null;
}

function ColumnHeads() {
  const t = useMessages(LINE_MESSAGES);
  return (
    <thead>
      <tr>
        <th scope="col">{t("description")}</th>
        <th scope="col" className="ib-line-items__quantity ib-num">{t("quantity")}</th>
        <th scope="col" className="ib-line-items__price ib-num">{t("unitPrice")}</th>
        <th scope="col" className="ib-line-items__amount ib-num">{t("amount")}</th>
        <th scope="col" className="ib-line-items__remove">
          <span className="ib-visually-hidden">{t("remove")}</span>
        </th>
      </tr>
    </thead>
  );
}

/** The invoice's lines as one table with its totals; the rows travel with the form as one JSON field. */
export function LineItemsEditor({ items, errors = {}, missingError, currency, totals, onChange, billingMessages }: Readonly<LineItemsEditorProps>) {
  const t = useMessages(LINE_MESSAGES);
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
        <h2 id="line-items-title">{t("title")}</h2>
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
            billingMessages={billingMessages}
            onRemove={
              items.length === 1 && isBlankLine(item)
                ? undefined
                : () => confirm(removeQuestion(item, index + 1, t), () => remove(index))
            }
          />
        ))}
      </table>
      <div className="ib-line-items-foot">
        <button type="button" className="ib-text-button" onClick={addRow}>
          {t("add")}
        </button>
        <TotalsSummary totals={totals} currency={currency} />
      </div>
      {dialog}
    </section>
  );
}
