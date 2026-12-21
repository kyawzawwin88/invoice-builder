'use client';

import { Menu as BaseMenu } from '@base-ui/react/menu';
import { LiquiGlass, type LiquiGlassProps } from '@liqui-design/glass';

import { cn } from './utils';

/**
 * liqui Menu — Base UI's menu on a glass popup, opened from a trigger.
 *
 * The popup is the same material as ContextMenu's, and the two files are
 * deliberately not one: Base UI keeps them as separate components with separate
 * contexts, and the CLI writes one file per registry item, so sharing the item
 * classes would mean a third file that neither component works without. They
 * are copies on purpose.
 *
 * What is genuinely different here is that the popup has a *lens* to open next
 * to. A context menu appears at the pointer, over whatever the page happens to
 * be showing; a menu is anchored to a trigger that is usually a glass Button.
 * Two surfaces that overlap is the case Select had to defend against — the
 * upper one then samples the lower one's tint and specular rim instead of the
 * page, so the top of the list refracts a piece of UI and the trigger vanishes
 * under something built to look like it. `MenuContent` keeps them apart with a
 * `sideOffset` bigger than the trigger's own bezel, and aligns to the start
 * edge rather than centring on it.
 *
 * Portals are `keepMounted`, as in ContextMenu: a closed popup stays in the DOM
 * so its filter and decoded displacement map survive close, and the next open
 * is instant rather than paying the feImage decode window again.
 */

export const Menu = BaseMenu.Root;
export const MenuTrigger = BaseMenu.Trigger;

const POPUP_GLASS = {
  elevated: true,
  radius: 12,
  blur: 1,
  refraction: 120,
  bezel: 20,
} satisfies Partial<LiquiGlassProps>;

const positionerClass = 'z-100 outline-none';

const popupClass =
  'min-w-[max(var(--anchor-width),14.5rem)] [transform-origin:var(--transform-origin)] transition-[transform,opacity] duration-150 ease-[cubic-bezier(0.2,1.1,0.3,1)] focus:outline-none focus-visible:outline-none data-[ending-style]:scale-85 data-[ending-style]:opacity-0 data-[starting-style]:scale-85 data-[starting-style]:opacity-0';

const itemClass =
  'flex cursor-default select-none items-center gap-2 lq-corner rounded-[var(--lq-item-radius)] min-h-6 px-2 py-[3px] text-[13px] leading-[18px] font-medium text-[var(--lq-text)] outline-none data-[highlighted]:bg-[var(--lq-accent)] data-[highlighted]:text-white data-[disabled]:text-[var(--lq-text-dim)] data-[disabled]:opacity-60';

export function MenuContent({
  children,
  glass,
  className,
  // Clears the trigger's bezel. A glass popup that lands on a glass button
  // refracts the button rather than the page — see the note above.
  sideOffset = 8,
  align = 'start',
  ...positionerProps
}: BaseMenu.Positioner.Props & { glass?: Partial<LiquiGlassProps> }) {
  return (
    <BaseMenu.Portal keepMounted>
      <BaseMenu.Positioner
        sideOffset={sideOffset}
        align={align}
        collisionPadding={12}
        {...positionerProps}
        className={positionerClass}
      >
        <BaseMenu.Popup
          className={cn(popupClass, className)}
          render={<LiquiGlass {...POPUP_GLASS} {...glass} />}
        >
          <div className="flex flex-col p-1.5 lq-nest [--lq-inset:6px] [--lq-item-h:24px]">{children}</div>
        </BaseMenu.Popup>
      </BaseMenu.Positioner>
    </BaseMenu.Portal>
  );
}

export function MenuItem({
  className,
  variant = 'default',
  ...props
}: BaseMenu.Item.Props & { variant?: 'default' | 'danger' }) {
  return (
    <BaseMenu.Item
      {...props}
      className={cn(itemClass, variant === 'danger' && 'text-[var(--lq-danger)] data-[highlighted]:bg-[var(--lq-danger)]', className)}
    />
  );
}
