## Why

Issue #14 asks that invoices reach a client's accounts team. A customer has one billing email today. Users need several contacts per customer, each with a role, and a choice of who is To and who is CC on invoice emails.

## What Changes

- A customer holds contacts: name, email and role (free text, 1-100 characters). Existing customers have none.
- A user adds, edits and removes contacts on the customer detail page. A contact's email is unique within the customer, ignoring case, and follows the billing email rule.
- Each contact is To, CC or Not sent by default. When a customer has contacts, at least one is To. A contact is never both.
- A draft invoice gets a "Send invoice email" step. It starts from each contact's default, lets the user change To/CC for this send, and sends a plain subject and body to those addresses. A customer without contacts gets the email at its billing email.
- A new shared `nextjs-notification` package holds a `Notifier` port, a Resend adapter that fails with a clear message when `NOTIFICATION_RESEND_API_KEY` or `NOTIFICATION_FROM` is missing and never reveals either, and a recording adapter selected by `NOTIFICATION_TRANSPORT=recording` for development and tests.

## Capabilities

### Modified Capabilities

- `customer`: contacts with roles and default To/CC.

### New Capabilities

- `notification`: sending an invoice email through a port.

## Impact

- `packages/nextjs/customer`: `contacts.ts`, `contact-form.tsx`, `contacts-view.tsx`; contact service methods, a guarded `setContactsOwned` store write, `saveContact` and `removeContact` actions. The `contacts` array lives on the customer document in the owning app's database; no migration is needed.
- `packages/nextjs/notification`: new package.
- `packages/nextjs/workspace`: `sendInvoiceEmail` action, `SendInvoiceEmail` view, contacts on the customer page. This is where customers, invoices and notifications are tied together, so the domains do not import each other.
- Each of the six apps: three server action wrappers and the new package in `transpilePackages`.
- `.env.example` documents the three notification variables.
- Out of scope: client portal, CRM, notes and tags, contact CSV export, contact-level permissions, reminders, PDF attachments, email templates, scheduling, delivery tracking, marking an invoice as sent.
