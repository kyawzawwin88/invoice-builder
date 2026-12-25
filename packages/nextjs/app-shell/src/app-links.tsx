"use client";

import { APP_LIST, type AppId } from "./catalog";
import { GlassButton } from "./glass-button";
import { useMessages } from "./i18n/client";
import { APP_NAMES } from "./messages/apps";
import { SHELL_MESSAGES } from "./messages/shell";

/** A link to every app, for a page with no signed-in app switcher. */
export function AppLinks({ appId }: Readonly<{ appId: AppId }>) {
  const t = useMessages(SHELL_MESSAGES);
  const name = useMessages(APP_NAMES);
  return (
    <nav aria-label={t("apps")}>
      <ul className="ib-nav-list">
        {APP_LIST.map((app) => (
          <li key={app.id}>
            <GlassButton block href={app.url} current={app.id === appId}>
              {name(app.id)}
            </GlassButton>
          </li>
        ))}
      </ul>
    </nav>
  );
}
