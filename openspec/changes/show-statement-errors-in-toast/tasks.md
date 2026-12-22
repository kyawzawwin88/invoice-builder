## 1. Statement error Toast
- [x] 1.1 Show action errors and stored failures in the shared error `Toast`, owned by the statement panel
- [x] 1.2 Remove the inline error text and keep the Failed badge, a neutral next step, Retry and Download PDF
- [x] 1.3 Show one Toast for each failure, and a new one when a retry fails again

## 2. Checks
- [x] 2.1 Unit tests cover generation, sending, retry, dismissal and polling failures with 100% coverage; lint, typecheck, ArchUnitTS, and size limits pass
