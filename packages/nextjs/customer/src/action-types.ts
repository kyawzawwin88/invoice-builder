import type { ContactMessages, ContactValues } from "./contacts";
import type { CustomerLimit } from "./plan";
import type { CustomerOption, CustomerService } from "./service";
import type { FieldMessages, FieldValues } from "./validation";

/**
 * `values` echoes the submitted fields so the form keeps them; `saved` marks a successful edit;
 * `created` carries a customer added in place, without leaving the page.
 */
export type CustomerFormState =
  | {
      errors?: FieldMessages;
      warnings?: FieldMessages;
      values: FieldValues;
      saved?: boolean;
      created?: CustomerOption;
      /** Set when the plan has no room for another active customer; shown as an upgrade prompt. */
      limitReached?: CustomerLimit;
    }
  | undefined;

/** `saved` marks a contact that was added or changed; `values` echoes a rejected form. */
export type ContactFormState =
  | { errors?: ContactMessages; values: ContactValues; saved?: boolean }
  | undefined;

/** A note or tag form: `error` sits beside the field, `value` echoes what was typed, `saved` marks success. */
export type TextFormState = { error?: string; value: string; saved?: boolean } | undefined;

/** Gets the app's customer service; the actions never know which app they serve. */
export type GetCustomerService = () => Promise<CustomerService>;
