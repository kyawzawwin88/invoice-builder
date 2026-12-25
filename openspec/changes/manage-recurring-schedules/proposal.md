## Why
Issue #186 (https://github.com/kyawzawwin88/invoice-builder/issues/186) asks freelancers to pause and resume a recurring schedule and to see its next scheduled run. Today a schedule is paused only by opening its edit form, changing a Status field and saving the whole form. The list shows a past date as the next one when a schedule is overdue, and says nothing about the next run of a paused schedule.

## What Changes
- Each row's menu in the Recurring Invoice tab offers **Pause** for an active schedule and **Resume** for a paused one.
- Pausing and resuming change only the paused state and, on resume, the next due date. They never save other form fields.
- Each row states its next scheduled run, that it is due now, or that no run is scheduled while it is paused.
- The Status field leaves both edit forms. Saving an edit keeps the schedule paused or active as it is stored.

## Capabilities

### Modified Capabilities

- `customer`: direct pause and resume controls, and the next scheduled run, on the Recurring Invoice tab.

## Impact
- `apps/freelancers`: the recurring-invoicing domain, one server action and the customer section.
- `packages/nextjs/app-shell`: `ListDetail` accepts optional extra menu items per row. Contacts and Notes are unchanged.
- No stored field is added and no migration is needed.
- Out of scope: the scheduled run itself, its trigger, drafting, charging, sending, reminders and other apps.
