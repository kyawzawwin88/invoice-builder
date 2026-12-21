"use client";

import { useSearchParams } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useConfirm } from "./confirm-dialog";
import { GlassButton } from "./glass-button";
import { RemovableItemMenu, RemovedToast, type RemoveQuestion } from "./removable-item";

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

/** Same width as the media query of `.ib-list-detail`. */
const STACKED = "(max-width: 767px)";

/** The server trims what it saves, and forms submit CRLF line breaks. */
const normalize = (value: string) => value.replace(/\r\n/g, "\n").trim();

/** True when the form holds something other than the saved values, given by field name. */
export function hasUnsavedChanges(form: HTMLFormElement | null | undefined, saved: Readonly<Record<string, string>>) {
  if (!form) {
    return false;
  }
  const entered = new FormData(form);
  return Object.entries(saved).some(([name, value]) => normalize(String(entered.get(name))) !== normalize(value));
}

/** Selects an item in the URL without a server request; Back returns to the previous selection. */
function writeSelection(tab: string, param: string, id: string | undefined) {
  const query = new URLSearchParams(window.location.search);
  // A notice such as `?contacts=refused` is named after its tab and is over once the user moves on.
  query.delete(tab);
  query.set("tab", tab);
  if (id === undefined) {
    query.delete(param);
  } else {
    query.set(param, id);
  }
  window.history.pushState(null, "", `?${query}`);
}

interface ItemListProps<T extends { id: string }>
  extends Pick<ListDetailProps<T>, "label" | "items" | "renderItem" | "removeAction"> {
  selected?: T;
  onEdit: (item: T) => void;
  onRemove: (item: T) => void;
  confirmation: (item: T) => RemoveQuestion;
  beforeRemove: () => void;
}

function ItemList<T extends { id: string }>({
  label,
  items,
  renderItem,
  removeAction,
  selected,
  onEdit,
  onRemove,
  confirmation,
  beforeRemove,
}: Readonly<ItemListProps<T>>) {
  return (
    <ul aria-label={label}>
      {items.map((item) => (
        <li key={item.id}>
          <RemovableItemMenu
            items={[{ label: "Edit", onSelect: () => onEdit(item) }]}
            removeAction={removeAction.bind(null, item.id)}
            onRemove={() => onRemove(item)}
            confirmation={() => confirmation(item)}
            beforeRemove={beforeRemove}
            trigger={
              <button
                type="button"
                className="ib-list-detail-item"
                aria-current={item === selected ? "true" : undefined}
              />
            }
          >
            {renderItem(item)}
          </RemovableItemMenu>
        </li>
      ))}
    </ul>
  );
}

/** On phones the form is below the list, so choosing an item moves there. */
function useReveal(selectedId: string | undefined) {
  const detail = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const revealNext = useRef(false);

  function reveal() {
    if (window.matchMedia(STACKED).matches) {
      heading.current?.focus({ preventScroll: true });
      detail.current?.scrollIntoView();
    }
  }

  function revealOnNextSelection() {
    revealNext.current = true;
  }

  // Wait for the chosen item's form: it can be taller than the last one.
  useEffect(() => {
    if (revealNext.current) {
      revealNext.current = false;
      reveal();
    }
  }, [selectedId]);

  return { detail, heading, reveal, revealOnNextSelection };
}

/** The item being removed, until it is gone from the list and its message is dismissed. */
function useRemoved<T extends { id: string }>(items: readonly T[], heading: RefObject<HTMLHeadingElement | null>) {
  const [target, setTarget] = useState<T>();
  const removed = target && !items.some((item) => item.id === target.id) ? target : undefined;

  // The removed item's button held the focus; keep keyboard users in this section.
  useEffect(() => {
    if (removed) {
      heading.current?.focus({ preventScroll: true });
    }
  }, [removed, heading]);

  return { removed, setTarget };
}

/**
 * A removal redirects to the page without a query. Next.js remounts a page whose query changes,
 * which would lose the open tab and the Undo message, so the query goes first.
 */
