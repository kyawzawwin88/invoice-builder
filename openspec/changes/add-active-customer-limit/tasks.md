## 1. Plan configuration

- [x] 1.1 Add the shared plan configuration (plan id, label, active customer limit) with a default plan
- [x] 1.2 Store the workspace plan; read a missing or unknown plan as the default

## 2. Enforcement (shared customer service)

- [x] 2.1 Count only non-archived customers
- [x] 2.2 Reject create, inline create and CSV import rows past the limit with a typed limit result
- [x] 2.3 Reject unarchive past the limit
- [x] 2.4 Admit writes with an atomic per-workspace reservation counter (`customer_active_counts`), released when the write fails or is unused; keep it in sync on archive, unarchive, create, import and delete
- [x] 2.4a Ensure the counter exists before archive and delete mutate, so a concurrent first create cannot build it from a census that excludes the change
- [x] 2.4b Preallocate customer ids; after a write error re-read what landed (stored ids, or the customer's active state) and keep those slots, keeping all slots if that read fails
- [x] 2.5 Leave list, view, edit and archive unaffected

## 3. UI

- [x] 3.1 Create form shows a role="alert" upgrade prompt
- [x] 3.2 Customer detail shows the prompt after a refused unarchive
- [x] 3.3 CSV import marks rows over the limit

## 4. Checks

- [x] 4.1 Unit tests keep 100% coverage, including the archive/delete-versus-first-create interleavings and lost-acknowledgment reconciliation
- [x] 4.2 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm arch`, `pnpm build` pass
- [x] 4.3 `openspec validate add-active-customer-limit --strict` passes
