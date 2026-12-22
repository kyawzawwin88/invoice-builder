## Why
Issue #242 (https://github.com/kyawzawwin88/invoice-builder/issues/242): when generating an invoice statement or sending the statement email fails, the customer page shows the error as plain text, such as "The email could not be sent". It should show the error in the shared liquid glass `Toast`.

## What Changes
- The statement panel shows every failed generate, retry and send in the shared `Toast` from `@invoice-builder/nextjs-app-shell` with `tone="error"`, whether the action returns the error or the stored statement becomes failed while the page refreshes.
- The panel no longer shows the error text inline. It keeps the Failed badge, Retry, and Download PDF when a PDF exists, with a short neutral line that says what to do next.
- One failure shows one Toast. The Toast outlives the button that started the action, because the panel replaces that button when the status changes.
- Server actions, the statement service, stored data, QStash events, email and the shared `Toast` do not change.

## Impact
- Affected specs: customer-statement (extends "Failures are shown and can be retried" from `add-customer-statement`)
- Affected code: `packages/nextjs/statement` (statement panel). All six apps pick it up through the shared package.
