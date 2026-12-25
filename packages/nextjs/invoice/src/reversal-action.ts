import type { Term } from "@invoice-builder/nextjs-app-shell/i18n";
import { getLanguage } from "@invoice-builder/nextjs-app-shell/i18n/server";
import type { createAuth } from "@invoice-builder/nextjs-auth";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import { errorText, type ErrorMessage } from "./error-text";
import type { InvoiceService } from "./service";

/** The outcome of the last submission; undefined before the first one. */
export type ReversalState =
  | { reversed: true }
  | { refused: "already-reversed" | "failed" }
  /** `payment` is the key of the payment whose reason was refused. */
  | { error: string; payment: string }
  | undefined;

/**
 * Reverses a payment on the signed-in user's invoice, then re-renders the page from the stored one.
 * Only the payment's key and the reason are read from the form: the time comes from the server.
 */
export function createReversalAction(getService: () => Promise<InvoiceService>, auth: ReturnType<typeof createAuth>, term: Term = "customer") {
  const worded = async (error: ErrorMessage) => errorText(error, { language: await getLanguage(), term });
  return async function reversePayment(id: string, _state: ReversalState, formData: FormData): Promise<ReversalState> {
    const user = await auth.requireSession();
    const service = await getService();
    const payment = String(formData.get("payment") ?? "");
    let result;
    try {
      result = await service.reversePayment(user.userId, id, payment, String(formData.get("reason") ?? ""));
    } catch (error) {
      console.error("Reversing a payment failed", error);
      return { refused: "failed" };
    }
    if (!result.ok && result.reason === "not-found") {
      notFound();
    }
    if (!result.ok && result.reason === "invalid") {
      return { error: await worded(result.error), payment };
    }
    refresh();
    return result.ok ? { reversed: true } : { refused: "already-reversed" };
  };
}
