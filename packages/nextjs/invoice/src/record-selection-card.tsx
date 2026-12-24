"use client";

import { GlassButton, GlassCheckbox } from "@invoice-builder/nextjs-app-shell";
import { useState } from "react";
import { RECORD_IDS_FIELD, type SelectionOption, type SelectionText } from "./record-selection";

export interface RecordSelectionProps extends SelectionText {
  /** The selectable records of each customer the invoice can be for. */
  options: Readonly<Record<string, readonly SelectionOption[]>>;
  /** The ids stored on the draft. */
  initial: readonly string[];
}

interface CardProps extends RecordSelectionProps {
  customerId: string;
  /** Ids the last save was refused for. */
  invalidIds?: readonly string[];
  saved?: boolean;
  /** What the last conversion or customer change did. */
  status: { message: string; count: number };
  onConvert: (chosen: readonly SelectionOption[]) => void;
}

const TITLE_ID = "record-selection-title";
const ERROR_ID = "record-selection-error";

function optionsOf({ options, customerId }: Readonly<CardProps>): readonly SelectionOption[] {
  return Object.hasOwn(options, customerId) ? options[customerId] : [];
}

/** The chosen ids. They belong to one customer, so another customer starts with none. */
function useSelection(customerId: string, initial: readonly string[], listed: readonly SelectionOption[]) {
  const [held, setHeld] = useState(() => {
    const ids = initial.filter((id) => listed.some((option) => option.id === id));
    return { customerId, ids, stale: ids.length < initial.length };
  });
  if (held.customerId !== customerId) {
    setHeld({ customerId, ids: [], stale: false });
  }

  function toggle(id: string, checked: boolean) {
    setHeld((current) => ({
      ...current,
      ids: checked ? [...current.ids, id] : current.ids.filter((other) => other !== id),
    }));
  }

  // Only what is on screen is ever submitted.
  const chosen = held.ids.filter((id) => listed.some((option) => option.id === id));
  return { chosen, stale: held.stale, toggle };
}

type OptionProps = Readonly<{
  option: SelectionOption;
  checked: boolean;
  unavailable?: string;
  onToggle: (id: string, checked: boolean) => void;
}>;

function Option({ option, checked, unavailable, onToggle }: OptionProps) {
  return (
    <GlassCheckbox
      checked={checked}
      onCheckedChange={(next) => onToggle(option.id, next)}
      {...(unavailable && { "aria-invalid": true, "aria-describedby": ERROR_ID })}
    >
      <span className="ib-record-option">
        <span>{option.label}</span>
        <span className="ib-record-option__detail">{option.detail}</span>
        {unavailable ? <span>{unavailable}</span> : null}
      </span>
    </GlassCheckbox>
  );
}

type ConversionProps = Readonly<Pick<CardProps, "status"> & { label: string; onClick: () => void }>;

/** The convert button with its status; the live region is there before any message. */
function Conversion({ label, status, onClick }: ConversionProps) {
  return (
    <div className="ib-record-convert">
      <GlassButton type="button" onClick={onClick}>
        {label}
      </GlassButton>
      <output>{status.message ? <p key={status.count}>{status.message}</p> : null}</output>
    </div>
  );
}

/** The customer's selectable records as a labelled group of checkboxes; the ids travel as one JSON field. */
export function RecordSelectionCard(props: Readonly<CardProps>) {
  const { customerId, initial, invalidIds = [], saved } = props;
  const listed = optionsOf(props);
  const { chosen, stale, toggle } = useSelection(customerId, initial, listed);

  return (
    <section className="ib-card ib-panel" aria-labelledby={TITLE_ID}>
      <div className="ib-panel__head">
        <h2 id={TITLE_ID}>{props.title}</h2>
      </div>
      <input type="hidden" name={RECORD_IDS_FIELD} value={JSON.stringify(chosen)} />
      {invalidIds.length > 0 ? (
        <p id={ERROR_ID} role="alert">
          {props.invalidText}
        </p>
      ) : null}
      {stale && !saved ? <output className="ib-warning">{props.staleText}</output> : null}
      {listed.length === 0 ? (
        <p>{customerId ? props.emptyText : props.noCustomerText}</p>
      ) : (
        <div role="group" aria-labelledby={TITLE_ID} className="ib-record-options">
          {listed.map((option) => (
            <Option
              key={option.id}
              option={option}
              checked={chosen.includes(option.id)}
              unavailable={invalidIds.includes(option.id) ? props.unavailableText : undefined}
              onToggle={toggle}
            />
          ))}
        </div>
      )}
      {props.convert ? (
        <Conversion
          label={props.convert.buttonLabel}
          status={props.status}
          onClick={() => props.onConvert(listed.filter((option) => chosen.includes(option.id)))}
        />
      ) : null}
    </section>
  );
}
