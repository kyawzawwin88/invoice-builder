import { createAuth } from "@invoice-builder/nextjs-auth";
import { createRecurringInvoice } from "../../app/actions";
import { RecurringInvoiceForm } from "./recurring-form";
import { createRecurringService } from "./runtime";
import { toScheduleRow } from "./schedule-form";

/** The Recurring Invoice tab of one customer: what is already set up, and the form to add more. */
export async function RecurringInvoiceSection({ customerId }: Readonly<{ customerId: string }>) {
  const user = await createAuth().requireSession();
  const schedules = await createRecurringService().listSchedules(user.userId, customerId);
  return (
    <RecurringInvoiceForm action={createRecurringInvoice.bind(null, customerId)} schedules={schedules.map(toScheduleRow)} />
  );
}
