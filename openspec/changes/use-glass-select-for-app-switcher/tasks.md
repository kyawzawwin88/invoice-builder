## 1. Shared package

- [x] 1.1 Replace the Combobox in `app-switcher.tsx` with a Base UI `Select` whose trigger is a `LiquiGlass` surface and whose popup stays in `GlassSurface`
- [x] 1.2 Select trigger, popup, item, and focus-ring styles in the shared `styles.css` (`--lq-*` tokens only); remove unused Combobox styles
- [x] 1.3 Tests for value, listing, selected mark, submit, no-op on current app, keyboard, accessible name

## 2. Docs

- [x] 2.1 Update the DESIGN.md nav app selection rule to the glass Select

## 3. Checks

- [x] 3.1 lint, typecheck, test (100% coverage), arch pass
- [x] 3.2 `openspec validate use-glass-select-for-app-switcher --strict` passes
