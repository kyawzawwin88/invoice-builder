"use client";

import { ConfirmSubmitButton } from "@invoice-builder/nextjs-app-shell";
import { useActionState } from "react";
import type { IssueState } from "./actions";

interface IssueInvoiceProps {
  action: () => Promise<IssueState>;
  /** Whether the stored invoice is a draft with nothing outstanding. */
  ready: boolean;
}

/** Why nothing was issued, in the words of the page as it stands after the refusal. */
function refusalMessage(refused: NonNullable<IssueState>["refused"], ready: boolean) {
  if (refused === "not-draft") {
    return "The invoice was not issued because it is no longer a draft.";
  }
  if (refused === "incomplete" && !ready) {
    return "The invoice was not issued. Fix what is listed under Before you can issue.";
  }
  return "The invoice could not be issued. Reload the page and try again.";
}

/**
 * The detail page's issue step. Keep it mounted on every invoice: a refusal is still shown when the
 * refreshed page no longer offers the action.
 */
export function IssueInvoice({ action, ready }: Readonly<IssueInvoiceProps>) {
  const [state, formAction, pending] = useActionState<IssueState>(() => action(), undefined);
  if (!ready && !state) {
    return null;
  }
  return (
    <form action={formAction} className="ib-detail-actions">
      {state ? <p role="alert">{refusalMessage(state.refused, ready)}</p> : null}
      {ready ? (
        <ConfirmSubmitButton
          disabled={pending}
          confirmation={{
            title: "Issue invoice?",
            description: "The saved draft gets an invoice number and a due date. This cannot be undone.",
            confirmLabel: "Issue",
          }}
        >
          Issue invoice
        </ConfirmSubmitButton>
      ) : null}
    </form>
  );
}
