import { BILLING_TEXT, billingErrors, type BillingText } from "./billing";
import { fieldValuesOf } from "./detail";
import { lineItemsOf } from "./line-items";
import { isDraft, type InvoiceDoc, type InvoiceStore } from "./store";
import { validateDraft, validateLineItems, type IssuanceIssues } from "./validation";
import { english } from "./messages/errors";

/** Whether the customer belongs to the owner; the route layer supplies it so domains stay independent. */
export type OwnsCustomer = (ownerId: string, customerId: string) => Promise<boolean>;

export type IssuanceCheck =
  | { ok: true }
  | { ok: false; reason: "not-found" | "not-draft" }
  | ({ ok: false; reason: "incomplete" } & IssuanceIssues);

/** What checking a draft reads: its owner's customers and billed sources. */
export interface CheckPorts {
  store: InvoiceStore;
  ownsCustomer: OwnsCustomer;
  billingText?: BillingText;
}

/** The draft and row rules on the stored draft, plus what only issuance requires. */
async function issuesIn(doc: InvoiceDoc, { store, ownsCustomer, billingText = BILLING_TEXT }: CheckPorts): Promise<IssuanceIssues> {
  const values = fieldValuesOf(doc);
  const rows = lineItemsOf(doc);
  const draft = validateDraft(values, rows);
  const errors: IssuanceIssues["errors"] = draft.ok ? {} : { ...draft.errors };
  if (!values.sellerName.trim()) {
    errors.sellerName = english("sellerNameRequired");
  }
  if (!values.sellerBillingAddress.trim()) {
    errors.sellerBillingAddress = english("sellerAddressRequired");
  }
  if (!errors.customerId && !(await ownsCustomer(doc.ownerId, values.customerId.trim()))) {
    errors.customerId = english("ownCustomer");
  }
  const items = validateLineItems(rows);
  if (items.ok && items.value.length === 0) {
    errors.lineItems = english("noLines");
  }
  const lineItemErrors = { ...(draft.ok ? {} : draft.lineItemErrors) };
  for (const [index, found] of Object.entries(await billingErrors(store, doc, billingText))) {
    lineItemErrors[Number(index)] = { ...lineItemErrors[Number(index)], ...found };
  }
  return { errors, lineItemErrors };
}

/** The check of one stored invoice, null when the owner has none. */
export async function checkStoredDraft(doc: InvoiceDoc | null, ports: CheckPorts): Promise<IssuanceCheck> {
  if (!doc) {
    return { ok: false, reason: "not-found" };
  }
  if (!isDraft(doc)) {
    return { ok: false, reason: "not-draft" };
  }
  const issues = await issuesIn(doc, ports);
  const clean = Object.keys(issues.errors).length === 0 && Object.keys(issues.lineItemErrors).length === 0;
  return clean ? { ok: true } : { ok: false, reason: "incomplete", ...issues };
}

/** Whether the owner's stored draft can be issued. It only reads: no status, number or date changes. */
export async function checkIssuance(ports: CheckPorts, ownerId: string, id: string): Promise<IssuanceCheck> {
  return checkStoredDraft(await ports.store.findOwned(id, ownerId), ports);
}

/** The errors to show before issuance; none when the draft is ready or is not an open draft. */
export function issuesOf(check: IssuanceCheck): IssuanceIssues | undefined {
  return !check.ok && check.reason === "incomplete"
    ? { errors: check.errors, lineItemErrors: check.lineItemErrors }
    : undefined;
}
