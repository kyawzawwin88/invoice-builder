import type { Term } from "@invoice-builder/nextjs-app-shell/i18n";
import { getLanguage } from "@invoice-builder/nextjs-app-shell/i18n/server";
import { createAuth } from "@invoice-builder/nextjs-auth";
import { refresh } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { errorTexts } from "./error-text";
import { issueTexts, lineErrorTexts } from "./issue-texts";
import type { InvoiceService } from "./service";
import { issuesOf } from "./issuance";
import { createPaymentAction } from "./payment-action";
import { createReversalAction } from "./reversal-action";
import { createVoidAction } from "./void-action";
import { readLineItems } from "./line-items";
import { readRecordIds } from "./record-selection";
import { readSettlement } from "./settlement";
import {
  readFields,
  type FieldProblems,
  type InvoiceFormState,
  type IssuanceIssues,
  type LineItemProblems,
} from "./validation";

/** Gets the app's invoice service; the actions never know which app they serve. */
export type GetInvoiceService = () => Promise<InvoiceService>;

/** Why nothing was issued; undefined once the invoice is issued. */
export type IssueState = { refused: "incomplete" | "not-draft" | "failed" } | undefined;

/**
 * Issues the signed-in user's draft, then re-renders the page from the stored invoice, so a refusal
 * never leaves the page offering what the server turned down. Repeating it succeeds.
 */
function createIssueAction(getService: GetInvoiceService, auth: ReturnType<typeof createAuth>) {
  return async function issueInvoice(id: string): Promise<IssueState> {
    const user = await auth.requireSession();
    const service = await getService();
    let result;
    try {
      result = await service.issue(user.userId, id);
    } catch (error) {
      console.error("Issuing an invoice failed", error);
      return { refused: "failed" };
    }
    if (!result.ok && result.reason === "not-found") {
      notFound();
    }
    refresh();
    return result.ok ? undefined : { refused: result.reason as "incomplete" | "not-draft" };
  };
}

/** Why nothing was deleted; a deleted draft leaves the page instead. */
export type DeleteState = { refused: "not-draft" | "failed" } | undefined;

/** Deletes the signed-in user's draft and returns to the list. */
function createDeleteAction(getService: GetInvoiceService, auth: ReturnType<typeof createAuth>) {
  return async function deleteInvoice(id: string): Promise<DeleteState> {
    const user = await auth.requireSession();
    const service = await getService();
    let result;
    try {
      result = await service.delete(user.userId, id);
    } catch (error) {
      console.error("Deleting an invoice failed", error);
      return { refused: "failed" };
    }
    if (result.ok) {
      redirect("/invoices");
    }
    if ("notFound" in result) {
      notFound();
    }
    refresh();
    return { refused: "not-draft" };
  };
}

/** Saving a new or an edited draft. */
/** A refused save's errors, and the draft's outstanding ones, in the user's language. */
async function shownRefusal(
  term: Term,
  refused: { errors: FieldProblems; lineItemErrors?: LineItemProblems },
) {
  const locale = { language: await getLanguage(), term };
  const { errors, lineItemErrors } = refused;
  return {
    errors: errorTexts(errors, locale),
    lineItemErrors: lineItemErrors && lineErrorTexts(lineItemErrors, locale),
  };
}

const shownIssues = async (term: Term, issues: IssuanceIssues | undefined) =>
  issues && issueTexts(issues, { language: await getLanguage(), term });

function createSaveActions(
  getService: GetInvoiceService,
  auth: ReturnType<typeof createAuth>,
  capturesSettlement: boolean,
  term: Term,
) {
  /** Empty for an app that captures no settlement, so what a client submits for it is never read. */
  const settlementOf = (formData: FormData) => (capturesSettlement ? [readSettlement(formData)] as const : ([] as const));

  async function createInvoice(
    _state: InvoiceFormState,
    formData: FormData,
  ): Promise<InvoiceFormState> {
    const user = await auth.requireSession();
    const values = readFields(formData);
    const lineItems = readLineItems(formData);
    const settlement = settlementOf(formData);
    const result = await (await getService()).create(user.userId, values, lineItems, readRecordIds(formData), ...settlement);
    if (!result.ok) {
      const shown = await shownRefusal(term, result);
      return { ...shown, invalidRecordIds: result.invalidRecordIds, values: { ...values, ...settlement[0] }, lineItems };
    }
    redirect(`/invoices/${result.id}/edit`);
  }

  async function updateInvoice(
    id: string,
    _state: InvoiceFormState,
    formData: FormData,
  ): Promise<InvoiceFormState> {
    const user = await auth.requireSession();
    const fields = readFields(formData);
    const lineItems = readLineItems(formData);
    const settlement = settlementOf(formData);
    const values = { ...fields, ...settlement[0] };
    const service = await getService();
    const result = await service.update(user.userId, id, fields, lineItems, readRecordIds(formData), ...settlement);
    if (!result.ok && "notFound" in result) {
      notFound();
    }
    // No refresh: the edit page would redirect and drop the message.
    if (!result.ok && "notDraft" in result) {
      return { values, lineItems, lockedHref: `/invoices/${encodeURIComponent(id)}` };
    }
    const issues = await shownIssues(term, issuesOf(await service.issuanceCheck(user.userId, id)));
    if (result.ok) {
      return { values, lineItems, saved: true, issues };
    }
    const shown = await shownRefusal(term, result);
    return { ...shown, invalidRecordIds: result.invalidRecordIds, values, lineItems, issues };
  }

  return { createInvoice, updateInvoice };
}

/**
 * Plain functions, not server actions: each app re-exports them from its own `"use server"`
 * module so Next.js sees them as actions of that app.
 */
export function createInvoiceActions(getService: GetInvoiceService, capturesSettlement = false, term: Term = "customer") {
  const auth = createAuth();
  return {
    ...createSaveActions(getService, auth, capturesSettlement, term),
    issueInvoice: createIssueAction(getService, auth),
    deleteInvoice: createDeleteAction(getService, auth),
    recordPayment: createPaymentAction(getService, auth, term),
    reversePayment: createReversalAction(getService, auth, term),
    voidInvoice: createVoidAction(getService, auth, term),
  };
}

export type InvoiceActions = ReturnType<typeof createInvoiceActions>;
