"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { GlassSurface } from "./glass-surface";

export interface GlassTabItem {
  /** Stable id, unique within the tab set; it builds the tab and panel element ids. */
  id: string;
  label: string;
  /** Stays mounted while the tab is inactive, so form fields in it still submit. */
  content: ReactNode;
}

export interface GlassTabsProps {
  /** Accessible name of the tab list. */
  label: string;
  items: readonly GlassTabItem[];
  /** The tab selected first; the first tab when absent or unknown. */
  defaultTab?: string;
}

/** Index to move to for a roving-focus key, or -1 when the key is not a tab navigation key. */
function targetIndex(key: string, current: number, count: number) {
  const moves: Record<string, number> = {
    ArrowRight: (current + 1) % count,
    ArrowLeft: (current - 1 + count) % count,
    Home: 0,
    End: count - 1,
  };
  return moves[key] ?? -1;
}

/**
 * Liquid glass Tabs following the WAI-ARIA tabs pattern: a glass tab list with roving tabindex
 * (Left, Right, Home, End), and one panel per tab. Inactive panels stay mounted and are hidden with
 * the `hidden` attribute. `@liqui-design/glass` has no Tabs export, so this is built on GlassSurface.
 */
export function GlassTabs({ label, items, defaultTab }: Readonly<GlassTabsProps>) {
  const base = useId();
  const initial = items.findIndex((item) => item.id === defaultTab);
  const [selected, setSelected] = useState(Math.max(initial, 0));
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = targetIndex(event.key, index, items.length);
    if (next < 0) {
      return;
    }
    event.preventDefault();
    setSelected(next);
    tabs.current[next]?.focus();
  }

  return (
    <div className="ib-tabs">
      <GlassSurface tone="clear" radius={26} className="ib-tabs__surface" contentClassName="ib-tabs__surface-content">
        <div role="tablist" aria-label={label} className="ib-tabs__list">
          {items.map((item, index) => (
            <button
              key={item.id}
              ref={(node) => {
                tabs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`${base}-tab-${item.id}`}
              aria-selected={index === selected}
              aria-controls={`${base}-panel-${item.id}`}
              tabIndex={index === selected ? 0 : -1}
              className="ib-tabs__tab"
              onClick={() => setSelected(index)}
              onKeyDown={(event) => onKeyDown(event, index)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </GlassSurface>
      {items.map((item, index) => (
        <div
          key={item.id}
          role="tabpanel"
          id={`${base}-panel-${item.id}`}
          aria-labelledby={`${base}-tab-${item.id}`}
          hidden={index !== selected}
          className="ib-tabs__panel"
        >
          {item.content}
        </div>
      ))}
    </div>
  );
}
