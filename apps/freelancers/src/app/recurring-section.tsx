import { getLanguage } from "@invoice-builder/nextjs-app-shell/i18n/server";
import { createAuth } from "@invoice-builder/nextjs-auth";
import { valuesForCustomer } from "@invoice-builder/nextjs-invoice/views";
import { createWorkspaceServices } from "@invoice-builder/nextjs-workspace";
import { removeRecurringInvoice, saveRecurringInvoice, setRecurringInvoicePaused } from "./actions";
import { app } from "../domains/recurring-invoicing/entry";
import { RecurringInvoices } from "../domains/recurring-invoicing/recurring-list";
import { createRecurringService } from "../domains/recurring-invoicing/runtime";
import { EMPTY_TEMPLATE, toScheduleItem } from "../domains/recurring-invoicing/schedule-form";

/** The customer's saved invoice defaults, which a new series starts from. */
async function blankTemplate(ownerId: string, customerId: string) {
  const service = await createWorkspaceServices(app.id).getCustomerService();
  const customer = (await service.list(ownerId, customerId)).find(({ id }) => id === customerId);
  return customer ? { ...EMPTY_TEMPLATE, fields: valuesForCustomer(customer) } : EMPTY_TEMPLATE;
}

/** The Recurring Invoice tab of one customer, read for the signed-in user. */
export async function RecurringInvoiceSection({ customerId }: Readonly<{ customerId: string }>) {
  const user = await createAuth().requireSession();
  const [schedules, blank] = await Promise.all([
    createRecurringService().listSchedules(user.userId, customerId),
    blankTemplate(user.userId, customerId),
  ]);
  const now = new Date();
  const language = await getLanguage();
  return (
    <RecurringInvoices
      items={schedules.map((schedule) => toScheduleItem(schedule, now, language))}
      blank={blank}
      saveAction={saveRecurringInvoice.bind(null, customerId)}
      removeAction={removeRecurringInvoice.bind(null, customerId)}
      pauseAction={setRecurringInvoicePaused.bind(null, customerId)}
    />
  );
}
