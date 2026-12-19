"use server";

import { createAuth } from "@invoice-builder/nextjs-auth";
import { notFound, redirect } from "next/navigation";
import { getCustomerService } from "./runtime";
import type { CustomerOption } from "./service";
import { EMPTY_VALUES, readFields, type FieldErrors, type FieldValues } from "./validation";

const auth = createAuth();

/**
 * `values` echoes the submitted fields so the form keeps them; `saved` marks a successful edit;
 * `created` carries a customer added in place, without leaving the page.
 */
export type CustomerFormState =
  | { errors?: FieldErrors; values: FieldValues; saved?: boolean; created?: CustomerOption }
  | undefined;

export async function createCustomer(
  _state: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const user = await auth.requireSession();
  const values = readFields(formData);
  const result = await (await getCustomerService()).create(user.userId, values);
  if (!result.ok) {
    return { errors: result.errors, values };
  }
  redirect(`/customers/${result.id}/edit`);
}

/** Same service and rules as `createCustomer`, but it stays on the page and reports the new customer. */
export async function addCustomerInline(
  _state: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const user = await auth.requireSession();
  const values = readFields(formData);
  const result = await (await getCustomerService()).create(user.userId, values);
  if (!result.ok) {
    return { errors: result.errors, values };
  }
  return { values: EMPTY_VALUES, created: result.customer };
}

async function setArchived(id: string, archived: boolean): Promise<never> {
  const user = await auth.requireSession();
  const service = await getCustomerService();
  const found = archived
    ? await service.archive(user.userId, id)
    : await service.unarchive(user.userId, id);
  return found ? redirect(`/customers/${id}`) : notFound();
}

export async function archiveCustomer(id: string): Promise<never> {
  return setArchived(id, true);
}

export async function unarchiveCustomer(id: string): Promise<never> {
  return setArchived(id, false);
}

export async function updateCustomer(
  id: string,
  _state: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const user = await auth.requireSession();
  const values = readFields(formData);
  const result = await (await getCustomerService()).update(user.userId, id, values);
  if (result.ok) {
    return { values, saved: true };
  }
  if ("notFound" in result) {
    notFound();
  }
  return { errors: result.errors, values };
}
