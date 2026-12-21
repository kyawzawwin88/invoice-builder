'use client';

import { Toolbar as BaseToolbar } from '@base-ui/react/toolbar';
import { LiquiGlass, type LiquiGlassProps } from '@liqui-design/glass';

import { cn } from './utils';
import { ToggleOwnsSurface } from './toggle';

/**
 * liqui Toolbar — the strip is the lens, everything standing on it is flat.
 *
 * This is [ToggleGroup](/docs/components/toggle-group)'s conclusion arrived at
 * for a wider set of controls, and the rule behind it has not changed: two
 * surfaces that overlap leave the upper one refracting the lower one's tint
 * instead of the page. A toolbar is a surface with things on it, so the things
 * on it cannot be surfaces.
 *
 * Which makes this the flattest file in the library. Every part below is
 * colour on glass that is already there — a hover wash, a pressed wash, a
 * hairline for the separator — and the only `LiquiGlass` in it is the strip.
 *
 * A `Toggle` dropped onto a toolbar flattens itself, because `Toolbar` provides
 * the same context `ToggleGroup` does. That is why this component depends on
 * `toggle`: not to render one, but so that one placed here behaves.
 */

/** Exported for the breadcrumb trail, a strip that is not a `role="toolbar"`. */
export const STRIP_GLASS = {
  radius: 16,
  blur: 1,
  refraction: 70,
  bezel: 15,
} satisfies Partial<LiquiGlassProps>;

/** Shared by every pressable thing on the strip. */
const itemClass =
  'inline-flex cursor-default select-none items-center justify-center gap-[7px] lq-corner rounded-[var(--lq-item-radius)] border-none bg-transparent px-[11px] py-[7px] font-[inherit] text-[13px] leading-tight font-medium whitespace-nowrap text-[var(--lq-text)] no-underline outline-none transition-[background-color,color] duration-150 hover:not-data-disabled:bg-[color-mix(in_srgb,var(--lq-highlight)_45%,transparent)] focus-visible:shadow-[inset_0_0_0_2px_var(--lq-accent)] data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50';

export function Toolbar({
  glass,
  className,
  children,
  ...props
}: BaseToolbar.Root.Props & { glass?: Partial<LiquiGlassProps> }) {
  return (
    <ToggleOwnsSurface.Provider value={false}>
      <BaseToolbar.Root
        {...props}
        className={cn('group inline-flex max-w-full', className)}
        render={
          <LiquiGlass
            {...STRIP_GLASS}
            {...glass}
            // `data-orientation` lands on the root, not on the wrapper the items
            // actually sit in, so the wrapper reads it off the group.
            contentClassName="flex items-center gap-1 p-[5px] lq-nest [--lq-inset:5px] [--lq-item-h:30px] group-data-[orientation=vertical]:flex-col group-data-[orientation=vertical]:items-stretch"
          />
        }
      >
        {children}
      </BaseToolbar.Root>
    </ToggleOwnsSurface.Provider>
  );
}

export function ToolbarButton({ className, ...props }: BaseToolbar.Button.Props) {
  return <BaseToolbar.Button {...props} className={cn(itemClass, className)} />;
}

export function ToolbarLink({ className, ...props }: BaseToolbar.Link.Props) {
  return <BaseToolbar.Link {...props} className={cn(itemClass, className)} />;
}
