"use client";

import { startTransition } from "react";
import { APP_LIST, type AppId } from "./catalog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./liqui/select";

const ITEMS = APP_LIST.map((app) => ({ value: app.id, label: app.name }));

export interface AppSwitcherProps {
  appId?: AppId;
  /** Server action receiving the chosen app as the `appId` form field. */
  action: (formData: FormData) => Promise<void>;
}

/** Left-nav app picker: the default liqui Select, submitting the choice to the server action. */
export function AppSwitcher({ appId, action }: Readonly<AppSwitcherProps>) {
  function select(next: AppId | null) {
    if (!next || next === appId) return;
    const formData = new FormData();
    formData.set("appId", next);
    startTransition(() => action(formData));
  }

  return (
    <Select items={ITEMS} value={appId ?? null} onValueChange={select}>
      <SelectTrigger aria-label="Switch app" className="w-full">
        <SelectValue placeholder="Choose app" />
      </SelectTrigger>
      <SelectContent>
        {ITEMS.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
