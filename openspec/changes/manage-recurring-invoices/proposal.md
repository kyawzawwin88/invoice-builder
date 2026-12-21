## Why
A customer can have several subscriptions. The Recurring Invoice tab could add and list schedules, but not name, change, pause or stop one.

## What Changes
- The tab shows the list beside one form, like Contacts and Notes. Each row opens a menu with **Edit** and **Remove**.
- A schedule can have a name, and can be paused and resumed.
- **Remove** asks first and ends the schedule. Its record, past charges and invoices stay.
- `ListDetail` accepts `removeQuestion` for a removal without Undo.

## Domain rules
- A customer has any number of schedules. Each schedule charges a billing period at most once; the charge key stays schedule id + period.
- A paused or removed schedule is never charged.
- A resumed schedule skips the periods it was paused for. Its next due date moves to the first one from today on.
- Setting the date back to a period that was already charged does not charge it again.

## Stored data
`recurring_schedules` gains the optional fields `name`, `pausedAt` and `removedAt`. Documents without them are active and unnamed, so there is no migration. If this change is rolled back, older code ignores `pausedAt` and `removedAt`, and would charge paused and removed schedules again.

## Impact
- Affected specs: customer
- Affected code: `apps/freelancers/src/domains/recurring-invoicing`, `packages/nextjs/app-shell`
