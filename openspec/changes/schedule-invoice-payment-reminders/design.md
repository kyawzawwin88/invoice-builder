## Decisions

- D1. One pure function, `reminderDayOf(reminderSchedule, dueDate)`, in the shared invoice package. It returns a `Date` or `null`.
- D2. Each preset yields at most one reminder: `on-due` on the due day, `after-N` on the Nth UTC calendar day after it. The result is 00:00:00.000Z of that day, so the time of day in the due date does not matter.
- D3. Timings are held in a map typed over every `REMINDER_SCHEDULES` value, so a preset without a timing fails the type check.
- D4. The day is derived from the invoice's current values on each call. No second copy is stored, so a changed preset or due date cannot leave a stale schedule.
- D5. A due date alone does not mean an invoice is issued: a numbered draft already has `issuedAt` and `dueDate`, and its due date still follows term edits. The function does not check status. The sender (#183) MUST check that the invoice is issued and still unpaid before it sends.

## Out of scope

Sending, balance rechecks, skipping paid or voided invoices, at-most-once delivery (#183), cron, events, emails, UI, new presets and customer default changes.
