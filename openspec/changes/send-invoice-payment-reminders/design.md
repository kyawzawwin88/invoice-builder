## Context

`reminderDayOf` gives an invoice's one reminder day; D5 of `schedule-invoice-payment-reminders` requires the sender to check that the invoice is issued and unpaid. `track-invoice-delivery` stores deliveries with a unique index on owner, invoice and key, and a signed scheduled route already runs autopay.

## Decisions

- D1. All six apps serve `POST /api/webhooks/reminder-run` through the shared workspace routes, and each reads only its own database. The signed scheduled route is reused with a setting name of its own, `REMINDER_RUN_BASE_URL` (per app `REMINDER_RUN_BASE_URL_<APP_ID>`). Autopay's settings are unchanged.
- D2. Only reminder days equal to the current UTC day are sent. Missed days are not sent later, so the first rollout sends no backlog. An hourly schedule is recommended, so that a later run sends what an earlier one did not reach.
- D3. The candidate query reads, across the app's owners, open invoices whose due date is the one day each preset can reach today, derived from the preset table. An index on `reminderSchedule` and `dueDate` bounds it.
- D4. Candidates are not trusted. Each invoice is read again for its owner and judged at the time of that read: stored as issued (also due soon or overdue), numbered, with a balance above zero and a reminder day of today. A draft, numbered or not, is never reminded. An invoice whose amounts were never stored has no known balance and is skipped. A payment made between that read and the provider call is not seen.
- D5. Recipients are the customer's saved To and CC, by the invoice email's rules, including the billing email of a customer without contacts. An archived customer who still owes is reminded. A missing customer or no usable address counts as skipped.
- D6. The email is text only: invoice number, customer name, the balance just read, due date and seller name. It needs no PDF.
- D7. The delivery key is `reminder-<reminder day>`, stored before the provider is called, so the existing unique index makes repeated, concurrent and redelivered runs send once. A failed or unconfirmed reminder stays and is not sent again.
- D8. A delivery gains an optional `kind: "reminder"`; a record without it is an invoice email. Retry rebuilds the invoice email, so the delivery service offers none for a reminder and refuses a request before storing an attempt or calling the provider. An unconfirmed reminder does not add the duplicate warning to a new invoice email.
- D9. The service says whether this call stored the delivery, so a run counts an earlier send or failure as `alreadyHandled`. When another email of the invoice is being sent, nothing is stored and the run counts `busy`.
- D10. The run handles invoices one at a time and returns counts only: `sent`, `failed`, `unconfirmed`, `skipped`, `alreadyHandled`, `busy`, `errors`. It logs nothing about a failure, as errors can carry recipients. It answers 500 only when `errors` is above zero, meaning something threw before a reminder was stored and a redelivery can still send it. Stored failures and `busy` answer 200. If the candidate query itself throws, the request fails.
- D11. The notifier is created before anything is stored, so a missing or unknown email setting is an error that a later run can recover from, not a stored failure. A setting that only the provider rejects is a stored failure.

## Rollback

The `kind` field and the index are additive. Delete the QStash schedules first, then revert. Reverted code would treat a stored reminder as an invoice email and offer Retry on a failed one, so before reverting remove the reminder deliveries or keep the retry refusal (`db.invoiceDeliveries.find({ kind: "reminder", status: { $ne: "sent" } })` lists those affected).
