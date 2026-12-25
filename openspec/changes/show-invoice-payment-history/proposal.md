## Why

Payments can be recorded on an invoice, but the owner cannot see them again. After a payment the page shows only a status and, while money is still owed, the remaining balance in the payment form. Issue #175.

## What Changes

- The invoice detail page gets a **Payments** section in all six apps, on every invoice that has been issued and is not void.
- It lists the recorded payments with their date, reference and amount, and shows the total paid and the remaining balance, for unpaid, partially paid and fully paid invoices.

## Decisions

- H1. The section is read-only and derived on each read from the payments already stored on the invoice. No new stored field, migration, action or event.
- H2. The remaining balance uses the existing `remainingBalanceOf` rule, so the section, the payment form and the status cannot disagree. Total paid is the issued total minus that balance.
- H3. An invoice marked paid without recorded payments therefore shows its full total as paid and nothing remaining. Its empty list says that it was marked as paid without recorded payments.
- H4. Payments are listed by payment date, newest first. Payments on the same day are listed with the last recorded first.
- H5. Amounts use the currency the invoice was issued in, with that currency's precision.
- H6. A draft and a void invoice have no section: neither is owed, and neither can hold a payment.

## Capabilities

### Modified Capabilities
- `invoice`: the detail page shows payment history, total paid and remaining balance.

## Impact

`packages/nextjs/invoice` (detail data and view). Apps get the section through the shared detail page. No new dependencies or tokens.

Out of scope: reversing a payment (#176), customer views, statements and payment insights (#177), payment import (#187), foreign-currency settlement (#201), and balance columns in invoice lists.
