import type { ReactNode } from "react";
import type { GlassMenuItem } from "./glass-menu";

export interface ListDetailProps<T extends { id: string }> {
  /** Id of the page tab that holds this list; kept in `?tab=` so a refresh opens the same tab. */
  tab: string;
  /** Query parameter that holds the selected item's id, such as `contact`. */
  param: string;
  /** Accessible name of the list. */
  label: string;
  items: readonly T[];
  /** Shown instead of the list while there are no items. */
  empty: ReactNode;
  /** The button that goes back to a blank form. */
  newLabel: string;
  /** One row; it is a button that opens the item's menu, so use phrasing content only. */
  renderItem: (item: T) => ReactNode;
  /** What a row's menu offers between **Edit** and **Remove**. */
  itemActions?: (item: T) => readonly GlassMenuItem[];
  /** Removes an item; the page then renders without it, or with a notice when that was refused. */
  removeAction: (id: string) => Promise<void>;
  /** Adds a removed item again for Undo; resolves to the error when that fails. Without it there is no Undo. */
  restore?: (item: T) => Promise<string | undefined>;
  /** Says what a removal means, in the Alert Dialog that asks first; use it when there is no Undo. */
  removeQuestion?: (item: T) => string;
  /** Names an item in the message after its removal, such as `Contact Ann`. */
  nameOf: (item: T) => string;
  /** Heading above the form; the item is absent for a new one. */
  titleOf: (item?: T) => string;
  /** The saved form values by field name, used to notice unsaved changes. */
  valuesOf: (item?: T) => Readonly<Record<string, string>>;
  /** The form. It remounts when the selection changes. */
  children: (item?: T) => ReactNode;
}
