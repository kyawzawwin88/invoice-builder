## Why

Invoices have real totals and payments, but every customer view still shows 0: the customer list, the customer's Invoices tab, statements and the client portal. They also assume that all of a customer's invoices use the customer's default currency. Issue #177.

## What Changes

- Outstanding and overdue balances come from issued invoices minus their recorded, unreversed payments.
- The customer's Invoices tab shows each invoice's total and remaining balance in the invoice's own currency.
- Statements (panel, PDF, email) and the client portal show remaining balances.
- Totals are kept separate for each currency. Nothing is converted or added across currencies.
- Payment insights use the same settled rule as the invoice pages.

## Decisions

- D1. One rule. Balances use the existing `remainingBalanceOf` and `invoiceStatusOf`, so customer views cannot disagree with the invoice page. No new stored invoice field and no invoice migration.
- D2. An issued invoice uses the total and currency of its snapshot; the customer's default currency is only used to show 0 when nothing is owed.
- D3. Amounts stay integer minor units until they are formatted, using the existing currency precision rule.
- D4. A customer's totals list the default currency first, then the others by currency code.
- D5. Amounts in different currencies cannot be ranked. Sorting the customer list by outstanding groups customers by the currency of their first total, by code, and applies the sort direction to the amount within each group. Ties are ordered by name.
- D6. The customer list reads balances for all customers in one owner-scoped query.
- D7. The statement request event carries a currency on each line and one balance per currency, and drops the single `currency` and `balance`. The worker still accepts the previous shape, so events in flight are rendered. An old worker rejects the new shape, which shows as a failure that can be retried, never as a wrong total. Deploy the worker before the apps.
- D8. Statements stored before this change stay readable, downloadable and sendable with the values they were generated with.
- D9. The client portal shows balances but does not take payments yet. Today it cannot charge because every amount is 0. Real amounts would switch charging on while an invoice can still be voided or paid between the charge and the write that marks it paid. Online payment stays unavailable until that is prevented, in separate work. The portal payment port becomes optional and the apps do not supply it; when supplied, it charges the remaining balance in the invoice's currency.
- D10. An invoice saved before amounts existed has an unknown total. It stays open, as on the invoice page, and adds 0 to the totals.

## Capabilities

### Modified Capabilities
- `customer`: outstanding, overdue, invoice amounts and payment insights use real invoices and payments.
- `customer-statement`: lines and balances are remaining balances, separate for each currency.
- `customer-client-portal`: shows remaining balances; online payment is unavailable.

## Impact

`packages/nextjs/invoice`, `customer`, `statement`, `client-portal`, `workspace`, and `packages/go/statement-pdf`. All six apps get the change through the shared packages. No new dependencies or design tokens.

Out of scope: currency conversion (#199 to #201), payment import (#187), reminders (#183), taking payments in the portal, and changes to autopay.
