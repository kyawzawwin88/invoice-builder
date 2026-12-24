## Why
Issue #184 (https://github.com/kyawzawwin88/invoice-builder/issues/184) asks freelancers to save recurring invoice templates: the invoice defaults of a series together with its schedule. Today a schedule holds only a typed amount, so nothing says what the recurring invoice contains.

## What Changes
- A new recurring series saves invoice defaults (line items, currency, payment terms, billing address, tax rate, language, reminder schedule, seller name and address) with its schedule.
- The server validates the defaults with the invoice package's rules and computes the charged amount from the line items.
- A new series starts from the customer's saved defaults, as a snapshot.
- Schedules saved before this change keep their form and behaviour.

## Capabilities

### Modified Capabilities

- `customer`: the Recurring Invoice tab saves and edits series templates.

## Impact
- `apps/freelancers`: the recurring-invoicing domain, its server action and customer section; a dependency on `@invoice-builder/nextjs-invoice`.
- `packages/nextjs/invoice`: exports for the existing rules and fields, and optional customer picker and id prefix on the editor fields. The invoice editor is unchanged.
- One optional `defaults` object on `recurring_schedules` records. No migration.
- Out of scope: generating drafts (#185), new pause, resume or next-run controls (#186), sending email, numbering, issuance and other apps.
