"use client";

import { useMessages } from "./i18n/client";
import { LIST_DETAIL_MESSAGES } from "./messages/list-detail";
import { useSearchParams } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type RefObject } from "react";
import { useConfirm } from "./confirm-dialog";
import type { ListDetailProps } from "./list-detail-props";
import { ListPane } from "./list-pane";
import { RemovedToast, type RemoveQuestion } from "./removable-item";

export type { ListDetailProps };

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

type Pane = ReturnType<typeof useReveal>;

type ActionProps<T extends { id: string }> = Pick<
  ListDetailProps<T>,
  "tab" | "param" | "valuesOf" | "nameOf" | "removeQuestion" | "restore"
>;

/** Selecting and removing items, each asking first when it would lose something. */
function useListActions<T extends { id: string }>(props: ActionProps<T>, selected: T | undefined, pane: Pane) {
  const { tab, param, valuesOf, nameOf, removeQuestion, restore } = props;
  const { confirm, dialog } = useConfirm();
  const t = useMessages(LIST_DETAIL_MESSAGES);

  /** True when the form holds changes that leaving it would lose. */
  function isDirty() {
    return hasUnsavedChanges(pane.detail.current?.querySelector("form"), valuesOf(selected));
  }

  /** The question before a removal; it also says so when the open form has unsaved changes. */
  function removal(item: T): RemoveQuestion {
    const name = nameOf(item);
    const meaning = removeQuestion?.(item) ?? t(restore ? "canUndo" : "cannotUndo");
    return {
      title: t("removeTitle", { name }),
      description: isDirty() ? t("alsoDiscards", { meaning }) : meaning,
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
          title: t("discardTitle"),
          description: t("discardText"),
          confirmLabel: t("discard"),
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

/**
 * A list beside the form that edits its selected item: two columns on wide screens, list above form
 * on phones. Each item opens a menu with **Edit**, any `itemActions` and **Remove**. With nothing selected the form is blank and adds a new item.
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
