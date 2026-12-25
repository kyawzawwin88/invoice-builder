import { MAX_MESSAGE_BYTES } from "@invoice-builder/nextjs-queue";
import { INVOICE_PDF_EVENTS, type PdfCallbackEvent, type PdfInvoice, type PdfRequestedEvent } from "./pdf-contracts";
import type { PdfJobDoc, PdfJobStatus, PdfJobStore } from "./pdf-store";
import type { InvoiceDoc, InvoiceStore } from "./store";

/** A job pending this long is shown as failed and may be retried. */
export const PDF_STALE_AFTER_MS = 5 * 60 * 1000;

export interface PdfServiceDeps {
  invoices: Pick<InvoiceStore, "findOwned">;
  jobs: PdfJobStore;
  /** Publishes a JSON event to a URL through QStash. */
  publish: (destination: string, body: string) => Promise<void>;
  workerUrl: () => string;
  callbackUrl: () => string;
  now?: () => Date;
  newAttemptId?: () => string;
}

/** What the invoice page may show of the job; `none` means a PDF was never requested. */
export interface PdfView {
  status: PdfJobStatus | "none";
  /** Why it failed, in words for the user. */
  message?: string;
}

export type PdfRequestResult = { ok: true } | { ok: false; error: string };

const NOT_FOUND = "Invoice not found.";
const DRAFT = "Issue the invoice before generating its PDF.";
const VOID = "A void invoice has no PDF.";
const INCOMPLETE = "This invoice was issued without the stored details a PDF needs.";
const QUEUE_FAILED = "The PDF could not be queued.";
const TOO_LARGE = "The invoice is too large to turn into a PDF.";
const TIMED_OUT = "The PDF took too long.";
const EMAIL_DRAFT = "Issue the invoice before emailing it.";
const EMAIL_VOID = "A void invoice cannot be emailed.";
const EMAIL_NOT_READY = "Generate the PDF first, then send the invoice.";

/** The name an invoice's PDF is downloaded and attached under; only safe characters reach a header. */
export function pdfFilename(number: string): string {
  return `invoice-${number.replace(/[^A-Za-z0-9._-]/g, "_")}.pdf`;
}

/** What an invoice email is made of: the stored issued values and the stored PDF. */
export type IssuedEmail =
  | { ok: true; invoice: PdfInvoice; customerId: string; pdf: Buffer; filename: string }
  | { ok: false; error: string };

/** The stored issued values, or why the invoice cannot have a PDF. Nothing is recalculated. */
function pdfInvoiceOf({ status, snapshot, number, issuedAt, dueDate }: InvoiceDoc): PdfInvoice | string {
  if (status === "void") {
    return VOID;
  }
  if (status === "draft") {
    return DRAFT;
  }
  if (!snapshot || !number || !issuedAt || !dueDate) {
    return INCOMPLETE;
  }
  const { subtotal, tax, total } = snapshot.totals;
  return {
    number,
    issuedAt: issuedAt.toISOString(),
    dueDate: dueDate.toISOString(),
    sellerName: snapshot.sellerName,
    sellerBillingAddress: snapshot.sellerBillingAddress,
    customerName: snapshot.customerName,
    billingAddress: snapshot.billingAddress,
    currency: snapshot.currency,
    paymentTerms: snapshot.paymentTerms,
    taxRate: snapshot.taxRate,
    lineItems: snapshot.lineItems.map(({ description, quantity, unitPrice }) => ({ description, quantity, unitPrice })),
    totals: { subtotal, tax, total },
  };
}

function viewOf(job: PdfJobDoc | null, now: Date): PdfView {
  if (!job) {
    return { status: "none" };
  }
  if (job.status === "pending" && now.getTime() - job.updatedAt.getTime() >= PDF_STALE_AFTER_MS) {
    return { status: "failed", message: TIMED_OUT };
  }
  return { status: job.status, ...(job.failureMessage && { message: job.failureMessage }) };
}

/** Publishes one attempt; a failure marks that attempt failed and is answered in fixed words. */
function createPublishAttempt({ jobs, publish, workerUrl, callbackUrl }: PdfServiceDeps, now: () => Date) {
  return async function publishAttempt(request: Omit<PdfRequestedEvent, "event" | "callbackUrl">): Promise<PdfRequestResult> {
    const { ownerId, invoiceId, attemptId } = request;
    let error = QUEUE_FAILED;
    try {
      const event: PdfRequestedEvent = { event: INVOICE_PDF_EVENTS.requested, ...request, callbackUrl: callbackUrl() };
      const body = JSON.stringify(event);
      if (Buffer.byteLength(body) <= MAX_MESSAGE_BYTES) {
        await publish(workerUrl(), body);
        return { ok: true };
      }
      error = TOO_LARGE;
    } catch (cause) {
      console.error("Queueing an invoice PDF failed", cause);
    }
    await jobs.fail(ownerId, invoiceId, attemptId, error, now());
    return { ok: false, error };
  };
}

