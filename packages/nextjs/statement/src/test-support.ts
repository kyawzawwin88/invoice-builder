import { MongoMemoryServer } from "mongodb-memory-server";
import type { InvoiceRow } from "@invoice-builder/nextjs-invoice/status";
import type { StatementSubject } from "./service";

export function startMongo(): Promise<MongoMemoryServer> {
  return MongoMemoryServer.create();
}

/** `balance` is in minor units and is owed only while the invoice is open. */
export const row = (id: string, status: InvoiceRow["status"], balance: number, day = "2026-02-01", currency = "USD"): InvoiceRow => ({
  id,
  status,
  currency,
  total: balance,
  balance: status === "paid" || status === "draft" || status === "void" ? 0 : balance,
  createdAt: new Date(`${day}T00:00:00Z`),
});

export const subject = (overrides: Partial<StatementSubject> = {}): StatementSubject => ({
  customerName: "Acme",
  currency: "USD",
  recipient: "ap@acme.test",
  invoices: [
    row("i3", "due-soon", 5000, "2026-02-10"),
    row("i1", "overdue", 10000, "2026-01-05"),
    row("i2", "paid", 900),
    row("i4", "draft", 7),
  ],
  ...overrides,
});
