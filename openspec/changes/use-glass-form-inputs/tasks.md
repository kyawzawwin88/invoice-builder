## 1. Shared package

- [x] 1.1 `GlassInput`, `GlassSelect`, `GlassTextarea` in `packages/nextjs/app-shell/src/glass-field.tsx`, exported from the package index with `GlassButton`
- [x] 1.2 `styles/glass-forms.css` for the form container, field surfaces, invalid state, focus ring, and form glass buttons (`--lq-*` / `--ib-*` tokens only)
- [x] 1.3 Unit tests for the components and the styles

## 2. Forms

- [x] 2.1 `CustomerForm` and `ContactForm` use the glass fields and `GlassButton`
- [x] 2.2 `InvoiceEditor` uses the glass fields and `GlassButton`; the invoice package depends on the app-shell package
- [x] 2.3 Tests assert every control and submit button sits on a glass surface

## 3. Docs and checks

- [x] 3.1 Update the DESIGN.md Forms rule
- [x] 3.2 lint, typecheck, test (100% coverage), arch pass
- [x] 3.3 `openspec validate use-glass-form-inputs --strict` passes
