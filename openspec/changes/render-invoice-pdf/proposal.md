## Why

GitHub issue #178 (https://github.com/kyawzawwin88/invoice-builder/issues/178): an issued invoice cannot be turned into a document. The Go side can render a customer statement but not an invoice.

## What Changes

- New Go module `packages/go/invoice-pdf` with a renderer that turns one issued invoice into an A4 PDF. It shows the invoice number, issue and due dates, seller and customer billing details, line items, totals and payment instructions.
- The renderer's input has JSON names that match the stored `IssuedSnapshot`, plus the invoice number, issue date and due date, which are stored beside the snapshot.

## Decisions

- D1. The renderer is a pure function of its input. It reads no database, clock or network, so the same input gives the same bytes.
- D2. Subtotal, tax and total are printed from the snapshot and never recalculated. The snapshot has no line amounts, so each is quantity × unit price, rounded half away from zero to the currency's precision, as in `computeTotals`.
- D3. Totals are integer minor units and unit prices are major units. JPY has 0 decimals and every other currency 2, as in `currencyDigits`. Amounts are written with the currency code, as in the statement PDF.
- D4. No payment-instructions field or bank details are stored anywhere. The instructions are built from issued values: the total, the due date, the payment terms, the seller to pay, and the invoice number to quote as the reference.
- D5. Text uses the core PDF fonts, as in the statement PDF. Characters outside Windows-1252 are replaced. Full Unicode needs an embedded font and is left for a separate issue.

Out of scope: the worker endpoint, QStash events, job tracking and downloads (#179); email (#180); entering or storing bank details; any change to the Next.js packages.

## Capabilities

### New Capabilities
- `invoice-pdf`: rendering an issued invoice as a PDF.

### Modified Capabilities
None.
