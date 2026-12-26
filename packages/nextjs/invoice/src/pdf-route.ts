import { createAuth } from "@invoice-builder/nextjs-auth";
import { appCallbackUrl, createQstashCallbackRoute, type QueueEnv } from "@invoice-builder/nextjs-queue";
import { INVOICE_PDF_CALLBACK_PATH, pdfCallbackEventSchema } from "./pdf-contracts";
import type { InvoicePdfService } from "./pdf-service";

export function invoicePdfCallbackUrl(appId: string, env: QueueEnv): string {
  return appCallbackUrl("INVOICE_PDF_CALLBACK_BASE_URL", INVOICE_PDF_CALLBACK_PATH, appId, env);
}

/** The callback QStash delivers the invoice PDF worker's answer to. */
export function createInvoicePdfCallbackRoute(
  appId: string,
  getService: () => Promise<InvoicePdfService>,
  env: QueueEnv = process.env,
) {
  return createQstashCallbackRoute({
    env,
    url: () => invoicePdfCallbackUrl(appId, env),
    schema: pdfCallbackEventSchema,
    invalidMessage: "Invalid invoice PDF event",
    apply: async (event) => (await getService()).applyCallback(event),
  });
}

/** Downloads the ready PDF of an invoice the signed-in user owns. */
export function createInvoicePdfRoute(getService: () => Promise<InvoicePdfService>, auth = createAuth()) {
  return {
    async GET(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
      const user = await auth.requireSession();
      const { id } = await params;
      const file = await (await getService()).download(user.userId, id);
      if (!file) {
        return new Response("Invoice PDF not found", { status: 404 });
      }
      return new Response(new Uint8Array(file.pdf), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${file.filename}"`,
          "Cache-Control": "private, no-store",
        },
      });
    },
  };
}