function clearQuery() {
  if (window.location.search) {
    window.history.replaceState(null, "", window.location.pathname);
  }
}

type Pane = ReturnType<typeof useReveal>;

type ActionProps<T extends { id: string }> = Pick<
  ListDetailProps<T>,
  "tab" | "param" | "valuesOf" | "nameOf" | "removeQuestion" | "restore"
>;

/** Selecting and removing items, each asking first when it would lose something. */
function useListActions<T extends { id: string }>(props: ActionProps<T>, selected: T | undefined, pane: Pane) {
  const { tab, param, valuesOf, nameOf, removeQuestion, restore } = props;
  const { confirm, dialog } = useConfirm();

  /** True when the form holds changes that leaving it would lose. */
  function isDirty() {
    return hasUnsavedChanges(pane.detail.current?.querySelector("form"), valuesOf(selected));
  }

  /** The question before a removal; it also says so when the open form has unsaved changes. */
  function removal(item: T): RemoveQuestion {
    const name = nameOf(item);
    const meaning = removeQuestion?.(item) ?? (restore ? "You can undo this right after." : "This cannot be undone.");
    return {
      title: `Remove ${name}?`,
      description: isDirty() ? `${meaning} Your unsaved changes will be discarded.` : meaning,
    };
  }

  function select(id: string | undefined) {
    if (id === selected?.id) {
      pane.reveal();
      return;
    }
    const open = () => {
      pane.revealOnNextSelection();
      writeSelection(tab, param, id);
    };
    if (isDirty()) {
      confirm(
        {
          title: "Discard unsaved changes?",
          description: "The changes in the form have not been saved.",
          confirmLabel: "Discard",
          tone: "danger",
        },
        open,
      );
    } else {
      open();
    }
  }

  return { select, removal, dialog };
}

type ListPaneProps<T extends { id: string }> = Pick<
  ListDetailProps<T>,
  "label" | "items" | "empty" | "newLabel" | "renderItem" | "removeAction"
> & {
  selected?: T;
  select: (id: string | undefined) => void;
  onRemove: (item: T) => void;
  confirmation: (item: T) => RemoveQuestion;
};

function ListPane<T extends { id: string }>({
  empty,
  newLabel,
  select,
  ...list
}: Readonly<ListPaneProps<T>>) {
  return (
    <div className="ib-list-detail-list">
      {list.items.length === 0 ? (
        <p>{empty}</p>
      ) : (
        <>
          <GlassButton type="button" onClick={() => select(undefined)}>
            {newLabel}
          </GlassButton>
          <ItemList {...list} onEdit={(item) => select(item.id)} beforeRemove={clearQuery} />
        </>
      )}
    </div>
  );
}

/**
 * A list beside the form that edits its selected item: two columns on wide screens, list above form
 * on phones. Each item opens a menu with **Edit** and **Remove**. With nothing selected the form is blank and adds a new item.
 */
export function ListDetail<T extends { id: string }>(props: Readonly<ListDetailProps<T>>) {
  const { param, items, nameOf, restore, titleOf, children } = props;
  const selectedId = useSearchParams().get(param);
  const selected = items.find((item) => item.id === selectedId);
  const pane = useReveal(selected?.id);
  const { detail, heading } = pane;
  const { removed, setTarget } = useRemoved(items, heading);
  const { select, removal, dialog } = useListActions(props, selected, pane);

  return (
    <div className="ib-list-detail">
      <ListPane {...props} selected={selected} select={select} onRemove={setTarget} confirmation={removal} />
      <div className="ib-list-detail-form" ref={detail}>
        <h3 ref={heading} tabIndex={-1}>
          {titleOf(selected)}
        </h3>
        <Fragment key={selected?.id}>{children(selected)}</Fragment>
      </div>
      {dialog}
      {removed ? (
        <RemovedToast
          key={removed.id}
          name={nameOf(removed)}
          restore={restore && (() => restore(removed))}
          onDone={() => setTarget(undefined)}
        />
      ) : null}
    </div>
  );
}
