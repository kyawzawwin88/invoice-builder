"use client";

import { GlassButton, GlassInput, useConfirm } from "@invoice-builder/nextjs-app-shell";
import {
  LINE_ITEMS_FIELD,
  addLineItem,
  removeLineItem,
  updateLineItem,
  type LineItem,
} from "./line-items";

interface LineItemsEditorProps {
  items: readonly LineItem[];
  onChange: (items: LineItem[]) => void;
}

const COLUMNS = [
  { key: "description", label: "Description", inputMode: "text" },
  { key: "quantity", label: "Quantity", inputMode: "decimal" },
  { key: "unitPrice", label: "Unit price", inputMode: "decimal" },
] as const;

/** Add, edit and remove line-item rows; the rows travel with the form as one JSON field. */
export function LineItemsEditor({ items, onChange }: Readonly<LineItemsEditorProps>) {
  const { confirm, dialog } = useConfirm();
  return (
    <fieldset>
      <legend>Line items</legend>
      <input type="hidden" name={LINE_ITEMS_FIELD} value={JSON.stringify(items)} />
      <ul>
        {items.map((item, index) => {
          const row = index + 1;
          return (
            <li key={row}>
              {COLUMNS.map(({ key, label, inputMode }) => (
                <div key={key}>
                  <label htmlFor={`line-item-${row}-${key}`}>{`${label} ${row}`}</label>
                  <GlassInput
                    id={`line-item-${row}-${key}`}
                    type="text"
                    inputMode={inputMode}
                    value={item[key]}
                    onChange={(event) => onChange(updateLineItem(items, index, { [key]: event.target.value }))}
                  />
                </div>
              ))}
              <GlassButton
                type="button"
                onClick={() =>
                  confirm(
                    {
                      title: `Remove line item ${row}?`,
                      description: `${item.description.trim() || "This row"} is removed from the invoice.`,
                      confirmLabel: "Remove",
                      tone: "danger",
                    },
                    () => onChange(removeLineItem(items, index)),
                  )
                }
              >
                {`Remove line item ${row}`}
              </GlassButton>
            </li>
          );
        })}
      </ul>
      <GlassButton type="button" onClick={() => onChange(addLineItem(items))}>
        Add line item
      </GlassButton>
      {dialog}
    </fieldset>
  );
}
