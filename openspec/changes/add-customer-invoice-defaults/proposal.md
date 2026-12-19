## Why
Issue #15 (https://github.com/kyawzawwin88/invoice-builder/issues/15) asks that a customer carry a default tax rate, language and reminder schedule, so a new invoice for that customer starts with them instead of being re-entered each time. Currency and payment terms already work this way; this change extends the same snapshot pattern.

## What Changes
- Customer: three optional defaults (`defaultTaxRate`, `defaultLanguage`, `defaultReminderSchedule`) on the create/edit form, validated on the server, shown on the detail page.
- Invoice: three matching fields (`taxRate`, `language`, `reminderSchedule`) on the draft editor. Picking a customer copies the customer's defaults into them; each stays editable on the invoice.
- Existing customers and invoices without these fields read as "not set"; no migration.
- Out of scope: sending reminders, translating invoice content, tax filing, multi-rate tax. Language and reminder schedule are stored on the invoice only.

## Impact
- `packages/nextjs/customer` (validation, service, form, detail view) and `packages/nextjs/invoice` (validation, service, editor). The workspace package needs no change: it passes customer options straight to the invoice editor. No app-specific branches.
- Data stays workspace-scoped: the new fields live on the existing owner-scoped documents.

## Assumptions
- A1: Tax rate is an optional percentage from 0 to 100 with at most 2 decimals, stored as a number; blank means not set. Validated server-side in `validation.ts` of both domains, like the other fields.
- A2: No supported-locale list existed, so language is a minimal const list (`en`). Adding a language is one line in each domain's list.
- A3: Reminder schedule is a fixed code: `none`, `on-due`, `after-3`, `after-7`, `after-14`. `none` (explicitly no reminders) differs from blank (no default / not set).
- A4: All defaults are optional; unset leaves current behaviour unchanged.
- A5: Snapshot semantics: the editor copies customer defaults into the invoice when a customer is picked. Invoice fields never write back to the customer. Customer edits never touch stored invoices.
- A6: The two domains each keep their own copy of the lists and validation (as they already do for currencies), so neither imports the other.
