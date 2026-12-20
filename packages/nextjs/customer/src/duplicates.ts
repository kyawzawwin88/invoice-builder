import type { CustomerDoc } from "./store";
import type { CustomerDetails, FieldErrors } from "./validation";

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * Warnings for a name or billing email that another of the owner's customers already uses.
 * Matching ignores case; `details` is already trimmed. Archived customers count, and an active
 * match is reported before an archived one. `docs` must be the owner's customers only.
 */
export function duplicateWarnings(
  docs: readonly CustomerDoc[],
  details: Pick<CustomerDetails, "name" | "billingEmail">,
  excludeId?: string,
): FieldErrors {
  const others = docs
    .filter((doc) => doc._id.toHexString() !== excludeId?.toLowerCase())
    .sort((a, b) => Number(Boolean(a.archivedAt)) - Number(Boolean(b.archivedAt)));
  const warnings: FieldErrors = {};
  const byName = others.find((doc) => same(doc.name, details.name));
  if (byName) {
    warnings.name = `A customer named "${byName.name}" already exists${byName.archivedAt ? " (archived)" : ""}`;
  }
  const byEmail = others.find((doc) => same(doc.billingEmail, details.billingEmail));
  if (byEmail) {
    warnings.billingEmail = `A customer with billing email ${byEmail.billingEmail} already exists${byEmail.archivedAt ? " (archived)" : ""}`;
  }
  return warnings;
}

/**
 * The customer a record most likely is: the first of `docs` with the same name or billing email,
 * ignoring case, active before archived. Undefined when there is none. `docs` must be the owner's.
 */
export function findDuplicate(
  docs: readonly CustomerDoc[],
  details: Pick<CustomerDetails, "name" | "billingEmail">,
): CustomerDoc | undefined {
  return [...docs]
    .sort((a, b) => Number(Boolean(a.archivedAt)) - Number(Boolean(b.archivedAt)))
    .find((doc) => same(doc.name, details.name) || same(doc.billingEmail, details.billingEmail));
}
