## Why

Issue #191 asks that approved hours and rates become draft invoice line items. #190 lets a user select approved timesheets on a draft, but the lines still have to be typed by hand.

## What Changes

- Add an explicit button in the selection card that turns the selected records into ordinary draft line items.
- The server builds each option's line (description, quantity, unit price), or a message saying why there is none, and sends it with the option.
- Add an optional source id to a draft line, so that converting again adds no duplicate, also after save and reopen.
- Remove converted lines when the invoice customer changes, and announce it.
- Row errors of the last save now stay on their row when rows are removed.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `invoice`: adds the conversion of selected records into draft lines.

## Impact

- `apps/recruitment`: the mapping from a timesheet and its placement to a line, and all its wording. The other five apps pass no such config and behave as before.
- `packages/nextjs/invoice`: conversion, the card button and status message, and the optional `sourceId` on a line.
- `packages/nextjs/workspace`: builds the lines on the server.
- `packages/nextjs/customer-records`: one owner-scoped query of one kind across customers.
- Stored data: optional `sourceId` on a draft line item. No migration. No new dependencies, events or external calls.

## Decisions

- D1. Conversion is an explicit button in the selection card. Ticking a box adds nothing.
- D2. The placement's rate is read as an hourly rate in the invoice currency, because a placement stores no unit or currency.
- D3. The server builds each option's line or problem message. The browser never computes hours or rates. Placements are loaded in one batched, owner-scoped query. A placement of another owner or customer counts as missing.
- D4. Shared packages stay generic. The mapping and all app wording live in the Recruitment domain folder and go through the selection config as an optional part. An app without it gets no button and no new behaviour.
- D5. A usable rate is greater than 0 with at most 2 decimals. Hours the row rules reject also give a message and no line. The existing row rules are reused.
- D6. A line's optional `sourceId` is carried through the form, stored and read back. A line without it is a typed line. It survives edits; deleting the line allows conversion again. It is only a duplicate hint and grants no authority: a malformed or overlong value is dropped without losing the row, and nothing is looked up through it. It stays off invoice detail data and issued snapshots. Linking issued lines to their source and blocking double billing across invoices stay in #192.
- D7. When the customer changes, the converted lines are removed, typed lines are kept and the removal is announced.
- D8. One status message after each conversion states how many lines were added, how many were already on the invoice, and which records could not be converted and why. The live region is in the page before its text changes. With nothing selected no line is added and the message says why.
- D9. A line stays if its timesheet later stops being approved. It is an ordinary draft line by then.

Out of scope: #192, #170, #171, timesheet import, payroll, currency conversion.
