## 1. Shared foundation

- [x] 1.1 Add language resolution, cookie persistence, typed catalogues, and app terms in the shared Next.js packages
- [x] 1.2 Add the language control and set `<html lang>` on the server
- [x] 1.3 Make Burmese text readable with a font that covers Myanmar script

## 2. Interface text

- [x] 2.1 Localize `app-shell` and `auth`
- [x] 2.2 Localize `customer`, `customer-records`, `client-portal`, and `statement`
- [x] 2.3 Localize `invoice`, `payments`, `payment-records`, and `workspace`
- [x] 2.4 Localize the text in the six apps
- [x] 2.5 Pass each app's terms to the shared packages

## 3. Checks

- [x] 3.1 Test catalogue parity, and guard against new hardcoded interface text
- [ ] 3.2 Pass lint, typecheck, unit tests with 100% coverage, and architecture checks
- [x] 3.3 `openspec validate localize-and-personalise-apps --strict` passes
