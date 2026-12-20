"use client";

import { useActionState } from "react";
import type { AutopayFormState } from "./actions";
import type { AutopayStatus } from "./service";
import { CONSENT_TEXT } from "./validation";

interface AutopaySectionProps {
  status: AutopayStatus;
  enableAction: (state: AutopayFormState, formData: FormData) => Promise<AutopayFormState>;
  disableAction: () => Promise<void>;
}

/** Saved payment method and autopay: a form that takes the provider's token and consent, and the off switch. */
export function AutopaySection({ status, enableAction, disableAction }: Readonly<AutopaySectionProps>) {
  const [state, formAction, pending] = useActionState(enableAction, undefined);
  const errors = state?.errors ?? {};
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
          <button type="submit">Turn off autopay</button>
        </form>
      ) : null}
      <form action={formAction} noValidate>
        <label htmlFor="autopay-setupToken">Payment method token from the payment provider</label>
        <input
          id="autopay-setupToken"
          name="setupToken"
          type="text"
          autoComplete="off"
          defaultValue={state?.values.setupToken ?? ""}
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
        <button type="submit" disabled={pending}>
          {status.hasMethod ? "Replace payment method" : "Save payment method and turn on autopay"}
        </button>
      </form>
    </section>
  );
}
