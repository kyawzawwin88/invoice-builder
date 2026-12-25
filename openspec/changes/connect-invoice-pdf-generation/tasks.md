## 1. Go worker

- [ ] 1.1 Worker endpoint with signature check, strict request validation, size limits and the existing renderer
- [ ] 1.2 Generated and failed answers through QStash, with a non-2xx status when publishing fails
- [ ] 1.3 `dev` script and server entry point, and unit tests covering every statement

## 2. Jobs in the invoice package

- [ ] 2.1 Zod event contracts and configuration
- [ ] 2.2 Job store with a unique owner and invoice index and atomic start, retry, complete and fail writes
- [ ] 2.3 Service: eligibility, request, retry, stale jobs, callback and download
- [ ] 2.4 Callback route and download route

## 3. Apps

- [ ] 3.1 Workspace wiring, and routes and action exported by all six apps
- [ ] 3.2 PDF status, generate, retry and download controls from the shared liquid glass components
- [ ] 3.3 `.env.example` and `README.md`

## 4. Checks

- [ ] 4.1 Unit tests at 100% coverage, including concurrent requests, duplicate and late answers, and ownership
- [ ] 4.2 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm arch` and `pnpm build`
- [ ] 4.3 `openspec validate --all --strict`
