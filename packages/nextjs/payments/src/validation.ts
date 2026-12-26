import type { PaymentErrorKey } from "./messages/errors";
import { SETUP_TOKEN } from "./provider";

export interface SetupFields {
  setupToken: string;
  /** The raw checkbox value; only an explicit tick counts. */
  consent: string;
}

export type SetupErrors = { setupToken?: PaymentErrorKey; consent?: PaymentErrorKey };

/** The English wording for a customer; the user agrees to, and the record keeps, the wording their app shows. */
export const CONSENT_TEXT =
  "I agree that this payment method is charged automatically when a recurring invoice for this customer falls due.";

export function validateSetup(
  fields: SetupFields,
): { ok: true; setupToken: string } | { ok: false; errors: SetupErrors } {
  const errors: SetupErrors = {};
  const setupToken = fields.setupToken.trim();
  if (!SETUP_TOKEN.test(setupToken)) {
    errors.setupToken = "setupTokenMissing";
  }
  if (fields.consent !== "on") {
    errors.consent = "consentRequired";
  }
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, setupToken };
}

export function readSetupFields(formData: FormData): SetupFields {
  const read = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : "";
  };
  return { setupToken: read("setupToken"), consent: read("consent") };
}
