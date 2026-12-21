"use client";

import { useSearchParams } from "next/navigation";
import { Fragment, useEffect, useRef, type ReactNode } from "react";
import { GlassButton } from "./glass-button";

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
  /** One row; it sits inside a button, so use phrasing content only. */
  renderItem: (item: T) => ReactNode;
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

function hasUnsavedChanges(form: HTMLFormElement | null | undefined, saved: Readonly<Record<string, string>>) {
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

/**
 * A list beside the form that edits its selected item: two columns on wide screens, list above form
 * on phones. With nothing selected the form is blank and adds a new item.
 */
export function ListDetail<T extends { id: string }>({
  tab,
  param,
  label,
  items,
  empty,
  newLabel,
  renderItem,
  titleOf,
  valuesOf,
  children,
}: Readonly<ListDetailProps<T>>) {
  const selectedId = useSearchParams().get(param);
  const selected = items.find((item) => item.id === selectedId);
  const detail = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const revealNext = useRef(false);

  /** On phones the form is below the list, so choosing an item moves there. */
  function reveal() {
    if (window.matchMedia(STACKED).matches) {
      heading.current?.focus({ preventScroll: true });
      detail.current?.scrollIntoView();
    }
  }

  // Wait for the chosen item's form: it can be taller than the last one.
  useEffect(() => {
    if (revealNext.current) {
      revealNext.current = false;
      reveal();
    }
  }, [selected?.id]);

  function select(id: string | undefined) {
    if (id === selected?.id) {
      reveal();
      return;
    }
    const dirty = hasUnsavedChanges(detail.current?.querySelector("form"), valuesOf(selected));
    if (dirty && !window.confirm("Discard your unsaved changes?")) {
      return;
    }
    revealNext.current = true;
    writeSelection(tab, param, id);
  }

  return (
    <div className="ib-list-detail">
      <div className="ib-list-detail-list">
        {items.length === 0 ? (
          <p>{empty}</p>
        ) : (
          <>
            <GlassButton type="button" onClick={() => select(undefined)}>
              {newLabel}
            </GlassButton>
            <ul aria-label={label}>
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="ib-list-detail-item"
                    aria-current={item === selected ? "true" : undefined}
                    onClick={() => select(item.id)}
                  >
                    {renderItem(item)}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div className="ib-list-detail-form" ref={detail}>
        <h3 ref={heading} tabIndex={-1}>
          {titleOf(selected)}
        </h3>
        <Fragment key={selected?.id}>{children(selected)}</Fragment>
      </div>
    </div>
  );
}
