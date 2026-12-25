"use client";

import { ConfirmSubmitButton } from "@invoice-builder/nextjs-app-shell";
import { useActionState } from "react";
import type { IssueState } from "./actions";
import { useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { ISSUE_MESSAGES } from "./messages/steps";

interface IssueInvoiceProps {
  action: () => Promise<IssueState>;
  /** Whether the stored invoice is a draft with nothing outstanding. */
  ready: boolean;
}

/** Why nothing was issued, in the words of the page as it stands after the refusal. */
function refusalKey(refused: NonNullable<IssueState>["refused"], ready: boolean) {
  if (refused === "not-draft") {
    return "notDraft";
  }
  if (refused === "incomplete" && !ready) {
    return "incomplete";
  }
  return "failed";
}

/**
 * The detail page's issue step. Keep it mounted on every invoice: a refusal is still shown when the
 * refreshed page no longer offers the action.
 */
export function IssueInvoice({ action, ready }: Readonly<IssueInvoiceProps>) {
  const [state, formAction, pending] = useActionState<IssueState>(() => action(), undefined);
  const t = useMessages(ISSUE_MESSAGES);
  if (!ready && !state) {
    return null;
  }
  return (
    <form action={formAction} className="ib-detail-actions">
      {state ? <p role="alert">{t(refusalKey(state.refused, ready))}</p> : null}
      {ready ? (
        <ConfirmSubmitButton
          disabled={pending}
          confirmation={{
            title: t("question"),
            description: t("warning"),
            confirmLabel: t("confirm"),
          }}
        >
          {t("title")}
        </ConfirmSubmitButton>
      ) : null}
    </form>
  );
}
