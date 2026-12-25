import type { createAuth } from "@invoice-builder/nextjs-auth";
import { notFound, redirect } from "next/navigation";
import type { ContactFormState, GetCustomerService } from "./action-types";
import type { Wording } from "./action-wording";
import { readContactFields } from "./contacts";
import { CONTACT_ERRORS } from "./messages/contact-errors";

/** Saving and removing a customer's contacts. */
export function createContactActions(
  auth: ReturnType<typeof createAuth>,
  getService: GetCustomerService,
  { shownAll }: Wording,
) {
  /** Adds a contact, or edits the one in the `contactId` field, then stays on the customer page. */
  async function saveContact(
    customerId: string,
    _state: ContactFormState,
    formData: FormData,
  ): Promise<ContactFormState> {
    const user = await auth.requireSession();
    const values = readContactFields(formData);
    const posted = formData.get("contactId");
    const contactId = typeof posted === "string" && posted !== "" ? posted : null;
    const result = await (
      await getService()
    ).saveContact(user.userId, customerId, contactId, values);
    if (result.ok) {
      return { values: contactId ? values : readContactFields(new FormData()), saved: true };
    }
    if ("notFound" in result) {
      notFound();
    }
    return { errors: await shownAll(CONTACT_ERRORS, result.errors), values };
  }

  async function removeContact(customerId: string, contactId: string): Promise<never> {
    const user = await auth.requireSession();
    const result = await (await getService()).removeContact(user.userId, customerId, contactId);
    if (result.ok) {
      return redirect(`/customers/${customerId}`);
    }
    return "notFound" in result ? notFound() : redirect(`/customers/${customerId}?contacts=refused`);
  }

  return { saveContact, removeContact };
}
