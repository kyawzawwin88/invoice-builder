## Why

Issue #167 asks that an invoice require seller and customer billing details and at least one valid line item before issuance, with field errors shown before issuance. Today a draft has no seller details and saves with no line items.

## What Changes

- Add optional seller name and seller billing address to the invoice draft, edited in the shared invoice editor and shown on the detail page.
- Add an owner-scoped, server-side issuance check over the stored draft in the shared invoice package, reusing the draft and line-item rules.
- Show the outstanding errors of a saved draft next to the fields on the edit page and as a list on the detail page. They never block saving.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `invoice`: adds seller details, the issuance check and its notices.

## Impact

- `packages/nextjs/invoice`: new `issuance.ts`; changes to validation, service, actions, editor and detail view.
- `packages/nextjs/workspace`: the edit and detail pages run the check. All six apps get it through these packages.
- `packages/nextjs/app-shell`: DESIGN.md-consistent layout only, using existing classes and tokens.
- Stored data: two optional fields. No migration. No new dependencies, events or external calls.

## Assumptions (not stated in the issue)

- D1. The seller is stored on the invoice draft as seller name and seller billing address. A reusable seller profile or settings page is out of scope.
- D2. Seller fields are optional when saving a draft, limited to 200 and 1000 characters. Incomplete drafts still save.
- D3. Issuance rules are a separate server-side check on the stored draft, reusing the draft and row rules. #168 to #170 call it.
- D4. "Before issuance" means the outstanding errors of the saved draft are visible now, on the edit and detail pages.

Out of scope: Issue action, status change, numbering, dates, issued snapshot, PDF, email, tax IDs.
