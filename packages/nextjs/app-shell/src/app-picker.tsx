"use client";

import { useFormStatus } from "react-dom";
import { APP_LIST, type AppId } from "./catalog";
import { Spinner } from "./spinner";

export interface AppPickerProps {
  appId?: AppId;
  /** Server action receiving the chosen app as the `appId` form field. */
  action: (formData: FormData) => Promise<void>;
}

/** The status line and tiles, inside the form so they can follow its submission. */
function AppTiles() {
  const { pending, data } = useFormStatus();
  const chosen = APP_LIST.find((app) => app.id === data?.get("appId"));

  return (
    <>
      {/* Always mounted, so assistive technology announces the text when it appears. */}
      <p role="status" className="ib-app-status">
        {chosen ? `Opening ${chosen.name}…` : null}
      </p>
      <ul className="ib-app-grid">
        {APP_LIST.map((app) => (
          <li key={app.id}>
            <button
              type="submit"
              name="appId"
              value={app.id}
              className="ib-card ib-app-tile"
              disabled={pending}
              aria-busy={app === chosen || undefined}
            >
              <span className="ib-app-tile-name">{app.name}</span>
              <span className="ib-app-tile-desc">{app.useCase}</span>
              {app === chosen ? <Spinner /> : null}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Full-page choice shown to a signed-in user who has not selected an app yet. */
export function AppSelection({ action }: Readonly<AppPickerProps>) {
  return (
    <form action={action} aria-labelledby="select-app-title" className="ib-app-selection">
      <h1 id="select-app-title">Choose your app</h1>
      <AppTiles />
    </form>
  );
}
