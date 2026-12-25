import type { Binary } from "mongodb";
import { amountsOf, balancesText } from "./amounts";
import type { StatementDoc } from "./store";
import { NOT_FOUND, safeMessage, staleBefore, type StatementContext, type StatementResult } from "./types";

const SEND_FAILED = "The email could not be sent";
const NO_RECIPIENT = "This customer has no email address to send the statement to";

export const pdfBytes = (pdf: Binary) => Buffer.from(pdf.buffer.subarray(0, pdf.length()));

function deliver({ notifier }: StatementContext, statement: StatementDoc, pdf: Binary, recipient: string) {
  return notifier().send({
    to: [recipient],
    cc: [],
    subject: `Statement of open invoices for ${statement.customerName}`,
    text: `Please find attached your statement of open invoices. The total balance is ${balancesText(amountsOf(statement).balances)}.`,
    attachments: [{ filename: "statement.pdf", contentType: "application/pdf", content: pdfBytes(pdf).toString("base64") }],
  });
}

/** Emails the latest generated statement, with its PDF attached, to the customer. */
export async function sendStatement(context: StatementContext, ownerId: string, customerId: string): Promise<StatementResult> {
  const { store, loadSubject, now } = context;
  const subject = await loadSubject(ownerId, customerId);
  if (!subject) {
    return { ok: false, error: NOT_FOUND };
  }
  if (!subject.recipient) {
    return { ok: false, error: NO_RECIPIENT };
  }
  const latest = await store.latest(ownerId, customerId);
  const claimed = latest
    ? await store.beginSending(latest._id.toHexString(), ownerId, customerId, staleBefore(context), now())
    : null;
  if (!claimed?.pdf) {
    return { ok: false, error: "There is no generated statement to send" };
  }
  const id = claimed._id.toHexString();
  try {
    await deliver(context, claimed, claimed.pdf, subject.recipient);
  } catch (error) {
    const message = safeMessage(error, SEND_FAILED);
    await store.failSending(id, ownerId, message, now());
    return { ok: false, error: message };
  }
  await store.markSent(id, ownerId, subject.recipient, now());
  return { ok: true };
}
