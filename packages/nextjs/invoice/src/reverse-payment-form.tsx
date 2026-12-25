"use client";

import { ConfirmSubmitButton, GlassInput } from "@invoice-builder/nextjs-app-shell";
import { useId, useState } from "react";
import type { Payment } from "./payment-store";
import { MAX_REVERSAL_REASON_LENGTH, paymentKeyOf } from "./reversal-rules";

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
  return (
    <form action={formAction}>
      <input type="hidden" name="payment" value={paymentKeyOf(entry)} />
      <label htmlFor={id}>Reason for reversing {entry.reference}</label>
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
          {error}
        </p>
      ) : null}
      <ConfirmSubmitButton
        variant="danger"
        disabled={pending}
        aria-label={`Reverse payment ${entry.reference}`}
        confirmation={{
          title: `Reverse payment ${entry.reference}?`,
          description: "The payment and its reversal both stay in the history. This cannot be undone.",
          confirmLabel: "Reverse",
          tone: "danger",
        }}
      >
        Reverse
      </ConfirmSubmitButton>
    </form>
  );
}
