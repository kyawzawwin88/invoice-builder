"use server";

import { getLanguage } from "@invoice-builder/nextjs-app-shell/i18n/server";
import { createAutopayActions, createWorkspaceActions } from "@invoice-builder/nextjs-workspace";
import { createAuth } from "@invoice-builder/nextjs-auth";
import { refresh } from "next/cache";
import { app } from "../domains/recurring-invoicing/entry";
import { createRecurringService } from "../domains/recurring-invoicing/runtime";
import { saveRecurring } from "../domains/recurring-invoicing/save-recurring";
import type { ScheduleFormState } from "../domains/recurring-invoicing/schedule-form";
import { term } from "./term";

const actions = createWorkspaceActions(app.id, { term });
const autopay = createAutopayActions(app.id, term);

export async function createCustomer(...args: Parameters<typeof actions.createCustomer>) {
  return actions.createCustomer(...args);
}

export async function connectProvider(...args: Parameters<typeof actions.connectProvider>) {
  return actions.connectProvider(...args);
}

export async function disconnectProvider(...args: Parameters<typeof actions.disconnectProvider>) {
  return actions.disconnectProvider(...args);
}

export async function saveSyncMapping(...args: Parameters<typeof actions.saveSyncMapping>) {
  return actions.saveSyncMapping(...args);
}

export async function syncProvider(...args: Parameters<typeof actions.syncProvider>) {
  return actions.syncProvider(...args);
}

export async function importCustomers(...args: Parameters<typeof actions.importCustomers>) {
  return actions.importCustomers(...args);
}

export async function csvJobStatus(...args: Parameters<typeof actions.csvJobStatus>) {
  return actions.csvJobStatus(...args);
}

export async function startCustomerExport(...args: Parameters<typeof actions.startCustomerExport>) {
  return actions.startCustomerExport(...args);
}

export async function addCustomerInline(...args: Parameters<typeof actions.addCustomerInline>) {
  return actions.addCustomerInline(...args);
}

export async function updateCustomer(...args: Parameters<typeof actions.updateCustomer>) {
  return actions.updateCustomer(...args);
}

export async function archiveCustomer(...args: Parameters<typeof actions.archiveCustomer>) {
  return actions.archiveCustomer(...args);
}

export async function unarchiveCustomer(...args: Parameters<typeof actions.unarchiveCustomer>) {
  return actions.unarchiveCustomer(...args);
}

export async function deleteCustomer(...args: Parameters<typeof actions.deleteCustomer>) {
  return actions.deleteCustomer(...args);
}

export async function createInvoice(...args: Parameters<typeof actions.createInvoice>) {
  return actions.createInvoice(...args);
}

export async function updateInvoice(...args: Parameters<typeof actions.updateInvoice>) {
  return actions.updateInvoice(...args);
}

export async function issueInvoice(...args: Parameters<typeof actions.issueInvoice>) {
  return actions.issueInvoice(...args);
}

export async function voidInvoice(...args: Parameters<typeof actions.voidInvoice>) {
  return actions.voidInvoice(...args);
}

export async function deleteInvoice(...args: Parameters<typeof actions.deleteInvoice>) {
  return actions.deleteInvoice(...args);
}

export async function recordPayment(...args: Parameters<typeof actions.recordPayment>) {
  return actions.recordPayment(...args);
}

export async function reversePayment(...args: Parameters<typeof actions.reversePayment>) {
  return actions.reversePayment(...args);
}

export async function saveContact(...args: Parameters<typeof actions.saveContact>) {
  return actions.saveContact(...args);
}

export async function removeContact(...args: Parameters<typeof actions.removeContact>) {
  return actions.removeContact(...args);
}

export async function saveNote(...args: Parameters<typeof actions.saveNote>) {
  return actions.saveNote(...args);
}

export async function removeNote(...args: Parameters<typeof actions.removeNote>) {
  return actions.removeNote(...args);
}

export async function addTag(...args: Parameters<typeof actions.addTag>) {
  return actions.addTag(...args);
}

export async function removeTag(...args: Parameters<typeof actions.removeTag>) {
  return actions.removeTag(...args);
}

export async function sendInvoiceEmail(...args: Parameters<typeof actions.sendInvoiceEmail>) {
  return actions.sendInvoiceEmail(...args);
}

export async function retryInvoiceEmail(...args: Parameters<typeof actions.retryInvoiceEmail>) {
  return actions.retryInvoiceEmail(...args);
}

export async function generateStatement(...args: Parameters<typeof actions.generateStatement>) {
  return actions.generateStatement(...args);
}

export async function retryStatement(...args: Parameters<typeof actions.retryStatement>) {
  return actions.retryStatement(...args);
}

export async function sendStatement(...args: Parameters<typeof actions.sendStatement>) {
  return actions.sendStatement(...args);
}

export async function beginAutopaySetup(...args: Parameters<typeof autopay.beginSetup>) {
  return autopay.beginSetup(...args);
}

export async function enableAutopay(...args: Parameters<typeof autopay.enableAutopay>) {
  return autopay.enableAutopay(...args);
}

export async function resumeAutopay(...args: Parameters<typeof autopay.resumeAutopay>) {
  return autopay.resumeAutopay(...args);
}

export async function disableAutopay(...args: Parameters<typeof autopay.disableAutopay>) {
  return autopay.disableAutopay(...args);
}

/** Adds a recurring invoice for one of the signed-in user's customers, or edits the one in `scheduleId`. */
export async function saveRecurringInvoice(customerId: string, _state: ScheduleFormState, formData: FormData): Promise<ScheduleFormState> {
  const user = await createAuth().requireSession();
  const locale = { language: await getLanguage(), term };
  const state = await saveRecurring(createRecurringService(), user.userId, customerId, formData, locale);
  if (state?.saved) {
    refresh();
  }
  return state;
}

/** Pauses or resumes a recurring invoice. The page is refreshed either way, so one that is gone leaves the list. */
export async function setRecurringInvoicePaused(customerId: string, scheduleId: string, paused: boolean): Promise<{ error?: string }> {
  const user = await createAuth().requireSession();
  const result = await createRecurringService().setSchedulePaused(user.userId, customerId, scheduleId, paused === true);
  refresh();
  return result.ok ? {} : { error: result.error };
}

/** Ends a recurring invoice. Past charges and invoices stay. */
export async function removeRecurringInvoice(customerId: string, scheduleId: string): Promise<void> {
  const user = await createAuth().requireSession();
  await createRecurringService().removeSchedule(user.userId, customerId, scheduleId);
  refresh();
}

export async function sendPortalLink(...args: Parameters<typeof actions.sendPortalLink>) {
  return actions.sendPortalLink(...args);
}

export async function revokePortalLink(...args: Parameters<typeof actions.revokePortalLink>) {
  return actions.revokePortalLink(...args);
}

export async function payPortalInvoice(...args: Parameters<typeof actions.payPortalInvoice>) {
  return actions.payPortalInvoice(...args);
}

export async function signOutOfPortal(...args: Parameters<typeof actions.signOutOfPortal>) {
  return actions.signOutOfPortal(...args);
}

export async function requestInvoicePdf(...args: Parameters<typeof actions.requestInvoicePdf>) {
  return actions.requestInvoicePdf(...args);
}
