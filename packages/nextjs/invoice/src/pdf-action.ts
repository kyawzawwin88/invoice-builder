import { createAuth } from "@invoice-builder/nextjs-auth";
import { refresh } from "next/cache";
import type { InvoicePdfService } from "./pdf-service";
import type { Term } from "@invoice-builder/nextjs-app-shell/i18n";
import { getLanguage } from "@invoice-builder/nextjs-app-shell/i18n/server";
import { errorText, type ErrorMessage } from "./error-text";

/** Why the PDF was not requested; undefined once it is being generated or is ready. */
export type PdfState = { error: string } | undefined;

/** A plain function, not a server action: each app re-exports it from its own `"use server"` module. */
export function createInvoicePdfActions(getService: () => Promise<InvoicePdfService>, auth = createAuth(), term: Term = "customer") {
  const refusal = async (error: ErrorMessage) => ({ error: errorText(error, { language: await getLanguage(), term }) });
  return {
    /** Generates or retries the PDF of the signed-in user's invoice. The browser sends only its id. */
    async requestInvoicePdf(id: string): Promise<PdfState> {
      const user = await auth.requireSession();
      let result;
      try {
        result = await (await getService()).request(user.userId, id);
      } catch (error) {
        console.error("Requesting an invoice PDF failed", error);
        return refusal("pdfRequestFailed");
      }
      refresh();
      return result.ok ? undefined : refusal(result.error);
    },
  };
}
