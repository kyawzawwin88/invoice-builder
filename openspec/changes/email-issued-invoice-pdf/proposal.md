## Why

GitHub issue #180 (https://github.com/kyawzawwin88/invoice-builder/issues/180): an invoice email today is a plain-text message with no attachment, and it can be sent for a draft. #179 made the PDF of an issued invoice available. Users need to review who will be billed and send that PDF.

## What Changes

- The invoice email attaches the stored, ready PDF of the issued invoice.
- Only an issued invoice with a ready PDF can be emailed. Drafts and void invoices are refused by the server and offer no send control. The edit page no longer offers the send step.
- Before sending, the user reviews the To and CC recipients, the invoice number and the attachment name, and confirms.
- The subject and body use the issued invoice's stored values.
- Local delivery is verified through Mailpit.

Out of scope: delivery records, retries and duplicate-send protection (#181), payment reminders (#183), scheduled sends, changes to the PDF, new recipient types, and statement or portal emails.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `notification`: invoice emails carry the issued PDF and are limited to issued invoices. The base capability is in the unarchived `add-customer-contacts` change; this change replaces its "Send invoice email" requirement, written as an ADDED requirement because no base spec exists yet, and keeps its recipient and transport requirements.
