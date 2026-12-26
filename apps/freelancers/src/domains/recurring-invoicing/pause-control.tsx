"use client";

import { Toast, type GlassMenuItem } from "@invoice-builder/nextjs-app-shell";
import { translateStored } from "@invoice-builder/nextjs-app-shell/i18n";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { useState, useTransition } from "react";
import { RECURRING_ERRORS, RECURRING_MESSAGES } from "./messages";
import type { ScheduleItem } from "./schedule-form";

export type SetPaused = (scheduleId: string, paused: boolean) => Promise<{ error?: string }>;

/**
 * **Pause** and **Resume** for the rows of the list, one request at a time. The error is kept here rather than on the row,
 * because a schedule that no longer exists leaves the list.
 */
export function usePauseControl(setPaused: SetPaused) {
  const [target, setTarget] = useState<{ id: string; label: string }>();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const t = useMessages(RECURRING_MESSAGES);
  const { language } = useLocale();

  function change({ id, title, paused }: ScheduleItem) {
    setError(undefined);
    setTarget({ id, label: t(paused ? "resuming" : "pausing") });
    const failed = t(paused ? "notResumed" : "notPaused", { title });
    startTransition(async () => {
      try {
        const result = await setPaused(id, !paused);
        if (result.error) {
          setError(t("failedWhy", { failed, reason: translateStored(RECURRING_ERRORS, language, result.error) }));
        }
      } catch {
        setError(t("tryAgain", { failed }));
      }
    });
  }

  return {
    actions: (item: ScheduleItem): GlassMenuItem[] =>
      pending ? [] : [{ label: t(item.paused ? "resume" : "pause"), onSelect: () => change(item) }],
    /** What the row's badge says while its request runs. */
    pendingLabel: (id: string) => (pending && target?.id === id ? target.label : undefined),
    toast: error ? (
      <Toast tone="error" onDismiss={() => setError(undefined)}>
        {error}
      </Toast>
    ) : null,
  };
}
