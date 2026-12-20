import { z } from "zod";
import { FIELD_NAMES, type FieldName } from "./validation";

/** QStash event names. Next.js publishes the `requested` ones; the Go worker answers with the rest. */
export const CSV_JOB_EVENTS = {
  importRequested: "customer.csv.import.requested",
  importParsed: "customer.csv.import.parsed",
  importFailed: "customer.csv.import.failed",
  exportRequested: "customer.csv.export.requested",
  exportGenerated: "customer.csv.export.generated",
  exportFailed: "customer.csv.export.failed",
} as const;

export const CALLBACK_PATH = "/api/webhooks/customer-csv";

/** QStash accepts messages up to 1 MB, in either direction. */
export const MAX_MESSAGE_BYTES = 1_000_000;

/** Padded standard base64: whole four-character groups, the last one possibly ending in `=` or `==`. */
const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const id = z.string().min(1).max(100);
const reason = z.string().min(1).max(300);
/** Not capped per cell: the service reports an over-long value as a row error, and the message size bounds the rest. */
const cell = z.string();

/** One customer row of an import: every field, as the customer form would post it. */
export const importRowSchema = z.strictObject(
  Object.fromEntries(FIELD_NAMES.map((name) => [name, cell])) as Record<FieldName, typeof cell>,
);

const exportCustomerSchema = z.strictObject({
  name: cell,
  billingEmail: cell,
  address: cell,
  taxId: cell,
  currency: z.string().max(10),
  tags: z.array(z.string().max(200)).max(200),
  archived: z.boolean(),
  created: z.string().max(10),
});

export const importRequestedSchema = z.strictObject({
  event: z.literal(CSV_JOB_EVENTS.importRequested),
  jobId: id,
  ownerId: id,
  callbackUrl: z.url(),
  csv: z.string().min(1),
  /** For each CSV column, the customer field it fills, or "" to ignore it. */
  mapping: z.array(z.union([z.enum(FIELD_NAMES), z.literal("")])).min(1).max(200),
});

export const exportRequestedSchema = z.strictObject({
  event: z.literal(CSV_JOB_EVENTS.exportRequested),
  jobId: id,
  ownerId: id,
  callbackUrl: z.url(),
  customers: z.array(exportCustomerSchema),
});

export const importParsedSchema = z.strictObject({
  event: z.literal(CSV_JOB_EVENTS.importParsed),
  jobId: id,
  ownerId: id,
  rows: z.array(importRowSchema).min(1).max(1000),
});

export const importFailedSchema = z.strictObject({
  event: z.literal(CSV_JOB_EVENTS.importFailed),
  jobId: id,
  ownerId: id,
  reason,
});

export const exportGeneratedSchema = z.strictObject({
  event: z.literal(CSV_JOB_EVENTS.exportGenerated),
  jobId: id,
  ownerId: id,
  csvBase64: z.string().min(1).max(MAX_MESSAGE_BYTES).regex(BASE64),
});

export const exportFailedSchema = z.strictObject({
  event: z.literal(CSV_JOB_EVENTS.exportFailed),
  jobId: id,
  ownerId: id,
  reason,
});

/** What the worker sends back; anything else is rejected before it can touch a job. */
export const callbackEventSchema = z.discriminatedUnion("event", [
  importParsedSchema,
  importFailedSchema,
  exportGeneratedSchema,
  exportFailedSchema,
]);

export type ImportRequestedEvent = z.infer<typeof importRequestedSchema>;
export type ExportRequestedEvent = z.infer<typeof exportRequestedSchema>;
export type ExportCustomer = z.infer<typeof exportCustomerSchema>;
export type CallbackEvent = z.infer<typeof callbackEventSchema>;
