## Why

Issue #134: the edit customer page is one long form. Invoice defaults, recurring invoices, notes, tags and payment behaviour compete for space in a single column, and notes, tags and autopay only appear on the detail page.

## What Changes

- The shared app shell gains a liquid glass Tabs component (`GlassTabs`) that follows the WAI-ARIA tabs pattern. `@liqui-design/glass` has no Tabs export, so it is built on `GlassSurface`.
- The edit customer page groups its content in five tabs, in this order: Invoice, Recurring Invoice, Notes, Tags, Payment behaviour. The identity fields (name, billing email, address, tax ID) stay above the tabs.
- Invoice holds the invoice defaults (currency, payment terms, tax rate, language). Payment behaviour holds the reminder schedule, payment insights and autopay. Recurring Invoice holds the app's recurring invoice form, or a short empty state when the app has none. Notes and Tags reuse the existing sections.
- Every panel stays mounted and inactive panels are hidden, so one save still submits the fields of hidden tabs. After a rejected save the first tab with a field error opens.
- Form submission, validation messages, the duplicate confirmation, the tax ID check, and workspace scoping and authorization are unchanged.

## Capabilities

### Modified Capabilities

- `app-shell`: liquid glass Tabs.
- `customer`: the edit page is organised in tabs.

## Impact

- `packages/nextjs/app-shell`: `glass-tabs.tsx`, `styles/tabs.css`, form styles also apply to `.ib-form-fields`.
- `packages/nextjs/customer`: `form.tsx` split into `form-fields.tsx`, `form-helpers.tsx`, `form-tabs.tsx`; `CustomerForm` takes optional `sections`.
- `packages/nextjs/workspace`: the edit page loads notes, tags, payment insights and autopay for the tabs.
- No data, API or app changes; the six apps need no code change. Rollback is to deploy the previous version.
- Out of scope: invoice form tabs (#135, #136), page content wrapper (#143), new recurring billing features.
