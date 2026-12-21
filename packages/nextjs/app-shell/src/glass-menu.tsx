"use client";

import type { ReactElement, ReactNode } from "react";
import { Button } from "./liqui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "./liqui/menu";

export type GlassMenuItem = {
  label: string;
  /** `danger` for an action that removes something. */
  variant?: "default" | "danger";
} & ({ href: string; onSelect?: never } | { onSelect: () => void; href?: never });

export interface GlassMenuProps {
  /** Text of the button that opens the menu; it is also the menu's name. */
  children: ReactNode;
  items: readonly GlassMenuItem[];
  disabled?: boolean;
  /** A native `<button>` to open the menu from, instead of the small liqui Button. */
  trigger?: ReactElement;
}

/**
 * The default liqui Menu, opened from a small liqui Button or the given `trigger`. Enter, Space and the arrow keys open it,
 * arrows move, Escape closes it and returns focus to the button. Items with `href` are real links.
 */
export function GlassMenu({ children, items, disabled, trigger }: Readonly<GlassMenuProps>) {
  return (
    <Menu>
      <MenuTrigger disabled={disabled} nativeButton={trigger !== undefined} render={trigger ?? <Button size="sm" />}>
        {children}
      </MenuTrigger>
      <MenuContent>
        {items.map(({ label, variant, href, onSelect }) => (
          <MenuItem key={label} variant={variant} onClick={onSelect} render={href ? <a href={href} /> : undefined}>
            {label}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}
