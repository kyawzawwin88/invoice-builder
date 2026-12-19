import { createAuth } from "@invoice-builder/nextjs-auth";
import { notFound, redirect } from "next/navigation";
import type { CustomerOption, CustomerService } from "./service";
import { EMPTY_VALUES, readConfirmed, readFields, type FieldErrors, type FieldValues } from "./validation";

/**
 * `values` echoes the submitted fields so the form keeps them; `saved` marks a successful edit;
 * `created` carries a customer added in place, without leaving the page.
 */
export type CustomerFormState =
  | { errors?: FieldErrors; warnings?: FieldErrors; values: FieldValues; saved?: boolean; created?: CustomerOption }
  | undefined;

/** Shows validation errors, or the duplicate warnings with the confirm step, beside the entered values. */
function failure(
  result: { errors: FieldErrors } | { warnings: FieldErrors },
  values: FieldValues,
): CustomerFormState {
  return "errors" in result
    ? { errors: result.errors, values }
    : { warnings: result.warnings, values };
}

/** Gets the app's customer service; the actions never know which app they serve. */
export type GetCustomerService = () => Promise<CustomerService>;

/**
 * Plain functions, not server actions: each app re-exports them from its own `"use server"`
 * module so Next.js sees them as actions of that app.
 */
export function createCustomerActions(getService: GetCustomerService) {
  const auth = createAuth();

  async function createCustomer(
    _state: CustomerFormState,
    formData: FormData,
  ): Promise<CustomerFormState> {
    const user = await auth.requireSession();
    const values = readFields(formData);
    const result = await (await getService()).create(user.userId, values, readConfirmed(formData));
    if (!result.ok) {
      return failure(result, values);
    }
    redirect(`/customers/${result.id}/edit`);
  }

  /** Same service and rules as `createCustomer`, but it stays on the page and reports the new customer. */
  async function addCustomerInline(
    _state: CustomerFormState,
    formData: FormData,
  ): Promise<CustomerFormState> {
    const user = await auth.requireSession();
    const values = readFields(formData);
    const result = await (await getService()).create(user.userId, values, readConfirmed(formData));
    if (!result.ok) {
      return failure(result, values);
    }
    return { values: EMPTY_VALUES, created: result.customer };
  }

  async function setArchived(id: string, archived: boolean): Promise<never> {
    const user = await auth.requireSession();
    const service = await getService();
    const found = archived
      ? await service.archive(user.userId, id)
      : await service.unarchive(user.userId, id);
    return found ? redirect(`/customers/${id}`) : notFound();
  }

  async function archiveCustomer(id: string): Promise<never> {
    return setArchived(id, true);
  }

  async function unarchiveCustomer(id: string): Promise<never> {
    return setArchived(id, false);
  }

  async function updateCustomer(
    id: string,
    _state: CustomerFormState,
    formData: FormData,
  ): Promise<CustomerFormState> {
    const user = await auth.requireSession();
    const values = readFields(formData);
    const result = await (await getService()).update(user.userId, id, values, readConfirmed(formData));
    if (result.ok) {
      return { values, saved: true };
    }
    if ("notFound" in result) {
      notFound();
    }
    return failure(result, values);
  }

  return {
    createCustomer,
    addCustomerInline,
    archiveCustomer,
    unarchiveCustomer,
    updateCustomer,
  };
}

export type CustomerActions = ReturnType<typeof createCustomerActions>;
