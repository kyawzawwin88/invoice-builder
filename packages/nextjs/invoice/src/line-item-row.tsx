import { GlassInput } from "@invoice-builder/nextjs-app-shell";
import type { KeyboardEvent, ReactNode } from "react";
import type { LineItem, LineItemField } from "./line-items";
import { currencySymbol, formatMoney, previewTotals } from "./totals";
import type { LineItemRowErrors } from "./validation";
import type { Catalog } from "@invoice-builder/nextjs-app-shell/i18n";
import { useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { LINE_MESSAGES } from "./messages/lines";
import { useMessageText } from "./use-message-text";

const FIELDS: readonly LineItemField[] = ["description", "quantity", "unitPrice"];

interface LineItemRowProps {
  item: LineItem;
  /** Position in the table, from 1. */
  row: number;
  currency: string;
  errors: LineItemRowErrors;
  /** An error outside the row that the description field answers for. */
  describedBy?: string;
  onEdit: (change: Partial<LineItem>) => void;
  /** Enter in one of the row's fields; it never submits the invoice. */
  onEnter: (key: LineItemField) => void;
  /** Absent on the only row while it is blank: there is nothing to remove. */
  onRemove?: () => void;
  billingMessages?: Catalog;
}

interface CellProps extends Pick<LineItemRowProps, "item" | "row" | "errors" | "onEdit" | "onEnter"> {
  field: LineItemField;
  label: string;
  placeholder: string;
  className?: string;
  start?: ReactNode;
  describedBy?: string;
}

function cellId(row: number, field: LineItemField): string {
  return `line-item-${row}-${field}`;
}

/** Moves the cursor to a cell. liqui sets an input's id only after it mounts, so a new row is found by `data-cell`. */
export function focusCell(row: number, field: LineItemField) {
  document.querySelector<HTMLInputElement>(`[data-cell="${cellId(row, field)}"]`)?.focus();
}

function Cell({ item, row, errors, onEdit, onEnter, field, label, placeholder, className, start, describedBy }: Readonly<CellProps>) {
  const id = cellId(row, field);
  const t = useMessages(LINE_MESSAGES);
  const errorId = errors[field] ? `${id}-error` : describedBy;

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      onEnter(field);
    }
  }

  return (
    <td className={className}>
      <GlassInput
        id={id}
        data-cell={id}
        type="text"
        inputMode={field === "description" ? "text" : "decimal"}
        aria-label={t("cell", { label, row })}
        placeholder={placeholder}
        start={start}
        value={item[field]}
        onChange={(event) => onEdit({ [field]: event.target.value })}
        onKeyDown={handleKeyDown}
        {...(errorId && { "aria-invalid": true, "aria-describedby": errorId })}
      />
    </td>
  );
}

/** The row's errors under it at full width; the cells are too narrow for a sentence. */
function RowErrors({ row, errors, billingMessages }: Readonly<Pick<LineItemRowProps, "row" | "errors" | "billingMessages">>) {
  const say = useMessageText(billingMessages);
  const found = FIELDS.filter((field) => errors[field]);
  return found.length > 0 ? (
    <tr className="ib-line-items__errors">
      <td colSpan={5}>
        {found.map((field) => (
          <p key={field} id={`${cellId(row, field)}-error`} role="alert">
            {say(errors[field]!)}
          </p>
        ))}
      </td>
    </tr>
  ) : null;
}

function RemoveIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}

/** One line of the invoice: three fields, the amount they make and a remove button, with any errors below. */
export function LineItemRow({ currency, onRemove, describedBy, billingMessages, ...cell }: Readonly<LineItemRowProps>) {
  const { item, row } = cell;
  const t = useMessages(LINE_MESSAGES);
  return (
    <tbody>
      <tr>
        <Cell {...cell} field="description" describedBy={describedBy} label={t("description")} placeholder={t("description")} className="ib-line-items__description" />
        <Cell {...cell} field="quantity" label={t("quantityName")} placeholder={t("quantity")} className="ib-line-items__quantity ib-num" />
        <Cell
          {...cell}
          field="unitPrice"
          label={t("unitPrice")}
          placeholder="0.00"
          className="ib-line-items__price ib-num"
          start={currencySymbol(currency)}
        />
        <td className="ib-line-items__amount ib-num">{formatMoney(previewTotals([item], currency, "").subtotal, currency)}</td>
        <td className="ib-line-items__remove">
          {onRemove ? (
            <button type="button" className="ib-icon-button" aria-label={t("removeRow", { row })} onClick={onRemove}>
              <RemoveIcon />
            </button>
          ) : null}
        </td>
      </tr>
      <RowErrors row={row} errors={cell.errors} billingMessages={billingMessages} />
    </tbody>
  );
}
