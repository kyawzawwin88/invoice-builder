"use client";

import { useMessages } from "./i18n/client";
import { SHELL_MESSAGES } from "./messages/shell";

/** The first stop of the keyboard, on every page. */
export function SkipLink() {
  const t = useMessages(SHELL_MESSAGES);
  return (
    <a className="ib-skip-link" href="#main">
      {t("skip")}
    </a>
  );
}
