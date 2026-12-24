## Decisions

- **One record per series.** A template is a `recurring_schedules` record with a `defaults` object. Currency stays in `currency` and the customer in `customerId`. A record without `defaults` is a plain schedule.
- **The stored record decides the kind.** On edit the server reads the record, scoped to owner and customer, and picks the rules from it, never from the posted form. New series are always templates.
- **Amount.** For a template `amountMinor` is the `computeTotals` total of its line items, currency and tax rate. A posted amount is ignored. Zero or an unsafe integer is refused.
- **Shared rules.** Defaults are checked by the invoice package's `validateInvoice` and `validateLineItems`. The app adds only "at least one line item" and the amount check.
- **Snapshot.** Prefill copies the customer's defaults into the form. Nothing writes back to the customer.

## Rollback

Reverting the code leaves `defaults` unused. Template records still carry `amountMinor`, `currency` and the schedule fields, so they keep listing and charging as plain schedules.
