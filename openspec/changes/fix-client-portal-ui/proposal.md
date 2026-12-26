## Why

GitHub issue #301 (https://github.com/kyawzawwin88/invoice-builder/issues/301): a customer who opens the client portal from the emailed link lands on an ugly, disorganized page.

The portal pages render a bare `<main className="ib-portal">`. No stylesheet defines `ib-portal`, and the pages use no shared shell. The content therefore sits unpadded on the background photo, without a glass panel, a skip link, or the saved theme.

## What Changes

- The portal page renders in one centered liquid glass panel that is wide enough for the invoice table, built from the shared app-shell package.
- A header row holds the customer name and a secondary **Sign out** button. The statement figures, the invoice table and the language choice follow in that order.
- The invoice table is one bounded card. Amounts are right-aligned, and rows stack as labelled cards on phones.
- The invalid-link page renders in the same centered panel as sign-in.
- Portal data, sessions, links, payment availability and wording are unchanged.

## Impact

- Capabilities: `customer-client-portal` (ADDED). Affected code: `packages/nextjs/client-portal`, `packages/nextjs/app-shell`. All six apps receive the change through the shared packages.
- Uses default `--lq-*` tokens and existing glass components only.
