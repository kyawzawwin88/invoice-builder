## 1. Go worker

- [x] 1.1 Worker endpoint with signature check, strict request validation, size limits and the existing renderer
- [x] 1.2 Generated and failed answers through QStash, with a non-2xx status when publishing fails
- [x] 1.3 `dev` script and server entry point, and unit tests covering every statement

## 2. Jobs in the invoice package

- [x] 2.1 Zod event contracts and configuration
- [x] 2.2 Job store with a unique owner and invoice index and atomic start, retry, complete and fail writes
- [x] 2.3 Service: eligibility, request, retry, stale jobs, callback and download
- [x] 2.4 Callback route and download route

## 3. Apps

- [x] 3.1 Workspace wiring, and routes and action exported by all six apps
- [x] 3.2 PDF status, generate, retry and download controls from the shared liquid glass components
- [x] 3.3 `.env.example` and `README.md`

## 4. Checks

- [x] 4.1 Unit tests at 100% coverage, including concurrent requests, duplicate and late answers, and ownership
- [x] 4.2 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm arch` and `pnpm build`
- [x] 4.3 `openspec validate --all --strict`
