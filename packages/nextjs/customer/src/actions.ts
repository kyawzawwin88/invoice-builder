import type { Term } from "@invoice-builder/nextjs-app-shell/i18n";
import { createAuth } from "@invoice-builder/nextjs-auth";
import type { GetCustomerService } from "./action-types";
import { createWording } from "./action-wording";
import { createContactActions } from "./contact-actions";
import { createCsvImportActions, type GetCsvJobService, type ImportState } from "./csv-import-actions";
import { createNotesTagsActions } from "./notes-tags-actions";
import { createArchiveActions, createProfileActions } from "./profile-actions";

export type { ContactFormState, CustomerFormState, GetCustomerService, TextFormState } from "./action-types";
export type { GetCsvJobService, ImportState };

/**
 * Plain functions, not server actions: each app re-exports them from its own `"use server"`
 * module so Next.js sees them as actions of that app.
 */
export function createCustomerActions(getService: GetCustomerService, getCsvJobs: GetCsvJobService, term: Term) {
  const auth = createAuth();
  const wording = createWording(term);
  const { createCustomer, addCustomerInline, updateCustomer } = createProfileActions(auth, getService, wording);

  return {
    ...createCsvImportActions(getCsvJobs, term),
    createCustomer,
    addCustomerInline,
    ...createArchiveActions(auth, getService),
    updateCustomer,
    ...createContactActions(auth, getService, wording),
    ...createNotesTagsActions(auth, getService, wording),
  };
}

export type CustomerActions = ReturnType<typeof createCustomerActions>;
