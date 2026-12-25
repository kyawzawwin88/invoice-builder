import type { Term } from "@invoice-builder/nextjs-app-shell/i18n";
import { getLanguage } from "@invoice-builder/nextjs-app-shell/i18n/server";
import type { createAuth } from "@invoice-builder/nextjs-auth";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import { errorTexts } from "./error-text";
import { amountAboveBalance, readPayment, type PaymentErrors, type PaymentValues } from "./payment-rules";
import type { InvoiceService } from "./service";

/** The outcome of the last submission; undefined before the first one. */
export type PaymentState =
  | { recorded: true }
  | { refused: "draft" | "void" | "paid" | "duplicate" | "failed" }
  | { errors: Partial<Record<keyof PaymentValues, string>> }
  | undefined;

/** Records a payment on the signed-in user's invoice, then re-renders the page from the stored one. */
export function createPaymentAction(getService: () => Promise<InvoiceService>, auth: ReturnType<typeof createAuth>, term: Term = "customer") {
  const shown = async (errors: PaymentErrors) => ({ errors: errorTexts(errors, { language: await getLanguage(), term }) });
  return async function recordPayment(id: string, _state: PaymentState, formData: FormData): Promise<PaymentState> {
    const user = await auth.requireSession();
    const service = await getService();
    const values: PaymentValues = readPayment(formData);
    let result;
    try {
      result = await service.recordPayment(user.userId, id, values);
    } catch (error) {
      console.error("Recording a payment failed", error);
      return { refused: "failed" };
    }
    if (!result.ok && result.reason === "not-found") {
      notFound();
    }
    if (!result.ok && result.reason === "invalid") {
      return shown(result.errors);
    }
    refresh();
    if (result.ok) {
      return { recorded: true };
    }
    if (result.reason === "over-balance") {
      return shown({ amount: amountAboveBalance(result.remaining, result.currency) });
    }
    return { refused: result.reason as "draft" | "void" | "paid" | "duplicate" };
  };
}
