## Why

Issue #11 (https://github.com/kyawzawwin88/invoice-builder/issues/11) asks that customer records are validated on the server, that each error appears beside its field, and that a user is warned before creating a customer who looks like an existing one.

## What Changes

- Keep server-side validation of required fields and email format in the shared customer service, and show each error beside its field with `aria-invalid` and `aria-describedby`.
- Add a duplicate check: when the name or billing email matches another customer of the same owner in the same app, the save is held and a warning appears beside the matching field, with a "Save anyway" button.
- The warning applies to create, edit, and the inline add in the invoice editor, in all six apps, through the shared `@invoice-builder/nextjs-customer` package.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `customer`: adds field-level error and duplicate-warning requirements to the capability introduced by `add-customer-management`. Because that capability is not yet in `openspec/specs`, the changes are written as ADDED requirements.

## Impact

- `packages/nextjs/customer`: new `duplicates.ts`; `service.create` and `service.update` take a `confirmed` flag and may return `warnings`; form and actions carry warnings and the confirm step.
- `packages/nextjs/app-shell`: one `.ib-warning` style.
- No app code, schema, or index change. No cross-app import or cross-boundary communication.

## Assumptions

See `design.md`.
