## Why

Issue #135 (https://github.com/kyawzawwin88/invoice-builder/issues/135): the invoice form should use liquid glass inputs and form components. The fields and submit button already do (`use-glass-form-inputs`); the "Add new customer" control under the form is still a plain button.

## What Changes

- The invoice editor renders "Add new customer" with the shared `GlassButton` (same label, `type="button"`, same behaviour).

## Capabilities

### Modified Capabilities

- `app-shell`: glass form controls in the invoice editor.

## Impact

- `packages/nextjs/invoice/src/editor.tsx` and its test. Shared code only; no new tokens or styles.
