"use client";

import { ConfirmSubmitButton } from "@invoice-builder/nextjs-app-shell";
import { useActionState } from "react";
import type { DeleteState } from "./actions";
import { useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { DELETE_MESSAGES } from "./messages/steps";

interface DeleteInvoiceProps {
  action: () => Promise<DeleteState>;
  draft: boolean;
}

/**
 * The detail page's delete step. Keep it mounted on every invoice: a refusal is still shown when the
 * refreshed page no longer offers the action.
 */
export function DeleteInvoice({ action, draft }: Readonly<DeleteInvoiceProps>) {
  const [state, formAction, pending] = useActionState<DeleteState>(() => action(), undefined);
  const t = useMessages(DELETE_MESSAGES);
  if (!draft && !state) {
    return null;
  }
  return (
    <form action={formAction} className="ib-detail-actions">
      {state ? <p role="alert">{t(state.refused)}</p> : null}
      {draft ? (
        <ConfirmSubmitButton
          variant="danger"
          disabled={pending}
          confirmation={{
            title: t("question"),
            description: t("warning"),
            confirmLabel: t("confirm"),
            tone: "danger",
          }}
        >
          {t("title")}
        </ConfirmSubmitButton>
      ) : null}
    </form>
  );
}
