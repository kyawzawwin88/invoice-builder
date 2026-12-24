## Why

Issue #168 asks for unique invoice numbers within a numbering scope, a recorded issue date and a due date derived from payment terms. The list, search and detail page already show these fields, but nothing assigns them.

## What Changes

- Add one owner-scoped service operation that runs the issuance check and then assigns a number, issue date and due date to a ready draft.
- Allocate numbers from a per-owner counter, backed by a unique index on owner and number.
- Recalculate the due date of a numbered draft when an edit saves new payment terms.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `invoice`: adds number and date assignment.

## Impact

- `packages/nextjs/invoice`: new assignment and number-persistence modules; the draft update becomes one pipeline update; the runtime creates the index. All six apps get it through this package, each in its own database.
- Stored data: a counter collection `invoice_number_counters` and a unique partial index on invoices. No migration. No new dependencies, events or external calls.
- Rollback: the previous code ignores the counter and the index and keeps reading the assigned fields.

## Decisions

- D1. Numbering scope is one owner within one app (`ownerId` in that app's database). Two owners, or two apps, may both have INV-0001.
- D2. The format is `INV-` plus the sequence padded to at least 4 digits, starting at 1 and growing past 9999 without truncation. There are no settings.
- D3. A per-owner counter incremented atomically allocates the sequence, backed by a unique partial index on (`ownerId`, `number`) for string numbers only. Unnumbered invoices are not migrated. Numbers are never reused. Gaps are allowed when a request fails or loses a race.
- D4. One service operation: run the issuance check; if the draft already has a number, return the stored values; otherwise allocate a number and write number, issue date and due date in one conditional write that matches only that owner's unnumbered draft at the checked version. On a mismatch it re-checks and retries at most 3 writes, reusing the allocated number. Refusals found by the check consume no number. A numbered draft later made incomplete is refused as `incomplete` with its values unchanged; a numbered non-draft as `not-draft`.
- D5. The issue date is the server clock's time. The due date is the issue date plus the stored payment terms in UTC calendar days; 0 means the same day.
- D6. No status change, UI or server action. #169 owns the issued state and snapshot and #170 the action. A later draft edit never changes the number or issue date and recalculates the due date from the stored issue date and the new terms, in the same atomic update. An unnumbered draft's edit writes no number or dates.

Out of scope: issued status, issued snapshot, Issue action, edit and delete restrictions (#171), PDF, email, configurable or gapless numbering.
