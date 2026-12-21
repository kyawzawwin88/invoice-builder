## Why
The Invoices tab repeats its totals in two large cards, hides due dates and stacks two full-width blue buttons. It does not answer the question that gets a business paid: who owes what, and how late is it?

## What Changes
- One strip of four figures: Outstanding, Overdue, Open invoices and Last statement.
- The invoice table adds the issue and due date and says how many days an invoice is overdue. Clicking a row opens the invoice.
- **New invoice** opens the form with this customer and their defaults filled in.
- The statement is one card with a status line and one row of actions. It no longer lists the invoices a second time.
- `listForCustomer` returns the stored issue and due dates, and the statement panel returns the last statement email. Nothing new is stored.

## Not Included
- Invoice number: invoices do not have one.
- Amounts: invoices do not store one, so every figure in money is still 0.

## Impact
- Affected specs: customer
- Affected code: `packages/nextjs/invoice`, `packages/nextjs/statement`, `packages/nextjs/workspace`, `packages/nextjs/app-shell`. All six apps pick it up.
