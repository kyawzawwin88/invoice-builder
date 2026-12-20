"use client";

import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";
import { GlassButton } from "./glass-button";
import { GlassSurface } from "./glass-surface";

export interface GlassDrawerProps {
  open: boolean;
  /** Called for Escape, the close button and a click on the backdrop. */
  onClose: () => void;
  /** Visible title; it names the dialog. */
  title: string;
  children: ReactNode;
}

const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

function focusable(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE));
}

/** Keeps Tab and Shift+Tab inside `root`, wrapping at either end. */
function trapTab(event: KeyboardEvent, root: HTMLElement) {
  const items = focusable(root);
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (!root.contains(active)) {
    event.preventDefault();
    first?.focus();
  } else if (event.shiftKey && active === first) {
    event.preventDefault();
    last?.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first?.focus();
  }
}

/** Moves focus into the drawer when it opens and returns it to the opener when it closes. */
function useDrawerFocus(
  open: boolean,
  dialog: RefObject<HTMLDivElement | null>,
  body: RefObject<HTMLDivElement | null>,
) {
  useEffect(() => {
    if (!open) {
      return;
    }
    const opener = document.activeElement;
    const target = dialog.current as HTMLElement;
    (focusable(body.current as HTMLElement)[0] ?? focusable(target)[0])?.focus();
    return () => {
      if (opener instanceof HTMLElement) {
        opener.focus();
      }
    };
  }, [open, dialog, body]);
}

/** Closes on Escape and traps Tab; `onClose` is read through a ref so it may change every render. */
function useDrawerKeys(
  open: boolean,
  onClose: () => void,
  dialog: RefObject<HTMLDivElement | null>,
) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (!open) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        close.current();
      } else if (event.key === "Tab") {
        trapTab(event, dialog.current as HTMLElement);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, dialog]);
}

/**
 * Liquid glass Drawer: a modal dialog that slides in from the inline-end edge. `@liqui-design/glass`
 * has no Drawer export, so it is built on GlassSurface. Focus moves into the drawer and stays there,
 * Escape and the close button close it, and focus returns to the element that opened it.
 * Render it beside, not inside, a form so the drawer's own forms never nest.
 */
export function GlassDrawer({ open, onClose, title, children }: Readonly<GlassDrawerProps>) {
  const titleId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);

  useDrawerFocus(open, dialog, body);
  useDrawerKeys(open, onClose, dialog);

  if (!open) {
    return null;
  }
  return (
    <div className="ib-drawer">
      <div className="ib-drawer__backdrop" aria-hidden="true" onClick={onClose} />
      <GlassSurface className="ib-drawer__panel" contentClassName="ib-drawer__panel-content">
        <div
          ref={dialog}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="ib-drawer__dialog"
        >
          <header className="ib-drawer__header">
            <h2 id={titleId} className="ib-drawer__title">
              {title}
            </h2>
            <GlassButton type="button" onClick={onClose}>
              Close
            </GlassButton>
          </header>
          <div ref={body} className="ib-drawer__body">
            {children}
          </div>
        </div>
      </GlassSurface>
    </div>
  );
}
