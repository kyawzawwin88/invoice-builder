## 1. Notification

- [x] 1.1 Accept an idempotency key and pass it to Resend
- [x] 1.2 Report definite and unclear failures through a typed error, with unit tests

## 2. Delivery records

- [x] 2.1 Add the owner-scoped delivery store with its indexes and conditional writes
- [x] 2.2 Add the delivery service: start, settle, retry, stale attempts and the retry period
- [x] 2.3 Unit tests for every outcome, ownership, and concurrent submissions against MongoDB

## 3. Send and retry

- [x] 3.1 Record deliveries in the send action and add the retry action in all six apps through the shared packages
- [x] 3.2 Show deliveries, outcomes and retry on the invoice detail page with the shared liquid glass components
- [x] 3.3 Unit tests for the actions and page states

## 4. Checks

- [x] 4.1 Verify a failure, a retry and a repeated submission through a local Mailpit
- [x] 4.2 `pnpm lint`, `pnpm typecheck`, `pnpm test` at 100% coverage, `pnpm arch` and `pnpm build`
- [x] 4.3 `openspec validate --all --strict`
