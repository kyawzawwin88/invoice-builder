import type { ComponentProps, ReactNode } from "react";
import { Toolbar, ToolbarLink as LiquiToolbarLink } from "./liqui/toolbar";

export { ToolbarButton } from "./liqui/toolbar";

export interface ActionToolbarProps {
  /** Accessible name of the toolbar, for example the list title. */
  label: string;
  /** `ToolbarLink` and `ToolbarButton` items. Arrow keys, Home and End move focus between them. */
  children: ReactNode;
}

/** The default liqui Toolbar for a data table's actions. */
export function ActionToolbar({ label, children }: Readonly<ActionToolbarProps>) {
  return <Toolbar aria-label={label}>{children}</Toolbar>;
}

export type ToolbarLinkProps = ComponentProps<typeof LiquiToolbarLink> & {
  /** The list's one primary action: the accent fill liqui gives a pressed toggle on a strip. */
  primary?: boolean;
};

/** One action link inside an `ActionToolbar`. Pass `render={<Link href="…" />}` for a router link. */
export function ToolbarLink({ primary, ...props }: Readonly<ToolbarLinkProps>) {
  return (
    <LiquiToolbarLink
      className={
        primary
          ? "bg-[var(--lq-accent)] text-white hover:not-data-disabled:bg-[color-mix(in_srgb,white_14%,var(--lq-accent))]"
          : undefined
      }
      {...props}
    />
  );
}
