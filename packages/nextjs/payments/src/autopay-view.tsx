"use client";

import { useActionState } from "react";
import type { AutopayFormState, SetupFormState } from "./actions";
import type { AutopayStatus } from "./service";
import { CONSENT_TEXT } from "./validation";
import { GlassButton } from "@invoice-builder/nextjs-app-shell";

interface AutopaySectionProps {
  status: AutopayStatus;
  setupAction: () => Promise<SetupFormState>;
  enableAction: (state: AutopayFormState, formData: FormData) => Promise<AutopayFormState>;
  disableAction: () => Promise<void>;
}

/**
 * Saved payment method and autopay. Step 1 asks the provider for a setup token; step 2 saves it
 * with explicit consent. Only the provider's token passes through here, never card details.
 */
export function AutopaySection({ status, setupAction, enableAction, disableAction }: Readonly<AutopaySectionProps>) {
  const [setup, setupFormAction, settingUp] = useActionState(setupAction, undefined);
  const [state, formAction, pending] = useActionState(enableAction, undefined);
  const errors = state?.errors ?? {};
  const token = setup?.setupToken ?? state?.values.setupToken ?? "";
  return (
    <section aria-labelledby="autopay">
      <h2 id="autopay">Autopay</h2>
      <p>
        {status.enabled
          ? "Autopay is on: recurring invoices for this customer are charged to the saved payment method."
          : "Autopay is off."}
      </p>
      {status.notices.length > 0 ? (
        <ul aria-label="Autopay problems">
          {status.notices.map((notice) => (
            <li key={notice} role="alert">
              {notice}
            </li>
          ))}
        </ul>
      ) : null}
      {status.enabled ? (
        <form action={disableAction}>
          <GlassButton type="submit">Turn off autopay</GlassButton>
        </form>
      ) : null}
      <form action={setupFormAction}>
        <GlassButton type="submit" disabled={settingUp}>
          Set up payment method
        </GlassButton>
        {setup?.error ? <p role="alert">{setup.error}</p> : null}
      </form>
      <form action={formAction} noValidate>
        <label htmlFor="autopay-setupToken">Payment method token from the payment provider</label>
        <input
          id="autopay-setupToken"
          name="setupToken"
          type="text"
          autoComplete="off"
          key={token}
          readOnly
          defaultValue={token}
          {...(errors.setupToken ? { "aria-invalid": true, "aria-describedby": "autopay-setupToken-error" } : {})}
        />
        {errors.setupToken ? (
          <p id="autopay-setupToken-error" role="alert">
            {errors.setupToken}
          </p>
        ) : null}
        <label htmlFor="autopay-consent">
          <input
            id="autopay-consent"
            name="consent"
            type="checkbox"
            {...(errors.consent ? { "aria-invalid": true, "aria-describedby": "autopay-consent-error" } : {})}
          />{" "}
          {CONSENT_TEXT}
        </label>
        {errors.consent ? (
          <p id="autopay-consent-error" role="alert">
            {errors.consent}
          </p>
        ) : null}
        <GlassButton type="submit" disabled={pending}>
          {status.hasMethod ? "Replace payment method" : "Save payment method and turn on autopay"}
        </GlassButton>
      </form>
    </section>
  );
}
