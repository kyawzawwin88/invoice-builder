## Why

GitHub issue #287 (https://github.com/kyawzawwin88/invoice-builder/issues/287): all interface text is hardcoded English, and every app uses the same wording. A freelancer sees "Customer" in the side menu and "Customers" on the cards, but calls the people they bill clients.

## What Changes

- Add a global language setting with English (default) and Burmese, shared by all six apps.
- Move the interface text of every app and shared Next.js package into localizable message catalogues with complete English and Burmese entries.
- Give each app its own term for the people it bills, and use that term consistently in both languages.

## Decisions

- The language control sits beside the Theme control, which is the existing global setting, and is also available before sign-in. The choice is stored in a cookie with the same scope and lifetime as `ib-theme`, so it applies when the user switches apps on the same host. The server reads it, so pages render in the chosen language without a flash.
- URLs, stored data, enum values, event payloads, and code identifiers stay unchanged. User-entered content is never translated.
- Terms: Client in `freelancers`, `recruitment`, `b2b-services`, and `subcontractors`; Customer in `small-business` and `cross-border`.
- App-specific terms are passed to the shared packages as configuration. Shared packages gain no app-specific branches.

## Out of Scope

- Emails, generated PDFs, and CSV files. They go to other people or are data formats, so the language of the signed-in user is not a reliable choice for them. They keep their current English text.
- The pending state of the app picker, which issue #288 covers.

## Impact

- Affected spec: `localization` (new).
- Affected code: the Next.js packages under `packages/nextjs/` that render or return interface text, and the six apps.
