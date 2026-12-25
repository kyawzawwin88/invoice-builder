"use client";

import { Toast, type GlassMenuItem } from "@invoice-builder/nextjs-app-shell";
import { useState, useTransition } from "react";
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

  function change({ id, title, paused }: ScheduleItem) {
    setError(undefined);
    setTarget({ id, label: paused ? "Resuming…" : "Pausing…" });
    const failed = `“${title}” was not ${paused ? "resumed" : "paused"}`;
    startTransition(async () => {
      try {
        const result = await setPaused(id, !paused);
        if (result.error) {
          setError(`${failed}: ${result.error}`);
        }
      } catch {
        setError(`${failed}. Try again.`);
      }
    });
  }

  return {
    actions: (item: ScheduleItem): GlassMenuItem[] =>
      pending ? [] : [{ label: item.paused ? "Resume" : "Pause", onSelect: () => change(item) }],
    /** What the row's badge says while its request runs. */
    pendingLabel: (id: string) => (pending && target?.id === id ? target.label : undefined),
    toast: error ? (
      <Toast tone="error" onDismiss={() => setError(undefined)}>
        {error}
      </Toast>
    ) : null,
  };
}
