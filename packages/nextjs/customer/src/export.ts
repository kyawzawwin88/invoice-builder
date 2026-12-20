import type { ExportCustomer } from "./csv-job-contracts";
import type { CustomerRow } from "./list";

/** The customers as the worker's export event takes them, in the order given. */
export function exportCustomers(rows: readonly CustomerRow[]): ExportCustomer[] {
  return rows.map((row) => ({
    name: row.name,
    billingEmail: row.billingEmail,
    address: row.address ?? "",
    taxId: row.taxId ?? "",
    currency: row.currency,
    tags: row.tags ?? [],
    archived: row.archived === true,
    created: row.createdAt?.toISOString().slice(0, 10) ?? "",
  }));
}

/** `customers-YYYY-MM-DD.csv`, dated in UTC. */
export function exportFilename(date: Date): string {
  return `customers-${date.toISOString().slice(0, 10)}.csv`;
}
