export {
  createCustomerActions,
  type ContactFormState,
  type CustomerActions,
  type CustomerFormState,
  type ImportState,
  type TextFormState,
} from "./actions";
export { buildCustomerList, parseListQuery, visibleCustomers } from "./list";
export { workspaceTags, type Note } from "./notes-tags";
export { createCustomerRuntime, customerDbName, type CustomerRuntime } from "./runtime";
export {
  RECIPIENT_KINDS,
  RECIPIENT_LABELS,
  type Recipients,
  recipientFieldName,
  resolveRecipients,
  type Contact,
  type RecipientKind,
} from "./contacts";
export type {
  ContactResult,
  CustomerContacts,
  CustomerDetail,
  CustomerNotesTags,
  CustomerOption,
  CustomerService,
  TextResult,
} from "./service";
