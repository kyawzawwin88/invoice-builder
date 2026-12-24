"use client";

import { ConfirmSubmitButton } from "@invoice-builder/nextjs-app-shell";
import { useActionState } from "react";
import type { DeleteState } from "./actions";

interface DeleteInvoiceProps {
  action: () => Promise<DeleteState>;
  draft: boolean;
}

const MESSAGES = {
  "not-draft": "The invoice was not deleted because it is no longer a draft.",
  failed: "The invoice could not be deleted. Reload the page and try again.",
};

/**
 * The detail page's delete step. Keep it mounted on every invoice: a refusal is still shown when the
 * refreshed page no longer offers the action.
 */
export function DeleteInvoice({ action, draft }: Readonly<DeleteInvoiceProps>) {
  const [state, formAction, pending] = useActionState<DeleteState>(() => action(), undefined);
  if (!draft && !state) {
    return null;
  }
  return (
    <form action={formAction} className="ib-detail-actions">
      {state ? <p role="alert">{MESSAGES[state.refused]}</p> : null}
      {draft ? (
        <ConfirmSubmitButton
          variant="danger"
          disabled={pending}
          confirmation={{
            title: "Delete invoice?",
            description: "The draft is removed permanently. This cannot be undone.",
            confirmLabel: "Delete",
            tone: "danger",
          }}
        >
          Delete invoice
        </ConfirmSubmitButton>
      ) : null}
    </form>
  );
}
