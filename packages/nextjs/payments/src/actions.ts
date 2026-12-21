import { createAuth } from "@invoice-builder/nextjs-auth";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import type { PaymentsService } from "./service";
import { readSetupFields, type SetupErrors, type SetupFields } from "./validation";

export type AutopayFormState = { saved?: true; errors?: SetupErrors; values: Pick<SetupFields, "setupToken"> } | undefined;

/** The provider's setup token once the client started a setup, or why it could not start. */
export type SetupFormState = { setupToken?: string; error?: string } | undefined;

/** Gets the app's payments service; the actions never know which app they serve. */
export type GetPaymentsService = () => Promise<PaymentsService>;

/**
 * Plain functions, not server actions: each app re-exports them from its own `"use server"`
 * module so Next.js sees them as actions of that app.
 */
export function createPaymentsActions(getService: GetPaymentsService) {
  const auth = createAuth();

  async function enableAutopay(
    customerId: string,
    _state: AutopayFormState,
    formData: FormData,
  ): Promise<AutopayFormState> {
    const user = await auth.requireSession();
    const fields = readSetupFields(formData);
    const result = await (await getService()).enable(user.userId, customerId, fields);
    const values = { setupToken: fields.setupToken };
    if (result.ok) {
      refresh();
      return { saved: true, values };
    }
    if ("notFound" in result) {
      notFound();
    }
    return { errors: result.errors, values };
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
    return { error: result.error };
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
