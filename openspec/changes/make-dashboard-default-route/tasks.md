## 1. Default route

- [x] 1.1 Redirect signed-in `/` to `/dashboard` in the shared auth proxy
- [x] 1.2 Remove unreachable root pages and `EntryContent` from the six apps
- [x] 1.3 Update unit tests (proxy, layout, entry)

## 2. Checks

- [x] 2.1 lint, typecheck, test (100% coverage), arch, build pass
- [x] 2.2 `openspec validate make-dashboard-default-route --strict` passes
