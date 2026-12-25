"use client";

import { GlassButton, GlassCheckbox, GlassInput } from "@invoice-builder/nextjs-app-shell";
import { useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { useActionState, useEffect } from "react";
import type { AutopayFormState, SetupFormState } from "./actions";
import { SETUP_MESSAGES } from "./messages/setup";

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
  const t = useMessages(SETUP_MESSAGES);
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
            {t("retry")}
          </GlassButton>
        </div>
      ) : null}
      <div>
        <label htmlFor="autopay-setupToken">{t("tokenLabel")}</label>
        <GlassInput
          id="autopay-setupToken"
          name="setupToken"
          type="text"
          autoComplete="off"
          key={token}
          readOnly
          placeholder={settingUp ? t("asking") : undefined}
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
          {t("consent")}
        </GlassCheckbox>
        {errors.consent ? (
          <p id="autopay-consent-error" role="alert">
            {errors.consent}
          </p>
        ) : null}
      </div>
      <GlassButton type="submit" variant="neutral" disabled={pending || settingUp}>
        {t("save")}
      </GlassButton>
    </form>
  );
}
