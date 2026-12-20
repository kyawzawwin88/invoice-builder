## Why

Issue #136: adding a customer from the invoice form shows the new customer form inline, which pushes the page around and hides the invoice context. It should open in a liquid glass Drawer.

## What Changes

- The shared app shell gains a liquid glass Drawer (`GlassDrawer`) built on `GlassSurface`, because `@liqui-design/glass` has no Drawer export. It is a modal dialog that slides in from the inline-end edge.
- The invoice editor opens the new customer form in that Drawer when the user clicks "Add new customer". Saving a customer closes the Drawer and selects the new customer on the invoice, as before.
- Closing the Drawer without saving discards the unsaved customer form, with no confirmation.
- Customer validation and errors, duplicate handling, workspace scoping and authorization, and invoice form state and submission are unchanged.

## Capabilities

### Modified Capabilities

- `app-shell`: liquid glass Drawer.
- `invoice`: add a customer from the invoice form in the Drawer.

## Impact

- `packages/nextjs/app-shell`: `glass-drawer.tsx`, `styles/drawer.css`, export from `index.ts`.
- `packages/nextjs/invoice`: `editor.tsx` renders `renderAddCustomer` inside the Drawer.
- No data, API or app changes. Rollback is to deploy the previous version.
- Out of scope: customer edit form tabs (#134), page content wrapper (#143), app-wide UI changes (#148).
