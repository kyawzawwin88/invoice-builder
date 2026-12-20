"use client";

import { Combobox } from "@base-ui/react/combobox";
import { startTransition } from "react";
import { APP_LIST, type AppId } from "./catalog";
import { GlassSurface } from "./glass-surface";

type AppEntry = (typeof APP_LIST)[number];

export interface AppSwitcherProps {
  appId?: AppId;
  /** Server action receiving the chosen app as the `appId` form field. */
  action: (formData: FormData) => Promise<void>;
}

/** Left-nav app picker: a filterable glass Combobox that submits the choice to the server action. */
export function AppSwitcher({ appId, action }: Readonly<AppSwitcherProps>) {
  const current = APP_LIST.find((app) => app.id === appId) ?? null;

  function select(app: AppEntry | null) {
    if (!app || app.id === appId) return;
    const formData = new FormData();
    formData.set("appId", app.id);
    startTransition(() => action(formData));
  }

  return (
    <Combobox.Root
      items={APP_LIST}
      value={current}
      onValueChange={select}
      itemToStringLabel={(app: AppEntry) => app.name}
      isItemEqualToValue={(a: AppEntry, b: AppEntry) => a.id === b.id}
    >
      <Combobox.Input className="ib-switcher-input" placeholder="Choose app" aria-label="Switch app" />
      <Combobox.Portal>
        <Combobox.Positioner sideOffset={4} className="ib-switcher-positioner">
          <Combobox.Popup className="ib-switcher-popup">
            <GlassSurface className="ib-switcher-glass">
              <Combobox.Empty className="ib-switcher-empty">No matching apps</Combobox.Empty>
              <Combobox.List className="ib-switcher-list" aria-label="Invoice Builder apps">
                {(app: AppEntry) => (
                  <Combobox.Item key={app.id} value={app} className="ib-switcher-item">
                    {app.name}
                  </Combobox.Item>
                )}
              </Combobox.List>
            </GlassSurface>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
