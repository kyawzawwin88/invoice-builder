import type { Outstanding } from "@invoice-builder/nextjs-customer";
import { currencyTotals, formatMoney, type InvoiceRow } from "@invoice-builder/nextjs-invoice/status";

/**
 * Each customer's outstanding totals for the list, from the open invoices of all of them. The list
 * belongs to the customer domain, which must not import the invoice rules that total and word them.
 */
export function outstandingByCustomer(
  customers: readonly { id: string; currency: string }[],
  openRows: ReadonlyMap<string, readonly InvoiceRow[]>,
): Outstanding {
  return new Map(
    customers.map(({ id, currency }) => {
      // Invoices store the lowercase hex id; customer ids may arrive in either case.
      const key = id.toLowerCase();
      const totals = currencyTotals(openRows.get(key) ?? [], currency).map((total) => ({
        ...total,
        // Codes, not symbols: one list mixes currencies, and `$` alone is ambiguous (DESIGN.md).
        text: formatMoney(total.amount, total.currency, "code"),
      }));
      return [key, totals];
    }),
  );
}
