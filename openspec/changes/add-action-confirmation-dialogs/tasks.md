## 1. Shared Alert Dialog
- [x] 1.1 Copy the stock liqui Alert Dialog into `packages/nextjs/app-shell/src/liqui/` and export a shared confirmation component from `@invoice-builder/nextjs-app-shell`
- [x] 1.2 Replace every `window.confirm` call with the Alert Dialog

## 2. Confirm actions
- [x] 2.1 Confirm every remove or delete action before it runs
- [x] 2.2 Confirm every send-email action before it runs
- [x] 2.3 Confirm Generate statement and Generate new statement before they run

## 3. Checks
- [x] 3.1 Unit tests cover confirm and cancel for each action with 100% coverage; lint, ArchUnitTS, and size limits pass
