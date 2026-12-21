import { createAuth } from "@invoice-builder/nextjs-auth";
import { removeRecurringInvoice, saveRecurringInvoice } from "../../app/actions";
import { RecurringInvoices } from "./recurring-list";
import { createRecurringService } from "./runtime";
import { toScheduleItem } from "./schedule-form";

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
