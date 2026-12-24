"use client";

import type { AriaAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";
import { Checkbox, CheckboxLabel } from "./liqui/checkbox";
import { Field, FieldLabel } from "./liqui/field";
import { Input } from "./liqui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./liqui/select";

type Invalid = AriaAttributes["aria-invalid"];

/** Tells the liqui control about a server-side error, so it draws its own invalid ring. */
function ServerField({ invalid, children }: Readonly<{ invalid: Invalid; children: ReactNode }>) {
  return (
    <Field invalid={Boolean(invalid)} touched={Boolean(invalid)}>
      {children}
    </Field>
  );
}

export interface GlassInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "className" | "style"> {
  /** Shown inside the field before the text, such as a currency symbol. */
  start?: ReactNode;
}

/** The default liqui Input, with the grey `--ib-field-focus` ring that text fields and selects share. */
export function GlassInput(props: Readonly<GlassInputProps>) {
  return (
    <ServerField invalid={props["aria-invalid"]}>
      <Input {...props} className="has-[input:focus-visible]:shadow-[0_0_0_3.5px_var(--ib-field-focus)]" />
    </ServerField>
  );
}

/** liqui has no Textarea, so this is its Input rendering a `<textarea>`; the rings follow the new element. */
export function GlassTextarea(
  props: Readonly<Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className" | "style">>,
) {
  return (
    <ServerField invalid={props["aria-invalid"]}>
      <Input
        className="has-[textarea:focus-visible]:shadow-[0_0_0_3.5px_var(--ib-field-focus)] has-[textarea[data-invalid][data-touched]]:shadow-[0_0_0_2px_color-mix(in_srgb,var(--lq-danger)_55%,transparent)]"
        inputClassName="resize-y"
        render={<textarea {...props} />}
      />
    </ServerField>
  );
}

export interface GlassSelectOption {
  value: string;
  label: string;
}

export interface GlassSelectProps {
  /** Visible label; it names the select and focuses it when clicked. */
  label: ReactNode;
  options: readonly GlassSelectOption[];
  id?: string;
  /** Submits the chosen value under this name. */
  name?: string;
  /** Id of the form the value belongs to, for a select outside its form element. */
  form?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  "aria-invalid"?: Invalid;
  "aria-describedby"?: string;
}

/** The default liqui Select with its liqui label and the grey field focus ring. */
export function GlassSelect({
  label,
  options,
  id,
  onValueChange,
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
  ...root
}: Readonly<GlassSelectProps>) {
  return (
    <ServerField invalid={invalid}>
      <FieldLabel nativeLabel={false} render={<div />}>
        {label}
      </FieldLabel>
      <Select {...root} items={options} onValueChange={(next) => onValueChange?.(next as string)}>
        <SelectTrigger
          id={id}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className="focus-visible:shadow-[0_0_0_3.5px_var(--ib-field-focus)]"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </ServerField>
  );
}

export interface GlassCheckboxProps {
  id?: string;
  name?: string;
  /** Set both to control the box. */
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** The label text; the whole line toggles the box. */
  children: ReactNode;
  "aria-invalid"?: Invalid;
  "aria-describedby"?: string;
}

/** The default liqui Checkbox with its label. */
export function GlassCheckbox({ children, ...props }: Readonly<GlassCheckboxProps>) {
  return (
    <CheckboxLabel>
      <Checkbox {...props} />
      {children}
    </CheckboxLabel>
  );
}
