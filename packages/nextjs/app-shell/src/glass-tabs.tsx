"use client";

import { useState, type ReactNode } from "react";
import { Tabs, TabsIndicator, TabsList, TabsPanel, TabsTab } from "./liqui/tabs";

export interface GlassTabItem {
  /** Stable id, unique within the tab set. */
  id: string;
  label: string;
  /** Stays mounted while the tab is inactive, so form fields in it still submit. */
  content: ReactNode;
}

export interface GlassTabsProps {
  /** Accessible name of the tab list. */
  label: string;
  items: readonly GlassTabItem[];
  /** The tab selected first; the first tab when absent or unknown. Read once: later changes keep the open tab. */
  defaultTab?: string;
}

/** The default liqui Tabs. Arrow keys, Home and End select a tab, and every panel stays mounted. */
export function GlassTabs({ label, items, defaultTab }: Readonly<GlassTabsProps>) {
  const [initial] = useState(() => items.find((item) => item.id === defaultTab) ?? items[0]);
  return (
    <Tabs defaultValue={initial?.id}>
      <TabsList aria-label={label} activateOnFocus>
        {items.map((item) => (
          <TabsTab key={item.id} value={item.id}>
            {item.label}
          </TabsTab>
        ))}
        <TabsIndicator />
      </TabsList>
      {items.map((item) => (
        <TabsPanel key={item.id} value={item.id} keepMounted className="grid gap-6">
          {item.content}
        </TabsPanel>
      ))}
    </Tabs>
  );
}
