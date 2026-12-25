"use client";

import { ConfirmSubmitButton, GlassInput } from "@invoice-builder/nextjs-app-shell";
import { useId, useState } from "react";
import type { Payment } from "./payment-store";
import { MAX_REVERSAL_REASON_LENGTH, paymentKeyOf } from "./reversal-rules";
import { useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { REVERSE_MESSAGES } from "./messages/payments";
import { useMessageText } from "./use-message-text";

interface ReverseFormProps {
  entry: Payment;
  formAction: (formData: FormData) => void;
  pending: boolean;
  error?: string;
}

export function ReverseForm({ entry, formAction, pending, error }: Readonly<ReverseFormProps>) {
  // Held here so a refusal keeps what was entered.
  const [reason, setReason] = useState("");
  const id = useId();
  const t = useMessages(REVERSE_MESSAGES);
  const say = useMessageText();
  const { reference } = entry;
  return (
    <form action={formAction}>
      <input type="hidden" name="payment" value={paymentKeyOf(entry)} />
      <label htmlFor={id}>{t("reason", { reference })}</label>
      <GlassInput
        id={id}
        name="reason"
        type="text"
        autoComplete="off"
        required
        maxLength={MAX_REVERSAL_REASON_LENGTH}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        {...(error && { "aria-invalid": true, "aria-describedby": `${id}-error` })}
      />
      {error ? (
        <p id={`${id}-error`} role="alert">
          {say(error)}
        </p>
      ) : null}
      <ConfirmSubmitButton
        variant="danger"
        disabled={pending}
        aria-label={t("action", { reference })}
        confirmation={{
          title: t("question", { reference }),
          description: t("warning"),
          confirmLabel: t("reverse"),
          tone: "danger",
        }}
      >
        {t("reverse")}
      </ConfirmSubmitButton>
    </form>
  );
}
