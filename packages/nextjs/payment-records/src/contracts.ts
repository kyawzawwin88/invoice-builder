import { z } from "zod";
import { PAYMENT_FIELDS } from "./fields";

/** QStash event names. Next.js publishes `requested`; the Go worker answers with the others. */
export const PAYMENT_CSV_EVENTS = {
  requested: "payment.csv.import.requested",
  parsed: "payment.csv.import.parsed",
  failed: "payment.csv.import.failed",
} as const;

export const PAYMENT_CALLBACK_PATH = "/api/webhooks/payment-csv";

export const MAX_ROWS = 1000;

const id = z.string().min(1).max(100);

export const requestedSchema = z.strictObject({
  event: z.literal(PAYMENT_CSV_EVENTS.requested),
  jobId: id,
  ownerId: id,
  callbackUrl: z.url(),
  csv: z.string().min(1),
  mapping: z.array(z.union([z.enum(PAYMENT_FIELDS), z.literal("")])).min(1).max(200),
});

/** One row as text; the row number counts as a spreadsheet does. The message size bounds the cells. */
const rowSchema = z.strictObject({
  row: z.string().regex(/^\d{1,7}$/),
  date: z.string(),
  amount: z.string(),
  reference: z.string(),
  payer: z.string(),
  currency: z.string(),
});

/** What the worker sends back; anything else is rejected before it can touch an import. */
export const callbackSchema = z.discriminatedUnion("event", [
  z.strictObject({
    event: z.literal(PAYMENT_CSV_EVENTS.parsed),
    jobId: id,
    ownerId: id,
    rows: z.array(rowSchema).min(1).max(MAX_ROWS),
  }),
  z.strictObject({
    event: z.literal(PAYMENT_CSV_EVENTS.failed),
    jobId: id,
    ownerId: id,
    reason: z.string().min(1).max(300),
  }),
]);

export type CallbackEvent = z.infer<typeof callbackSchema>;
export type ParsedRow = z.infer<typeof rowSchema>;
