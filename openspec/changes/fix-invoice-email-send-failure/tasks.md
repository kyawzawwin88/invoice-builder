## 1. Notifier

- [x] 1.1 Add failing tests that reproduce issue #260: a misspelled transport selects Resend, and a rejected `fetch` surfaces "fetch failed"
- [x] 1.2 Reject an unrecognised `NOTIFICATION_TRANSPORT` and accept `resend` explicitly
- [x] 1.3 Report a connection failure in the Mailpit and Resend adapters without the runtime's error text
- [x] 1.4 Confirm that the invoice, statement and client portal send paths return a failure instead of throwing

## 2. Docs and checks

- [x] 2.1 List the accepted transport values in `.env.example`
- [x] 2.2 Pass lint, typecheck, 100% unit coverage and the architecture checks
