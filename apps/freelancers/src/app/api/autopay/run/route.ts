import { createAuth } from "@invoice-builder/nextjs-auth";
import { createRecurringService } from "../../../../domains/recurring-invoicing/runtime";

/** Charges the signed-in user's due recurring invoices whose customers have autopay on. */
export async function POST(): Promise<Response> {
  const user = await createAuth().requireSession();
  return Response.json(await createRecurringService().runDue(user.userId));
}
