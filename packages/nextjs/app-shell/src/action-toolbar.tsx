import { Toolbar } from "@base-ui/react/toolbar";
import type { ComponentProps, ReactNode } from "react";

export interface ActionToolbarProps {
  /** Accessible name of the toolbar, for example the list title. */
  label: string;
  /** `ToolbarLink` items. Arrow keys, Home and End move focus between them. */
  children: ReactNode;
}

/** Liquid glass toolbar for a data table's action links (DESIGN.md, list tables). Built on the Base UI Toolbar because the glass library has none. */
export function ActionToolbar({ label, children }: Readonly<ActionToolbarProps>) {
  return (
    <Toolbar.Root className="ib-action-toolbar" aria-label={label}>
      {children}
    </Toolbar.Root>
  );
}

/** One action link inside an `ActionToolbar`. Pass `render={<Link href="…" />}` for a router link. */
export function ToolbarLink(props: Readonly<ComponentProps<typeof Toolbar.Link>>) {
  return <Toolbar.Link className="ib-action-toolbar__link" {...props} />;
}

/** One action button inside an `ActionToolbar`, for an action that runs here instead of opening a page. */
export function ToolbarButton(props: Readonly<ComponentProps<typeof Toolbar.Button>>) {
  return <Toolbar.Button className="ib-action-toolbar__link" {...props} />;
}
