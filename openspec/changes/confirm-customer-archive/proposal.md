## Why
Issue #238 (https://github.com/kyawzawwin88/invoice-builder/issues/238): the Archive action on the customer detail page archives the customer on a single press. It should ask the user to confirm in the shared liquid glass Alert Dialog first, like the other actions covered by `add-action-confirmation-dialogs`.

## What Changes
- The Archive button on the customer detail page opens the shared liquid glass Alert Dialog (the existing `ConfirmSubmitButton` confirmation from `@invoice-builder/nextjs-app-shell`) before the archive action runs.
- The dialog names the action and the customer, offers an Archive confirm button and Cancel, and explains that the customer is hidden from the default list and can be unarchived later.
- Cancel or Escape performs nothing. Confirm runs the existing archive server action unchanged.
- Unarchive, delete, server actions, data, permissions and the active customer limit do not change.

## Impact
- Affected specs: action-confirmation
- Affected code: `packages/nextjs/customer` (customer detail view). All six apps pick it up through the shared package.
