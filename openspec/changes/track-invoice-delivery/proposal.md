## Why

GitHub issue #181 (https://github.com/kyawzawwin88/invoice-builder/issues/181): sending an invoice email (#180) leaves no record. After a reload the user cannot tell whether the invoice was sent, and pressing send again after a failure can email the customer twice.

## What Changes

- Each send of an invoice is stored as a delivery with its recipients, its attempts and their outcomes.
- The invoice's detail page shows its deliveries and their outcomes.
- A failed delivery can be retried to the same recipients. A sent delivery cannot be retried.
- Repeated and concurrent submissions of one send make one delivery.
- The email provider receives a stable idempotency key for each delivery, so a retry after an unclear outcome is not delivered twice.

Out of scope: automatic or scheduled retries, payment reminders (#183), provider webhooks for bounces and opens, and delivery records for statement or portal emails.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `notification`: invoice emails gain delivery records and safe retries. Written as ADDED requirements because no base spec exists yet. It extends the unarchived `email-issued-invoice-pdf` change.
