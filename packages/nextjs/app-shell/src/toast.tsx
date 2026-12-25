"use client";

import { useMessages } from "./i18n/client";
import { TOAST_MESSAGES } from "./messages/toast";
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { GlassSurface } from "./glass-surface";

export interface ToastProps {
  /** `success` is announced politely (`role="status"`), `error` at once (`role="alert"`). */
  tone: "success" | "error";
  /** Called when the Toast times out or the user dismisses it; the owner then stops rendering it. */
  onDismiss: () => void;
  /** Milliseconds before it dismisses itself. Defaults to 6000. */
  duration?: number;
  /** One follow-up, such as **Undo**, shown before the Dismiss button. */
  action?: { label: string; onClick: () => void };
  children: ReactNode;
}

const subscribe = () => () => {};
const isClient = () => true;
/** The server has no `document` to portal into, so it renders nothing. */
const isServer = () => false;

const TONE_BAR = { success: "bg-[var(--lq-accent)]", error: "bg-[var(--lq-danger)]" } as const;

const TOAST_BUTTON =
  "rounded-full border-none bg-transparent outline-none hover:bg-[color-mix(in_srgb,var(--lq-highlight)_45%,transparent)] focus-visible:shadow-[inset_0_0_0_2px_var(--lq-accent)] motion-safe:transition-colors";

/**
 * A short message that confirms or reports the result of an action, on a glass surface at the bottom
 * end of the screen. It renders in a portal on `document.body`, so it sits outside any glass or toolbar of its owner. It dismisses itself after `duration` and has a Dismiss button. It has no motion
 * of its own, so it already follows reduced motion; the button's hover fade is switched off for it.
 */
export function Toast({ tone, onDismiss, duration = 6000, action, children }: Readonly<ToastProps>) {
  const t = useMessages(TOAST_MESSAGES);
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  }, [onDismiss]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const mounted = useSyncExternalStore(subscribe, isClient, isServer);
  useEffect(() => {
    timer.current = setTimeout(() => dismiss.current(), duration);
    return () => clearTimeout(timer.current);
  }, [duration]);
  if (!mounted) {
    return null;
  }
  return createPortal(
    <div className="fixed right-4 bottom-4 z-50 max-w-[min(24rem,calc(100vw-2rem))]">
      <GlassSurface radius={16} blur={1} refraction={70} bezel={15} contentClassName="flex items-stretch gap-3 pr-2">
        <div role={tone === "error" ? "alert" : "status"} className="flex flex-1 items-center gap-3 py-2.5 pl-3">
          <span aria-hidden="true" className={`w-1 self-stretch rounded-full ${TONE_BAR[tone]}`} />
          <span className="text-[13px] font-medium text-[var(--lq-text)]">{children}</span>
        </div>
        {action ? (
          <button
            type="button"
            onClick={() => {
              clearTimeout(timer.current);
              action.onClick();
            }}
            className={`my-auto h-7 shrink-0 px-2.5 text-[13px] font-semibold text-[var(--lq-text)] ${TOAST_BUTTON}`}
          >
            {action.label}
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => {
            clearTimeout(timer.current);
            onDismiss();
          }}
          aria-label={t("dismiss")}
          className={`my-auto size-7 shrink-0 text-[var(--lq-text-dim)] ${TOAST_BUTTON}`}
        >
          <span aria-hidden="true">×</span>
        </button>
      </GlassSurface>
    </div>,
    document.body,
  );
}
