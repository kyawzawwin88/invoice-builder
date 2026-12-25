## Why

Issue #192: an issued invoice must link its lines to the timesheets they came from, and the same timesheet must not be billed on two issued invoices. Today the snapshot drops the source id and nothing stops a second invoice.

## What Changes

- The issued snapshot keeps each line's source id.
- Issuing claims the invoice's distinct source ids in one field of the same single-document write. A unique partial index on owner and that field rejects a second claim.
- The issuance check names the lines that are already billed, or that repeat a source, and says what to do. Issuing is refused until they are removed.
- Billed records are no longer offered for selection or conversion.
- Voiding releases the claim in the same write as the status change. The voided invoice keeps its link.
- A status change can no longer take a never-issued draft with sourced lines out of draft.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `invoice`: links issued lines to their source and blocks billing a source twice.

## Impact

- `packages/nextjs/invoice`: claim, index, lookup, issuance check, snapshot, selectable filter.
- `packages/nextjs/workspace`: passes the app's wording and the filtered selectable list.
- `apps/recruitment`: wording only. The other five apps behave as before.
- Stored data: optional `billedSourceIds` on an issued invoice and `sourceId` on snapshot lines. One new index. No migration, dependency, event or external call.

## Assumptions

- A1. A timesheet is billed when an issued invoice has a line whose `sourceId` is that timesheet. Selecting it or drafting it does not bill it. Issuing decides.
- A2. The issuing write stores the distinct source ids in one array field with a unique partial index on owner and that field. Billed sources are checked before a number is taken.
- A3. A draft with two lines from the same source is not issued.
- A4. Voiding releases the timesheets in the same write as the status change. The voided invoice keeps its line-to-source link. Payment, reversal and overdue changes release nothing.
- A5. Invoices issued since #191 have no claim but keep `sourceId` on their live lines. They count as billed, without a migration.
- A6. The link is stored server-side only. It is not in the detail data, PDF, email, client portal or other customer-facing output.
- A7. Shared packages name neither Recruitment nor timesheets. App wording goes through the selection config.
- A8. A `sourceId` comes from a form, so every lookup and claim is scoped to the signed-in owner.
- A9. A typed line has no source and cannot be checked. Editing a converted line's hours or rate keeps its link.

## Out of scope

Partial billing of one timesheet, locking or deleting timesheet records, credit notes, timesheet import, payroll, and other apps' sources (#193 to #198).
