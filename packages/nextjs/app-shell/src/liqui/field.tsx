'use client';

import { Field as BaseField } from '@base-ui/react/field';

import { cn } from './utils';

/**
 * liqui Field — Base UI field with the control sitting on its own glass
 * surface.
 *
 * The `<input>` stays a plain transparent element *inside* the glass content
 * layer. Making the input itself the glass root would put the backdrop and tint
 * layers inside a replaced element, where they cannot render at all.
 *
 * Focus and invalid rings live on the surface, not the input, and are driven by
 * `has-*` so the glass reacts to a state that belongs to its child.
 */

export function Field({ className, ...props }: BaseField.Root.Props) {
  return <BaseField.Root {...props} className={cn('flex flex-col gap-1.5', className)} />;
}

export function FieldLabel({ className, ...props }: BaseField.Label.Props) {
  return (
    <BaseField.Label
      {...props}
      className={cn('text-[13px] font-medium text-[var(--lq-text)]', className)}
    />
  );
}
