import { fieldValuesOf } from "./detail";
import { lineItemsOf } from "./line-items";
import { isDraft, type InvoiceDoc, type InvoiceStore } from "./store";
import { validateDraft, validateLineItems, type IssuanceIssues } from "./validation";

/** Whether the customer belongs to the owner; the route layer supplies it so domains stay independent. */
export type OwnsCustomer = (ownerId: string, customerId: string) => Promise<boolean>;

export type IssuanceCheck =
  | { ok: true }
  | { ok: false; reason: "not-found" | "not-draft" }
  | ({ ok: false; reason: "incomplete" } & IssuanceIssues);

/** The draft and row rules on the stored draft, plus what only issuance requires. */
async function issuesIn(doc: InvoiceDoc, ownsCustomer: OwnsCustomer): Promise<IssuanceIssues> {
  const values = fieldValuesOf(doc);
  const rows = lineItemsOf(doc);
  const draft = validateDraft(values, rows);
  const errors: IssuanceIssues["errors"] = draft.ok ? {} : { ...draft.errors };
  if (!values.sellerName.trim()) {
    errors.sellerName = "Seller name is required";
  }
  if (!values.sellerBillingAddress.trim()) {
    errors.sellerBillingAddress = "Seller billing address is required";
  }
  if (!errors.customerId && !(await ownsCustomer(doc.ownerId, values.customerId.trim()))) {
    errors.customerId = "Choose one of your customers";
  }
  const items = validateLineItems(rows);
  if (items.ok && items.value.length === 0) {
    errors.lineItems = "Add at least one line item";
  }
  return { errors, lineItemErrors: draft.ok ? {} : draft.lineItemErrors };
}

/** The check of one stored invoice, null when the owner has none. */
export async function checkStoredDraft(doc: InvoiceDoc | null, ownsCustomer: OwnsCustomer): Promise<IssuanceCheck> {
  if (!doc) {
    return { ok: false, reason: "not-found" };
  }
  if (!isDraft(doc)) {
    return { ok: false, reason: "not-draft" };
  }
  const issues = await issuesIn(doc, ownsCustomer);
  const clean = Object.keys(issues.errors).length === 0 && Object.keys(issues.lineItemErrors).length === 0;
  return clean ? { ok: true } : { ok: false, reason: "incomplete", ...issues };
}

/** Whether the owner's stored draft can be issued. It only reads: no status, number or date changes. */
export async function checkIssuance(
  store: InvoiceStore,
  ownsCustomer: OwnsCustomer,
  ownerId: string,
  id: string,
): Promise<IssuanceCheck> {
  return checkStoredDraft(await store.findOwned(id, ownerId), ownsCustomer);
}

/** The errors to show before issuance; none when the draft is ready or is not an open draft. */
export function issuesOf(check: IssuanceCheck): IssuanceIssues | undefined {
  return !check.ok && check.reason === "incomplete"
    ? { errors: check.errors, lineItemErrors: check.lineItemErrors }
    : undefined;
}
