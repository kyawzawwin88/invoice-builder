import { SYNC_TEXT } from "./messages/sync";

export { ContactsSection } from "./contacts-view";
export { CustomerDetail } from "./detail-view";
export { CustomerForm } from "./form";
export { NotesSection } from "./notes-view";
export { TagsSection } from "./tags-view";
export { ExportCustomers } from "./export-customers";
export { ImportForm } from "./import-form";
export { useCsvJob } from "./csv-job-poller";
export { MAX_IMPORT_BYTES } from "./import";
export { CURRENCIES } from "./validation";
export { CustomerList } from "./list-view";
export { EMPTY_VALUES } from "./validation";
export { RECIPIENT_KINDS, RECIPIENT_LABELS, recipientFieldName, type Contact } from "./contacts";
export { SyncPanel, type SyncPanelActions } from "./sync-view";
export { RECIPIENT_MESSAGES } from "./messages/contacts";

/** How a sync conflict is decided, in English. */
export const CONFLICT_RULE = SYNC_TEXT.en.conflictRule.replace("{term}", "customer");
