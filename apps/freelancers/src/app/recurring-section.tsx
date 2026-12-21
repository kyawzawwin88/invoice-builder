import { createAuth } from "@invoice-builder/nextjs-auth";
import { removeRecurringInvoice, saveRecurringInvoice } from "./actions";
import { RecurringInvoices } from "../domains/recurring-invoicing/recurring-list";
import { createRecurringService } from "../domains/recurring-invoicing/runtime";
import { toScheduleItem } from "../domains/recurring-invoicing/schedule-form";

/** The Recurring Invoice tab of one customer, read for the signed-in user. */
export async function RecurringInvoiceSection({ customerId }: Readonly<{ customerId: string }>) {
  const user = await createAuth().requireSession();
  const schedules = await createRecurringService().listSchedules(user.userId, customerId);
  return (
    <RecurringInvoices
      items={schedules.map(toScheduleItem)}
      saveAction={saveRecurringInvoice.bind(null, customerId)}
      removeAction={removeRecurringInvoice.bind(null, customerId)}
    />
  );
}
