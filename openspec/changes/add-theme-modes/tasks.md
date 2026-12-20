## 1. Shared theme logic

- [x] 1.1 Add theme resolution, cookie persistence, and the pre-paint script to `packages/nextjs/app-shell`
- [x] 1.2 Add the accessible System / Light / Dark control and render it and the script from the shared shell
- [x] 1.3 Add `suppressHydrationWarning` to each app's `<html>`

## 2. Styles and docs

- [x] 2.1 Add light `--lq-*` tokens on `:root`, keep the dark tokens, and use a neutral canvas
- [x] 2.2 Update DESIGN.md

## 3. Checks

- [x] 3.1 lint, typecheck, unit tests with 100% coverage, and architecture checks show no new failures
- [x] 3.2 `openspec validate add-theme-modes --strict` passes
