"use client";

import { useMessages } from "./i18n/client";
import { APP_PICKER_MESSAGES } from "./messages/app-picker";
import { APP_NAMES, APP_USE_CASES } from "./messages/apps";
import { APP_LIST, type AppId } from "./catalog";

export interface AppPickerProps {
  appId?: AppId;
  /** Server action receiving the chosen app as the `appId` form field. */
  action: (formData: FormData) => Promise<void>;
}

/** Full-page choice shown to a signed-in user who has not selected an app yet. */
export function AppSelection({ action }: Readonly<AppPickerProps>) {
  const t = useMessages(APP_PICKER_MESSAGES);
  const name = useMessages(APP_NAMES);
  const describe = useMessages(APP_USE_CASES);
  return (
    <form action={action} aria-labelledby="select-app-title" className="ib-app-selection">
      <h1 id="select-app-title">{t("title")}</h1>
      <ul className="ib-app-grid">
        {APP_LIST.map((app) => (
          <li key={app.id}>
            <button type="submit" name="appId" value={app.id} className="ib-card ib-app-tile">
              <span className="ib-app-tile-name">{name(app.id)}</span>
              <span className="ib-app-tile-desc">{describe(app.id)}</span>
            </button>
          </li>
        ))}
      </ul>
    </form>
  );
}
