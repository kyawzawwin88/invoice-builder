import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { GlassSurface } from "./glass-surface";

/** A glass surface around one native form control; the control stays a real, labelled element. */
function GlassField({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <GlassSurface
      className="ib-glass-field"
      contentClassName="ib-glass-field__content"
      radius={8}
      refraction={45}
      bezel={11}
    >
      {children}
    </GlassSurface>
  );
}

/** Liquid glass text input: a `LiquiGlass` surface around a native `<input>`. */
export function GlassInput(props: Readonly<Omit<InputHTMLAttributes<HTMLInputElement>, "className">>) {
  return (
    <GlassField>
      <input {...props} className="ib-glass-field__control" />
    </GlassField>
  );
}

/** Liquid glass select: a `LiquiGlass` surface around a native `<select>`, so it stays keyboard and screen reader friendly. */
export function GlassSelect(props: Readonly<Omit<SelectHTMLAttributes<HTMLSelectElement>, "className">>) {
  return (
    <GlassField>
      <select {...props} className="ib-glass-field__control" />
    </GlassField>
  );
}

/** Liquid glass textarea: a `LiquiGlass` surface around a native `<textarea>`. */
export function GlassTextarea(
  props: Readonly<Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className">>,
) {
  return (
    <GlassField>
      <textarea {...props} className="ib-glass-field__control" />
    </GlassField>
  );
}
