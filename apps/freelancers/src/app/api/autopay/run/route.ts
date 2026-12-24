import { createAuth } from "@invoice-builder/nextjs-auth";
import { createRecurringService } from "../../../../domains/recurring-invoicing/runtime";

/** Drafts the signed-in user's due recurring invoices and charges those with autopay on. */
export async function POST(): Promise<Response> {
  const user = await createAuth().requireSession();
  return Response.json(await createRecurringService().runDue(user.userId));
}
