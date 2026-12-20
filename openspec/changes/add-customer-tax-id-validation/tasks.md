## 1. Shared customer package

- [x] 1.1 `tax-id-status.tsx`: status type, labels, `TaxIdCheckText`
- [x] 1.2 `tax-id.ts`: ABN checksum, VIES Zod schemas, `createTaxIdChecker`
- [x] 1.3 Service: check on create, recheck on update when needed, `getDetail` returns the check
- [x] 1.4 Detail view and form show status and last-checked time
- [x] 1.5 Runtime wires the real checker

## 2. Workspace

- [x] 2.1 Detail and edit pages pass the saved check to the views

## 3. Tests

- [x] 3.1 Unit tests for the checker, the service and the views, with 100% coverage
