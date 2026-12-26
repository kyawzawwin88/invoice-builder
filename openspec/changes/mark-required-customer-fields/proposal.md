## Why

The customer form does not show which fields are required (#313). A user who fills in the name and billing email learns that Address line 1 and Country are also required only after the save is rejected.

## What Changes

- The customer form marks every required field before the first submit, in visible text and for assistive technology.
- The form and the server validation read the required fields from one list, so the marks cannot differ from the rule.
- The required fields themselves do not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `customer`: adds a requirement that the customer form marks its required fields.

## Impact

- `packages/nextjs/customer`: the customer form, its messages, and the exported required-field list, with their unit tests.
- All six apps show the marks through the shared form when a customer is created, edited, or added in place. No stored data, API, or validation rule changes.
