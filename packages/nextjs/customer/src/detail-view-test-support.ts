import { vi } from "vitest";
import { EMPTY_VALUES } from "./validation";

export const customer = {
  ...EMPTY_VALUES,
  name: "Acme Ltd",
  billingEmail: "ap@acme.test",
  line1: "1 Main St",
  city: "Leeds",
  postalCode: "LS1",
  country: "UK",
  taxId: "GB123",
  defaultCurrency: "GBP",
  defaultPaymentTerms: "30",
};

export const noop = vi.fn().mockResolvedValue(undefined);
const notChecked = { status: "not_checked", checkedAt: null } as const;
export const base = { customer, taxIdCheck: notChecked, archived: false, editAction: noop, archiveAction: noop, unarchiveAction: noop };
