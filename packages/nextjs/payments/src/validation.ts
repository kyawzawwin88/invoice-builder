import { SETUP_TOKEN } from "./provider";

export interface SetupFields {
  setupToken: string;
  /** The raw checkbox value; only an explicit tick counts. */
  consent: string;
}

export type SetupErrors = { setupToken?: string; consent?: string };

/** The wording the user agrees to; it is stored with the consent record. */
export const CONSENT_TEXT =
  "I agree that this payment method is charged automatically when a recurring invoice for this customer falls due.";

export function validateSetup(
  fields: SetupFields,
): { ok: true; setupToken: string } | { ok: false; errors: SetupErrors } {
  const errors: SetupErrors = {};
  const setupToken = fields.setupToken.trim();
  if (!SETUP_TOKEN.test(setupToken)) {
    errors.setupToken = "Enter the payment method token the payment provider issued";
  }
  if (fields.consent !== "on") {
    errors.consent = "Agree to automatic charging to turn on autopay";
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
