import { createAuth } from "@invoice-builder/nextjs-auth";
import { notFound, redirect } from "next/navigation";
import type { PaymentsService } from "./service";
import { readSetupFields, type SetupErrors, type SetupFields } from "./validation";

export type AutopayFormState = { errors?: SetupErrors; values: Pick<SetupFields, "setupToken"> } | undefined;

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
    if (result.ok) {
      redirect(`/customers/${customerId}`);
    }
    if ("notFound" in result) {
      notFound();
    }
    return { errors: result.errors, values: { setupToken: fields.setupToken } };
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
    redirect(`/customers/${customerId}`);
  }

  return { beginSetup, enableAutopay, disableAutopay };
}

export type PaymentsActions = ReturnType<typeof createPaymentsActions>;
