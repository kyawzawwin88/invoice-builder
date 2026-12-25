"use client";

import { useState } from "react";
import { trackSavedErrors, trackStoredRows } from "./issuance-notices";
import { conversionMessage, convertOptions, removeConvertedLines } from "./line-conversion";
import { withBlankRow, type LineItem } from "./line-items";
import type { ConvertText, SelectionOption } from "./record-selection";
import type { InvoiceFormState } from "./validation";
import { translator, type Language } from "@invoice-builder/nextjs-app-shell/i18n";
import { useLocale } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { CONVERSION_MESSAGES } from "./messages/lines";

/** `count` changes with every message, so a repeated one is announced again. */
interface Status {
  message: string;
  count: number;
}

interface Held {
  rows: LineItem[];
  customerId: string;
  state: InvoiceFormState;
  status: Status;
}

const say = ({ count }: Status, message: string): Status => ({ message, count: count + 1 });

/** Catches up with a new save result or customer; converted lines never follow to another customer. */
function followed(held: Held, state: InvoiceFormState, customerId: string, language: Language, text?: ConvertText): Held {
  let { rows, status } = held;
  if (held.state !== state) {
    rows = trackSavedErrors(rows, state?.lineItemErrors);
  }
  if (held.customerId !== customerId && text) {
    const result = removeConvertedLines(rows);
    rows = withBlankRow(result.rows);
    const removed = translator(CONVERSION_MESSAGES, { language })("part", { label: text.removedText, value: result.removed });
    status = say(status, result.removed > 0 ? removed : "");
  }
  return { rows, status, state, customerId };
}

/** The editor's rows: what the user types, what conversion adds and what a customer change takes away. */
export function useLineItems(
  initial: readonly LineItem[],
  state: InvoiceFormState,
  customerId: string,
  text?: ConvertText,
) {
  const { language } = useLocale();
  const [held, setHeld] = useState<Held>(() => ({
    rows: withBlankRow(trackStoredRows(initial)),
    customerId,
    state,
    status: { message: "", count: 0 },
  }));
  if (held.state !== state || held.customerId !== customerId) {
    setHeld(followed(held, state, customerId, language, text));
  }

  function setLineItems(rows: LineItem[]) {
    setHeld((current) => ({ ...current, rows }));
  }

  /** Only offered when there is text for it. */
  function convert(chosen: readonly SelectionOption[]) {
    const result = convertOptions(held.rows, chosen);
    const message = chosen.length === 0 ? text!.nothingSelectedText : conversionMessage(text!, result, language);
    setHeld({ ...held, rows: [...result.rows], status: say(held.status, message) });
  }

  return { lineItems: held.rows, setLineItems, status: held.status, convert };
}
