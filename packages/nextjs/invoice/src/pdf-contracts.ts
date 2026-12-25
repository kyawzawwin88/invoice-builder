import { MAX_MESSAGE_BYTES } from "@invoice-builder/nextjs-queue";
import { z } from "zod";

/** QStash event names. Next.js publishes `requested`; the Go worker answers with one of the others. */
export const INVOICE_PDF_EVENTS = {
  requested: "invoice.pdf.requested",
  generated: "invoice.pdf.generated",
  failed: "invoice.pdf.failed",
} as const;

export const INVOICE_PDF_CALLBACK_PATH = "/api/webhooks/invoice-pdf";

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

const id = z.string().min(1).max(100);
const answer = { invoiceId: id, ownerId: id, attemptId: id };

const generatedEventSchema = z.strictObject({
  event: z.literal(INVOICE_PDF_EVENTS.generated),
  ...answer,
  pdfBase64: z.string().min(1).max(MAX_MESSAGE_BYTES).regex(BASE64),
});

const failedEventSchema = z.strictObject({
  event: z.literal(INVOICE_PDF_EVENTS.failed),
  ...answer,
  reason: z.string().min(1).max(200),
});

/** What the worker sends back; anything else is rejected before it can touch a job. */
export const pdfCallbackEventSchema = z.discriminatedUnion("event", [generatedEventSchema, failedEventSchema]);

export type PdfCallbackEvent = z.infer<typeof pdfCallbackEventSchema>;

/** The renderer's input: only what was stored when the invoice was issued. */
export interface PdfInvoice {
  number: string;
  issuedAt: string;
  dueDate: string;
  sellerName: string;
  sellerBillingAddress: string;
  customerName: string;
  billingAddress: string;
  currency: string;
  paymentTerms: number;
  taxRate: number | null;
  lineItems: { description: string; quantity: number; unitPrice: number }[];
  totals: { subtotal: number; tax: number; total: number };
}

export interface PdfRequestedEvent {
  event: typeof INVOICE_PDF_EVENTS.requested;
  invoiceId: string;
  ownerId: string;
  attemptId: string;
  callbackUrl: string;
  invoice: PdfInvoice;
}
