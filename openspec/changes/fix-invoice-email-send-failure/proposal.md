## Why

GitHub issue #260 (https://github.com/kyawzawwin88/invoice-builder/issues/260): sending an invoice by email shows "fetch failed".

Two defects in the `notification` package lead to this:

- `createNotifier` recognises only `recording` and `mailpit`. Any other `NOTIFICATION_TRANSPORT` value, such as a misspelling of `mailpit`, silently selects the production Resend adapter. A local setup then calls the live provider instead of Mailpit.
- Neither HTTP adapter handles a failed connection. The runtime's raw `fetch failed` message reaches the invoice page and does not say what to fix.

## What Changes

- An unrecognised `NOTIFICATION_TRANSPORT` fails with a message that names the variable and the accepted values. Nothing is sent.
- `resend` becomes an accepted explicit value. An unset or empty value still selects Resend.
- A connection failure in either HTTP adapter gives a message that says which mail service could not be reached.
- `.env.example` lists the accepted values.

Out of scope: retries, delivery tracking (#181), PDF attachments (#180), and changes to recipients or the email body.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `notification`: adds transport validation and connection failure requirements. The base capability is still in the unarchived `add-customer-contacts` change, so these are ADDED requirements.
