## Decisions

- **Contacts live on the customer document.** One read gets everything an invoice email needs, and the app's own database still owns the data. A customer without the field reads as having no contacts.
- **Concurrent edits.** Contacts are written back as one array. The write matches the customer's `updatedAt` from the read, so a change that landed in between makes the write fail with a "changed, try again" error and never drops it silently.
- **Rules after trimming.** One contact is validated alone (`validateContact`); the cross-contact rules (unique email, a To exists) run on the resulting set, so they hold for add, edit and remove alike.
- **Notifier port.** The send action depends on `Notifier.send`. The adapter is chosen from the environment when an email is sent, so an app without email settings still starts and only a send reports the missing setting.
- **Failure shape.** Provider errors surface only the HTTP status, not the provider's body, and never the key.
- **Not yet sent state.** Sending does not change the invoice. Delivery tracking, marking invoices sent, and QStash-based delivery are later work; the port is the seam for them.
