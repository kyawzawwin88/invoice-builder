import { MongoMemoryServer } from "mongodb-memory-server";
import type { InvoiceRow } from "@invoice-builder/nextjs-invoice/status";
import type { StatementSubject } from "./service";

export function startMongo(): Promise<MongoMemoryServer> {
  return MongoMemoryServer.create();
}

export const row = (id: string, status: InvoiceRow["status"], amount: number, day = "2026-02-01"): InvoiceRow => ({
  id,
  status,
  amount,
  createdAt: new Date(`${day}T00:00:00Z`),
});

export const subject = (overrides: Partial<StatementSubject> = {}): StatementSubject => ({
  customerName: "Acme",
  currency: "USD",
  recipient: "ap@acme.test",
  invoices: [
    row("i3", "due-soon", 50, "2026-02-10"),
    row("i1", "overdue", 100, "2026-01-05"),
    row("i2", "paid", 900),
    row("i4", "draft", 7),
  ],
  ...overrides,
});
