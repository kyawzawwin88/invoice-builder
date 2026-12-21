## Why
Issue #230 (https://github.com/kyawzawwin88/invoice-builder/issues/230): removing something, sending an email, and generating a statement happen on a single press. Some removals use the browser's `window.confirm`, which is not liquid glass, and others ask nothing. Every such action across the six apps should ask the user to confirm in a liquid glass Alert Dialog.

## What Changes
- Add the stock liqui **Alert Dialog** to `packages/nextjs/app-shell/src/liqui/` and a shared confirmation wrapper in `@invoice-builder/nextjs-app-shell`, using the default liqui theme and `--lq-*` tokens with no customisation.
- Every remove or delete action asks for confirmation first: customer delete, contacts, notes, tags, customer records, invoice line items, and any other remove or delete control in shared packages or apps.
- Every send-email action asks for confirmation first: invoice email, statement email and resend, and the client portal link.
- Every generate-statement action asks for confirmation first: Generate statement and Generate new statement.
- Replace each `window.confirm` call, including the discard-unsaved-changes prompt in `ListDetail`, with the Alert Dialog.
- Cancel performs nothing. Confirm runs the existing action unchanged. Server actions, data, validation, permissions and the existing Undo messages do not change.

## Impact
- Affected specs: action-confirmation
- Affected code: `packages/nextjs/app-shell` (new liqui Alert Dialog, confirmation wrapper, `RemovableItemMenu`, `ListDetail`), `packages/nextjs/customer`, `packages/nextjs/customer-records`, `packages/nextjs/statement`, `packages/nextjs/client-portal`, `packages/nextjs/workspace`, `packages/nextjs/invoice`. All six apps pick it up through the shared packages.
