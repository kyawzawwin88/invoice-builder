import { z } from "zod";

/** QStash event names. Next.js publishes `requested`; the Go worker answers with one of the others. */
export const STATEMENT_EVENTS = {
  requested: "statement.pdf.requested",
  generated: "statement.pdf.generated",
  failed: "statement.pdf.failed",
} as const;

export const CALLBACK_PATH = "/api/webhooks/statements";

/** QStash accepts messages up to 1 MB; a statement PDF is a few kilobytes. */
const MAX_PDF_BASE64 = 1_000_000;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

const id = z.string().min(1).max(100);

export const requestedEventSchema = z.object({
  event: z.literal(STATEMENT_EVENTS.requested),
  statementId: id,
  ownerId: id,
  callbackUrl: z.url(),
  customerName: z.string().min(1).max(200),
  currency: z.string().min(1).max(10),
  generatedAt: z.string().min(1).max(40),
  balance: z.number().finite().nonnegative(),
  invoices: z.array(
    z.object({
      id,
      createdAt: z.string().min(1).max(40),
      status: z.enum(["due-soon", "overdue"]),
      amount: z.number().finite().nonnegative(),
    }),
  ),
});

export const generatedEventSchema = z.object({
  event: z.literal(STATEMENT_EVENTS.generated),
  statementId: id,
  ownerId: id,
  pdfBase64: z.string().min(1).max(MAX_PDF_BASE64).regex(BASE64),
});

export const failedEventSchema = z.object({
  event: z.literal(STATEMENT_EVENTS.failed),
  statementId: id,
  ownerId: id,
  reason: z.string().min(1).max(200),
});

/** What the worker sends back; anything else is rejected before it can touch a statement. */
export const callbackEventSchema = z.discriminatedUnion("event", [generatedEventSchema, failedEventSchema]);

export type RequestedEvent = z.infer<typeof requestedEventSchema>;
export type CallbackEvent = z.infer<typeof callbackEventSchema>;
