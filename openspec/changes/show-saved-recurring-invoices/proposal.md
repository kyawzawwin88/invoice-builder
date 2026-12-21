## Why
A saved recurring invoice never shows on the customer page. The app writes schedules, but nothing reads them back. Users press Save again and create duplicates, and each duplicate is charged when autopay is on.

## What Changes
- The Recurring Invoice tab lists the customer's saved schedules: next due date, how often they repeat and the amount.
- Saving refreshes the list and empties the form, so a second click does not add the same schedule again.

## Impact
- Affected specs: customer
- Affected code: `apps/freelancers/src/domains/recurring-invoicing`. No stored data changes.
