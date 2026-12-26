## Why

GitHub issue #183 (https://github.com/kyawzawwin88/invoice-builder/issues/183): an invoice can carry a reminder preset (`schedule-invoice-payment-reminders`) and its emails are recorded (`track-invoice-delivery`), but nothing sends the reminder. The user has to chase unpaid invoices by hand.

## What Changes

- A QStash-signed scheduled run in each app emails one reminder for each issued invoice whose reminder day is today and which still has a balance.
- Each invoice is read again immediately before its reminder is sent, so a paid or voided invoice is skipped.
- A reminder is stored as a delivery marked as a reminder, sent at most once, and never retried.
- The invoice page tells reminders apart from invoice emails.

Out of scope: new presets, several reminders per invoice, SMS or in-app reminders, customer reminder settings, autopay changes, automatic retries and provider webhooks.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `notification`: scheduled payment reminders. Written as ADDED requirements because no base spec exists yet. It builds on the unarchived `schedule-invoice-payment-reminders` and `track-invoice-delivery` changes.
