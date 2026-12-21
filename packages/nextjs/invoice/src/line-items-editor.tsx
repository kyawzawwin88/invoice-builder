"use client";

import { GlassButton, GlassInput, useConfirm } from "@invoice-builder/nextjs-app-shell";
import {
  LINE_ITEMS_FIELD,
  addLineItem,
  removeLineItem,
  updateLineItem,
  type LineItem,
} from "./line-items";
import type { LineItemErrors, LineItemRowErrors } from "./validation";

interface LineItemsEditorProps {
  items: readonly LineItem[];
  /** Errors of the last save, keyed by row index. */
  errors?: LineItemErrors;
  onChange: (items: LineItem[]) => void;
}

const COLUMNS = [
  { key: "description", label: "Description", inputMode: "text" },
  { key: "quantity", label: "Quantity", inputMode: "decimal" },
  { key: "unitPrice", label: "Unit price", inputMode: "decimal" },
] as const;

interface RowProps {
  item: LineItem;
  row: number;
  errors: LineItemRowErrors;
  onEdit: (change: Partial<LineItem>) => void;
  onRemove: () => void;
}

function LineItemRow({ item, row, errors, onEdit, onRemove }: Readonly<RowProps>) {
  return (
    <li>
      {COLUMNS.map(({ key, label, inputMode }) => {
        const id = `line-item-${row}-${key}`;
        const error = errors[key];
        return (
          <div key={key}>
            <label htmlFor={id}>{`${label} ${row}`}</label>
            <GlassInput
              id={id}
              type="text"
              inputMode={inputMode}
              value={item[key]}
              onChange={(event) => onEdit({ [key]: event.target.value })}
              {...(error && { "aria-invalid": true, "aria-describedby": `${id}-error` })}
            />
            {error ? (
              <p id={`${id}-error`} role="alert">
                {error}
              </p>
            ) : null}
          </div>
        );
      })}
      <GlassButton type="button" onClick={onRemove}>
        {`Remove line item ${row}`}
      </GlassButton>
    </li>
  );
}

/** Add, edit and remove line-item rows; the rows travel with the form as one JSON field. */
export function LineItemsEditor({ items, errors = {}, onChange }: Readonly<LineItemsEditorProps>) {
  const { confirm, dialog } = useConfirm();
  return (
    <fieldset>
      <legend>Line items</legend>
      <input type="hidden" name={LINE_ITEMS_FIELD} value={JSON.stringify(items)} />
      <ul>
        {items.map((item, index) => (
          <LineItemRow
            key={index + 1}
            item={item}
            row={index + 1}
            errors={errors[index] ?? {}}
            onEdit={(change) => onChange(updateLineItem(items, index, change))}
            onRemove={() =>
              confirm(
                {
                  title: `Remove line item ${index + 1}?`,
                  description: `${item.description.trim() || "This row"} is removed from the invoice.`,
                  confirmLabel: "Remove",
                  tone: "danger",
                },
                () => onChange(removeLineItem(items, index)),
              )
            }
          />
        ))}
      </ul>
      <GlassButton type="button" onClick={() => onChange(addLineItem(items))}>
        Add line item
      </GlassButton>
      {dialog}
    </fieldset>
  );
}
