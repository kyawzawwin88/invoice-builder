"use client";

import { GlassButton, GlassCheckbox, GlassInput } from "@invoice-builder/nextjs-app-shell";
import { useActionState, useEffect } from "react";
import type { AutopayFormState, SetupFormState } from "./actions";
import { CONSENT_TEXT } from "./validation";

export interface AutopaySetupFormProps {
  /** The provider's setup token, or why it could not start one; absent while it is asked for. */
  setup: SetupFormState;
  settingUp: boolean;
  onRetry: () => void;
  enableAction: (state: AutopayFormState, formData: FormData) => Promise<AutopayFormState>;
  onSaved: () => void;
}

/**
 * Saves the payment method behind the provider's token, with explicit consent. The token is read-only:
 * only the provider issues it, and card details never pass through here.
 */
export function AutopaySetupForm({ setup, settingUp, onRetry, enableAction, onSaved }: Readonly<AutopaySetupFormProps>) {
  const [state, formAction, pending] = useActionState(enableAction, undefined);
  const errors = state?.errors ?? {};
  const token = setup?.setupToken ?? "";

  useEffect(() => {
    if (state?.saved) {
      onSaved();
    }
  }, [state, onSaved]);

  return (
    <form action={formAction} noValidate>
      {setup?.error ? (
        <div role="alert">
          <p>{setup.error}</p>
          <GlassButton type="button" onClick={onRetry} disabled={settingUp}>
            Try again
          </GlassButton>
        </div>
      ) : null}
      <div>
        <label htmlFor="autopay-setupToken">Payment method token from the provider</label>
        <GlassInput
          id="autopay-setupToken"
          name="setupToken"
          type="text"
          autoComplete="off"
          key={token}
          readOnly
          placeholder={settingUp ? "Asking the provider…" : undefined}
          defaultValue={token}
          {...(errors.setupToken ? { "aria-invalid": true, "aria-describedby": "autopay-setupToken-error" } : {})}
        />
        {errors.setupToken ? (
          <p id="autopay-setupToken-error" role="alert">
            {errors.setupToken}
          </p>
        ) : null}
      </div>
      <div>
        <GlassCheckbox
          name="consent"
          {...(errors.consent ? { "aria-invalid": true, "aria-describedby": "autopay-consent-error" } : {})}
        >
          {CONSENT_TEXT}
        </GlassCheckbox>
        {errors.consent ? (
          <p id="autopay-consent-error" role="alert">
            {errors.consent}
          </p>
        ) : null}
      </div>
      <GlassButton type="submit" variant="neutral" disabled={pending || settingUp}>
        Save and turn on autopay
      </GlassButton>
    </form>
  );
}
