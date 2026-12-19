import { MongoMemoryServer } from "mongodb-memory-server";
import { EMPTY_VALUES, type FieldValues } from "./validation";

export function startMongo(): Promise<MongoMemoryServer> {
  return MongoMemoryServer.create();
}

export const customerInput: FieldValues = {
  ...EMPTY_VALUES,
  name: "Acme",
  billingEmail: "billing@acme.test",
  line1: "1 Main St",
  country: "Singapore",
  taxId: "GST-1",
  defaultCurrency: "SGD",
  defaultPaymentTerms: "14",
  defaultTaxRate: "8",
  defaultLanguage: "en",
  defaultReminderSchedule: "after-3",
};
