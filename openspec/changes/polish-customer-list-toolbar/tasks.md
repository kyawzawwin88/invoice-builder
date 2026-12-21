## 1. Implementation

- [x] 1.1 Drop the visible search label; name the search box with `aria-label="Search customers"`; adjust `.ib-search` layout
- [x] 1.2 Add `Toast` to `@invoice-builder/nextjs-app-shell` on `GlassSurface` with `--lq-*` tokens; export it from the index
- [x] 1.3 Disable the export button and show an in-button indicator while the export starts or runs; re-enable on every outcome
- [x] 1.4 Show the Toast for export success, job failure, missing job, and start failure; remove the inline status and alert spans
- [x] 1.5 Cover the label, busy state, Toast tones, roles, dismiss and timeout, and every export outcome in tests
- [x] 1.6 Update `DESIGN.md`
