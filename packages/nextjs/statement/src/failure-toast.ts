import { translator } from "@invoice-builder/nextjs-app-shell/i18n";
import { useLocale } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { useState } from "react";
import type { StatementActionState } from "./actions";
import { ACTION_MESSAGES } from "./messages/actions";
import { failureText } from "./messages/failures";
import type { StatementView } from "./service";

type Action = () => Promise<StatementActionState>;

/** A failure read from the stored statement. `id` changes when it is a different failure. */
interface StoredFailure {
  id: string;
  reason: string | undefined;
  text: string;
}

interface State {
  /** The stored failure last read, or null while the statement is not failed. */
  failure: StoredFailure | null;
  /** An action error that the stored state may still report a second time. */
  unconfirmed: string | null;
  toast: { key: number; text: string } | null;
  count: number;
}

const INITIAL: State = { failure: null, unconfirmed: null, toast: null, count: 0 };

/** How a failure reads on this page. */
type Describe = (reason: string) => string;

function useWording() {
  const locale = useLocale();
  const t = translator(ACTION_MESSAGES, locale);
  const describe: Describe = (reason) => failureText(reason, locale);
  const stored = (stage: string | undefined, reason: string) =>
    t(stage === "sending" ? "sendingFailed" : "generatingFailed", { reason: describe(reason) });
  return { describe, stored };
}

function storedFailure(view: StatementView | null, text: ReturnType<typeof useWording>["stored"]): StoredFailure | null {
  if (view?.status !== "failed") {
    return null;
  }
  const { id, requestedAt, failureStage, failureMessage } = view;
  return {
    id: [id, requestedAt.getTime(), failureStage, failureMessage].join("|"),
    reason: failureMessage,
    text: text(failureStage, failureMessage ?? ""),
  };
}

function show(state: State, text: string): State {
  const key = state.count + 1;
  return { ...state, count: key, toast: { key, text } };
}

/** The stored failure changed: a new one gets a Toast unless the action already reported it. */
function observe(state: State, failure: StoredFailure | null): State {
  const next = { ...state, failure, unconfirmed: null };
  if (!failure) {
    return next;
  }
  if (failure.reason !== state.unconfirmed) {
    return show(next, failure.text);
  }
  // Same failure: the Toast keeps its key and takes the stored wording, and stays closed if dismissed.
  return { ...next, toast: state.toast && { key: state.toast.key, text: failure.text } };
}

/**
 * An action settled with an error. It is already on screen only when the stored state reported the
 * same reason after the action started; a failure stored before that is an earlier attempt's. A new
 * Toast still takes the stored wording for the same reason, as a repeated send failure stores nothing new.
 */
function reject(state: State, error: string, idAtStart: string | null, describe: Describe): State {
  const { failure } = state;
  const stored = failure?.reason === error ? failure : null;
  if (stored && stored.id !== idAtStart) {
    return state;
  }
  return { ...show(state, stored?.text ?? describe(error)), unconfirmed: error };
}

/**
 * The one error Toast of the statement panel. A failure can arrive from an action result, from the
 * stored statement, or both in either order; `track` wraps an action so its result is counted here,
 * even when the button that started it is gone by then.
 */
export function useFailureToast(statement: StatementView | null) {
  const wording = useWording();
  const failure = storedFailure(statement, wording.stored);
  const id = failure?.id ?? null;
  const [state, setState] = useState(() => observe(INITIAL, failure));
  // Adjusted while rendering, so the Toast appears in the same commit as the failed status.
  if ((state.failure?.id ?? null) !== id) {
    setState(observe(state, failure));
  }

  const track =
    (action: Action): Action =>
    async () => {
      const result = await action();
      if (result) {
        setState((current) => reject(current, result.error, id, wording.describe));
      }
      return result;
    };

  const dismiss = () => setState((current) => ({ ...current, toast: null }));

  return { toast: state.toast, track, dismiss };
}
