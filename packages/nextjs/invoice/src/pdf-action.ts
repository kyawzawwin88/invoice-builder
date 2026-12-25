import { createAuth } from "@invoice-builder/nextjs-auth";
import { refresh } from "next/cache";
import type { InvoicePdfService } from "./pdf-service";
import { english } from "./messages/errors";

/** Why the PDF was not requested; undefined once it is being generated or is ready. */
export type PdfState = { error: string } | undefined;

const FAILED = english("pdfRequestFailed");

/** A plain function, not a server action: each app re-exports it from its own `"use server"` module. */
export function createInvoicePdfActions(getService: () => Promise<InvoicePdfService>, auth = createAuth()) {
  return {
    /** Generates or retries the PDF of the signed-in user's invoice. The browser sends only its id. */
    async requestInvoicePdf(id: string): Promise<PdfState> {
      const user = await auth.requireSession();
      let result;
      try {
        result = await (await getService()).request(user.userId, id);
      } catch (error) {
        console.error("Requesting an invoice PDF failed", error);
        return { error: FAILED };
      }
      refresh();
      return result.ok ? undefined : { error: result.error };
    },
  };
}
