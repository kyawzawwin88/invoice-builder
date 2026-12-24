## Why

Issue #190 asks that users select approved timesheets for the invoice customer. The Recruitment app records no timesheets today, so it has nothing to select.

## What Changes

- Add a `timesheet` record kind to the Recruitment app. Users record and approve timesheets in the existing customer records UI.
- Add an optional, data-driven record selection to the shared workspace pages and actions. An app passes which record kind, which field and value make a record selectable, how to label it, and the texts to show.
- Show the selectable records of the invoice customer in a card of the shared invoice editor, and store the chosen ids on the draft.
- Check every submitted id on the server on create and update.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `invoice`: adds the selection of the customer's approved records on a draft.

## Impact

- `apps/recruitment`: timesheet record kind and selection config. The other five apps pass no config and behave as before.
- `packages/nextjs/invoice`: a port for selectable records, the server check, the editor card and one stored field.
- `packages/nextjs/workspace`: wires the port and loads the options.
- `packages/nextjs/customer-records`: one owner-scoped query across customers; the runtime no longer caches the kinds it was first created with.
- `packages/nextjs/app-shell`: a controllable `GlassCheckbox` and layout CSS with existing tokens.
- Stored data: optional `selectedRecordIds` array on invoices. No migration. No new dependencies, events or external calls.

## Assumptions (not stated in the issue)

- D1. No timesheets exist, so a `timesheet` record kind is added. Fields: name, placement, period start, period end, hours, status (`Pending` or `Approved`). Approving means setting the status to `Approved`.
- D2. The extension point is generic and data-driven. Shared packages name neither Recruitment nor timesheets. An app without a config has no UI and no stored field, and a submitted id is rejected.
- D3. The invoice package does not import customer-records; the invoice service takes a port.
- D4. The options of all listed customers load with the page through one owner-scoped query. Only id, label and detail reach the browser.
- D5. A selection that is later unapproved or removed never stops the draft opening. The editor shows a notice and leaves those ids out of the next save. One that becomes invalid while the editor is open makes the save fail with an error.
- D6. Ids are stored as `selectedRecordIds`, without duplicates. A missing field reads as empty; clearing stores an empty array.
- D7. The error shows in the selection card and is announced.

Out of scope: invoice lines from hours (#191), double-billing prevention (#192), payroll, timesheet import, multi-step approval.
