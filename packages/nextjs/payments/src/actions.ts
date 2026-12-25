import { translator, type Term } from "@invoice-builder/nextjs-app-shell/i18n";
import { getLanguage } from "@invoice-builder/nextjs-app-shell/i18n/server";
import { createAuth } from "@invoice-builder/nextjs-auth";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import { PAYMENT_ERRORS, type PaymentErrorKey } from "./messages/errors";
import { SETUP_MESSAGES } from "./messages/setup";
import type { PaymentsService } from "./service";
import { readSetupFields, type SetupErrors, type SetupFields } from "./validation";

/** The errors in the user's language. */
type ShownSetupErrors = { [K in keyof SetupErrors]: string };

export type AutopayFormState = { saved?: true; errors?: ShownSetupErrors; values: Pick<SetupFields, "setupToken"> } | undefined;

/** The provider's setup token once the client started a setup, or why it could not start. */
export type SetupFormState = { setupToken?: string; error?: string } | undefined;

/** Gets the app's payments service; the actions never know which app they serve. */
export type GetPaymentsService = () => Promise<PaymentsService>;

/**
 * Plain functions, not server actions: each app re-exports them from its own `"use server"`
 * module so Next.js sees them as actions of that app.
 */
export function createPaymentsActions(getService: GetPaymentsService, term: Term = "customer") {
  const auth = createAuth();

  const errorText = async () => translator(PAYMENT_ERRORS, { language: await getLanguage(), term });
  const shown = async (errors: SetupErrors): Promise<ShownSetupErrors> => {
    const t = await errorText();
    const entries = Object.entries(errors) as [keyof SetupErrors, PaymentErrorKey][];
    return Object.fromEntries(entries.map(([field, key]) => [field, t(key)]));
  };

  async function enableAutopay(
    customerId: string,
    _state: AutopayFormState,
    formData: FormData,
  ): Promise<AutopayFormState> {
    const user = await auth.requireSession();
    const fields = readSetupFields(formData);
    const consentText = translator(SETUP_MESSAGES, { language: await getLanguage(), term })("consent");
    const result = await (await getService()).enable(user.userId, customerId, fields, consentText);
    const values = { setupToken: fields.setupToken };
    if (result.ok) {
      refresh();
      return { saved: true, values };
    }
    if ("notFound" in result) {
      notFound();
    }
    return { errors: await shown(result.errors), values };
  }

  async function beginSetup(customerId: string): Promise<SetupFormState> {
    const user = await auth.requireSession();
    const result = await (await getService()).beginSetup(user.userId, customerId);
    if (result.ok) {
      return { setupToken: result.setupToken };
    }
    if ("notFound" in result) {
      notFound();
    }
    return { error: (await errorText())(result.error) };
  }

  async function disableAutopay(customerId: string): Promise<void> {
    const user = await auth.requireSession();
    if (!(await (await getService()).disable(user.userId, customerId))) {
      notFound();
    }
    refresh();
  }

  /** Turns autopay on again with the method, and the consent, that are already saved. */
  async function resumeAutopay(customerId: string): Promise<void> {
    const user = await auth.requireSession();
    if (!(await (await getService()).resume(user.userId, customerId))) {
      notFound();
    }
    refresh();
  }

  return { beginSetup, enableAutopay, resumeAutopay, disableAutopay };
}

export type PaymentsActions = ReturnType<typeof createPaymentsActions>;
