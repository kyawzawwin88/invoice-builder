## Why

Issue #182 asks to determine when reminders should run from the saved preset and invoice due date. The preset is stored on each invoice, but nothing turns it into a date.

## What Changes

- Add one shared function that returns the scheduled reminder day for a saved reminder preset and due date, or no reminder.
- Export it from the shared invoice package so reminder sending (#183) can use it.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `invoice`: adds reminder timing.

## Impact

`packages/nextjs/invoice`. No stored data, UI, event, email or dependency changes.
