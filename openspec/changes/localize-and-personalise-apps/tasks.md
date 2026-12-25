## 1. Shared foundation

- [ ] 1.1 Add language resolution, cookie persistence, typed catalogues, and app terms in the shared Next.js packages
- [ ] 1.2 Add the language control and set `<html lang>` on the server
- [ ] 1.3 Make Burmese text readable with a font that covers Myanmar script

## 2. Interface text

- [ ] 2.1 Localize `app-shell` and `auth`
- [ ] 2.2 Localize `customer`, `customer-records`, `client-portal`, and `statement`
- [ ] 2.3 Localize `invoice`, `payments`, `payment-records`, and `workspace`
- [ ] 2.4 Localize the text in the six apps
- [ ] 2.5 Pass each app's terms to the shared packages

## 3. Checks

- [ ] 3.1 Test catalogue parity, and guard against new hardcoded interface text
- [ ] 3.2 Pass lint, typecheck, unit tests with 100% coverage, and architecture checks
- [ ] 3.3 `openspec validate localize-and-personalise-apps --strict` passes
