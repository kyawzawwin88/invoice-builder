"use client";

import { useMessages } from "./i18n/client";
import { APP_PICKER_MESSAGES } from "./messages/app-picker";
import { APP_NAMES } from "./messages/apps";
import { startTransition } from "react";
import { APP_LIST, type AppId } from "./catalog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./liqui/select";

export interface AppSwitcherProps {
  appId?: AppId;
  /** Server action receiving the chosen app as the `appId` form field. */
  action: (formData: FormData) => Promise<void>;
}

/** Left-nav app picker: the default liqui Select, submitting the choice to the server action. */
export function AppSwitcher({ appId, action }: Readonly<AppSwitcherProps>) {
  const t = useMessages(APP_PICKER_MESSAGES);
  const name = useMessages(APP_NAMES);
  const items = APP_LIST.map((app) => ({ value: app.id, label: name(app.id) }));

  function select(next: AppId | null) {
    if (!next || next === appId) return;
    const formData = new FormData();
    formData.set("appId", next);
    startTransition(() => action(formData));
  }

  return (
    <Select items={items} value={appId ?? null} onValueChange={select}>
      <SelectTrigger aria-label={t("switchApp")} className="w-full">
        <SelectValue placeholder={t("placeholder")} />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
