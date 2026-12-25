import type { createAuth } from "@invoice-builder/nextjs-auth";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import { amountAboveBalance, readPayment, type PaymentErrors, type PaymentValues } from "./payment-rules";
import type { InvoiceService } from "./service";

/** The outcome of the last submission; undefined before the first one. */
export type PaymentState =
  | { recorded: true }
  | { refused: "draft" | "void" | "paid" | "duplicate" | "failed" }
  | { errors: PaymentErrors }
  | undefined;

/** Records a payment on the signed-in user's invoice, then re-renders the page from the stored one. */
export function createPaymentAction(getService: () => Promise<InvoiceService>, auth: ReturnType<typeof createAuth>) {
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
      return { errors: result.errors };
    }
    refresh();
    if (result.ok) {
      return { recorded: true };
    }
    if (result.reason === "over-balance") {
      return { errors: { amount: amountAboveBalance(result.remaining, result.currency) } };
    }
    return { refused: result.reason as "draft" | "void" | "paid" | "duplicate" };
  };
}