/** The ready PDF of an invoice already read for its owner; null for a void invoice or an unready PDF. */
async function readyFile(jobs: PdfJobStore, ownerId: string, doc: InvoiceDoc): Promise<{ pdf: Buffer; filename: string } | null> {
  if (doc.status === "void") {
    return null;
  }
  const job = await jobs.find(ownerId, doc._id.toHexString());
  if (job?.status !== "ready" || !job.pdf) {
    return null;
  }
  return { pdf: Buffer.from(job.pdf.buffer), filename: pdfFilename(doc.number ?? "") };
}

/** Whether the owner's invoice may be emailed, and with what. Null when the owner has no such invoice. */
function createIssuedEmail({ invoices, jobs }: PdfServiceDeps) {
  return async function issuedEmail(ownerId: string, id: string): Promise<IssuedEmail | null> {
    const doc = await invoices.findOwned(id, ownerId);
    if (!doc) {
      return null;
    }
    const invoice = pdfInvoiceOf(doc);
    if (typeof invoice === "string") {
      const error = invoice === DRAFT ? EMAIL_DRAFT : invoice === VOID ? EMAIL_VOID : invoice;
      return { ok: false, error };
    }
    const file = await readyFile(jobs, ownerId, doc);
    return file ? { ok: true, invoice, customerId: doc.snapshot!.customerId, ...file } : { ok: false, error: EMAIL_NOT_READY };
  };
}

export function createInvoicePdfService(deps: PdfServiceDeps) {
  const { invoices, jobs, now = () => new Date(), newAttemptId = () => crypto.randomUUID() } = deps;
  const publishAttempt = createPublishAttempt(deps, now);

  return {
    /** Null when there is no such invoice of the owner, or it cannot have a PDF. */
    async view(ownerId: string, id: string): Promise<PdfView | null> {
      const doc = await invoices.findOwned(id, ownerId);
      if (!doc || typeof pdfInvoiceOf(doc) === "string") {
        return null;
      }
      return viewOf(await jobs.find(ownerId, doc._id.toHexString()), now());
    },

    /**
     * Generates, or retries, the PDF of the owner's issued invoice. A job that is ready or still
     * being worked on is left alone, so repeated and concurrent requests publish once.
     */
    async request(ownerId: string, id: string): Promise<PdfRequestResult> {
      const doc = await invoices.findOwned(id, ownerId);
      const invoice = doc ? pdfInvoiceOf(doc) : NOT_FOUND;
      if (!doc || typeof invoice === "string") {
        return { ok: false, error: invoice as string };
      }
      const invoiceId = doc._id.toHexString();
      const attemptId = newAttemptId();
      const staleBefore = new Date(now().getTime() - PDF_STALE_AFTER_MS);
      const started = await jobs.start(ownerId, invoiceId, attemptId, staleBefore, now());
      return started ? publishAttempt({ invoiceId, ownerId, attemptId, invoice }) : { ok: true };
    },

    /** Applies the worker's verified answer. Duplicates and late answers change nothing. */
    async applyCallback(event: PdfCallbackEvent): Promise<"applied" | "ignored"> {
      const { ownerId, invoiceId, attemptId } = event;
      const applied =
        event.event === INVOICE_PDF_EVENTS.generated
          ? await jobs.complete(ownerId, invoiceId, attemptId, Buffer.from(event.pdfBase64, "base64"), now())
          : await jobs.fail(ownerId, invoiceId, attemptId, event.reason, now());
      return applied ? "applied" : "ignored";
    },

    /** The ready PDF of the owner's invoice; null for every reason it cannot be downloaded. */
    async download(ownerId: string, id: string): Promise<{ pdf: Buffer; filename: string } | null> {
      const doc = await invoices.findOwned(id, ownerId);
      return doc ? readyFile(jobs, ownerId, doc) : null;
    },

    issuedEmail: createIssuedEmail(deps),
  };
}

export type InvoicePdfService = ReturnType<typeof createInvoicePdfService>;
