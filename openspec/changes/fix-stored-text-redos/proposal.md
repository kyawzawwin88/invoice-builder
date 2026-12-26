## Why

GitHub issue #309 (https://github.com/kyawzawwin88/invoice-builder/issues/309): CodeQL reports a high severity polynomial regular expression (`js/polynomial-redos`) in `packages/nextjs/customer/src/problem.ts`. The expression that recognises "It was already synced from another … record." backtracks on text that repeats the phrase, so a long stored message can hold up the server or the browser.

`storedText` passes the same text to `translateStored` in `packages/nextjs/app-shell/src/i18n/stored.ts`. It builds an expression with two or more lazy groups from a message template, and that expression also backtracks on the same input. Fixing only the reported line would clear the alert and leave the slow path in place.

## What Changes

- `storedText` recognises a wrapped reason without a backtracking expression.
- `translateStored` matches a stored message against a template without a backtracking expression.
- The text shown for every stored message stays the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `localization`: adds a requirement that translating stored messages takes time proportional to their length.

## Impact

- `packages/nextjs/customer/src/problem.ts` and `packages/nextjs/app-shell/src/i18n/stored.ts`, with their unit tests.
- All six apps use `translateStored` through shared packages. No visible text, stored data, API, or message catalogue changes.
