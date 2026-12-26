import type { createAuth } from "@invoice-builder/nextjs-auth";
import { refresh } from "next/cache";
import { notFound, redirect } from "next/navigation";
import type { CustomerFormState, GetCustomerService } from "./action-types";
import type { Wording } from "./action-wording";
import { EMPTY_VALUES, readConfirmed, readFields } from "./validation";

type Auth = ReturnType<typeof createAuth>;

/** Adding a customer, on its own page or in place, and editing one. */
export function createProfileActions(auth: Auth, getService: GetCustomerService, { failure }: Wording) {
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
    redirect(`/customers/${result.id}`);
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

  async function updateCustomer(
    id: string,
    _state: CustomerFormState,
    formData: FormData,
  ): Promise<CustomerFormState> {
    const user = await auth.requireSession();
    const values = readFields(formData);
    const result = await (await getService()).update(user.userId, id, values, readConfirmed(formData));
    if (result.ok) {
      refresh();
      return { values, saved: true };
    }
    if ("notFound" in result) {
      notFound();
    }
    return failure(result, values);
  }

  return { createCustomer, addCustomerInline, updateCustomer };
}

/** Archiving and unarchiving a customer. */
export function createArchiveActions(auth: Auth, getService: GetCustomerService) {
  async function setArchived(id: string, archived: boolean): Promise<never> {
    const user = await auth.requireSession();
    const service = await getService();
    if (archived) {
      return (await service.archive(user.userId, id)) ? redirect(`/customers/${id}`) : notFound();
    }
    const result = await service.unarchive(user.userId, id);
    if (result.ok) {
      return redirect(`/customers/${id}`);
    }
    return "notFound" in result ? notFound() : redirect(`/customers/${id}?limit=reached`);
  }

  async function archiveCustomer(id: string): Promise<never> {
    return setArchived(id, true);
  }

  async function unarchiveCustomer(id: string): Promise<never> {
    return setArchived(id, false);
  }

  return { archiveCustomer, unarchiveCustomer };
}
