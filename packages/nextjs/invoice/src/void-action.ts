import type { Term } from "@invoice-builder/nextjs-app-shell/i18n";
import { getLanguage } from "@invoice-builder/nextjs-app-shell/i18n/server";
import type { createAuth } from "@invoice-builder/nextjs-auth";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import { errorText, type ErrorMessage } from "./error-text";
import type { InvoiceService } from "./service";
import type { VoidRefusal } from "./void-rules";

/** Why nothing was voided; undefined before a submission and once the invoice is voided. */
export type VoidState = { refused: VoidRefusal | "failed" } | { error: string } | undefined;

/**
 * Voids the signed-in user's invoice, then re-renders the page from the stored one. Only the reason
 * is read from the form: the actor and time come from the server.
 */
export function createVoidAction(getService: () => Promise<InvoiceService>, auth: ReturnType<typeof createAuth>, term: Term = "customer") {
  const worded = async (error: ErrorMessage) => errorText(error, { language: await getLanguage(), term });
  return async function voidInvoice(id: string, _state: VoidState, formData: FormData): Promise<VoidState> {
    const user = await auth.requireSession();
    const service = await getService();
    let result;
    try {
      result = await service.voidInvoice(user.userId, id, String(formData.get("reason") ?? ""));
    } catch (error) {
      console.error("Voiding an invoice failed", error);
      return { refused: "failed" };
    }
    if (!result.ok && result.reason === "not-found") {
      notFound();
    }
    if (!result.ok && result.reason === "invalid") {
      return { error: await worded(result.error) };
    }
    refresh();
    return result.ok ? undefined : { refused: result.reason as VoidRefusal };
  };
}
