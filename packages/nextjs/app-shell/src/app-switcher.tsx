"use client";

import { Select } from "@base-ui/react/select";
import { startTransition } from "react";
import { APP_LIST, type AppId } from "./catalog";
import { GlassSurface } from "./glass-surface";

const ITEMS = APP_LIST.map((app) => ({ value: app.id, label: app.name }));

export interface AppSwitcherProps {
  appId?: AppId;
  /** Server action receiving the chosen app as the `appId` form field. */
  action: (formData: FormData) => Promise<void>;
}

/** Left-nav app picker: a liquid glass Select (glass trigger and popup) that submits the choice to the server action. */
export function AppSwitcher({ appId, action }: Readonly<AppSwitcherProps>) {
  function select(next: AppId | null) {
    if (!next || next === appId) return;
    const formData = new FormData();
    formData.set("appId", next);
    startTransition(() => action(formData));
  }

  return (
    <Select.Root
      items={ITEMS}
      value={appId ?? null}
      onValueChange={select}
    >
      <GlassSurface tone="clear" className="ib-switcher-trigger-glass" contentClassName="ib-switcher-trigger-content" radius={10}>
        <Select.Trigger className="ib-switcher-trigger" aria-label="Switch app">
          <Select.Value className="ib-switcher-value" placeholder="Choose app" />
          <Select.Icon className="ib-switcher-icon" aria-hidden="true">
            ▾
          </Select.Icon>
        </Select.Trigger>
      </GlassSurface>
      <Select.Portal>
        <Select.Positioner sideOffset={4} alignItemWithTrigger={false} className="ib-switcher-positioner">
          <Select.Popup className="ib-switcher-popup">
            <GlassSurface tone="clear" className="ib-switcher-glass">
              <Select.List className="ib-switcher-list" aria-label="Invoice Builder apps">
                {ITEMS.map((item) => (
                  <Select.Item key={item.value} value={item.value} className="ib-switcher-item">
                    <Select.ItemText>{item.label}</Select.ItemText>
                  </Select.Item>
                ))}
              </Select.List>
            </GlassSurface>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}
