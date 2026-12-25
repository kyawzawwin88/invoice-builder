"use client";

import { ConfirmSubmitButton, GlassTextarea } from "@invoice-builder/nextjs-app-shell";
import { useActionState, useState } from "react";
import type { VoidState } from "./void-action";
import { MAX_VOID_REASON_LENGTH } from "./void-rules";

const MESSAGES = {
  draft: "The invoice was not voided because it has not been issued.",
  void: "The invoice was already void, so nothing was changed.",
  paid: "The invoice was not voided because it is paid.",
  "has-payments": "The invoice was not voided because a payment is recorded on it.",
  failed: "The invoice could not be voided. Reload the page and try again.",
};

interface VoidInvoiceProps {
  action: (state: VoidState, formData: FormData) => Promise<VoidState>;
  voidable: boolean;
}

function ReasonField({ error }: Readonly<{ error?: string }>) {
  // Held here so a refusal keeps what was entered.
  const [reason, setReason] = useState("");
  return (
    <div>
      <label htmlFor="void-reason">Reason for voiding</label>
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
          {error}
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
  if (!voidable && !state) {
    return null;
  }
  return (
    <section className="ib-card ib-panel" aria-labelledby="void-invoice">
      <div className="ib-panel__head">
        <h2 id="void-invoice">Void invoice</h2>
      </div>
      {state && "refused" in state ? <p role="alert">{MESSAGES[state.refused]}</p> : null}
      {voidable ? (
        <form action={formAction}>
          <ReasonField error={state && "error" in state ? state.error : undefined} />
          <ConfirmSubmitButton
            variant="danger"
            disabled={pending}
            confirmation={{
              title: "Void invoice?",
              description: "The invoice keeps its number and history but can no longer be paid. This cannot be undone.",
              confirmLabel: "Void",
              tone: "danger",
            }}
          >
            Void invoice
          </ConfirmSubmitButton>
        </form>
      ) : null}
    </section>
  );
}
