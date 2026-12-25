"use client";

import { ConfirmSubmitButton, GlassTextarea } from "@invoice-builder/nextjs-app-shell";
import { useActionState, useState } from "react";
import type { VoidState } from "./void-action";
import { MAX_VOID_REASON_LENGTH } from "./void-rules";
import { useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { VOID_MESSAGES } from "./messages/steps";
import { useMessageText } from "./use-message-text";

interface VoidInvoiceProps {
  action: (state: VoidState, formData: FormData) => Promise<VoidState>;
  voidable: boolean;
}

function ReasonField({ error }: Readonly<{ error?: string }>) {
  // Held here so a refusal keeps what was entered.
  const [reason, setReason] = useState("");
  const t = useMessages(VOID_MESSAGES);
  const say = useMessageText();
  return (
    <div>
      <label htmlFor="void-reason">{t("reason")}</label>
      <GlassTextarea
        id="void-reason"
        name="reason"
        required
        maxLength={MAX_VOID_REASON_LENGTH}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        {...(error && { "aria-invalid": true, "aria-describedby": "void-reason-error" })}
      />
      {error ? (
        <p id="void-reason-error" role="alert">
          {say(error)}
        </p>
      ) : null}
    </div>
  );
}

/**
 * The detail page's void step. Keep it mounted on every invoice: a refusal is still shown when the
 * refreshed page no longer offers the action.
 */
export function VoidInvoice({ action, voidable }: Readonly<VoidInvoiceProps>) {
  const [state, formAction, pending] = useActionState<VoidState, FormData>(action, undefined);
  const t = useMessages(VOID_MESSAGES);
  if (!voidable && !state) {
    return null;
  }
  return (
    <section className="ib-card ib-panel" aria-labelledby="void-invoice">
      <div className="ib-panel__head">
        <h2 id="void-invoice">{t("title")}</h2>
      </div>
      {state && "refused" in state ? <p role="alert">{t(state.refused)}</p> : null}
      {voidable ? (
        <form action={formAction}>
          <ReasonField error={state && "error" in state ? state.error : undefined} />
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
        </form>
      ) : null}
    </section>
  );
}
