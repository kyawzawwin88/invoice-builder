## Why

A ready draft can be issued by the server, but no page offers it. Users need to review a draft, issue it, and see its number and due date. Issue #170.

## What Changes

- The invoice detail page, which already shows the stored draft read-only, is the review step. A draft that passes the issuance check gets an **Issue invoice** button there.
- The button asks for confirmation first, then calls the existing `InvoiceService.issue` through a shared server action wired into all six apps.
- After issuing, the user is on the invoice's detail page, which shows the number and due date.
- The edit page of a draft links to the detail page so the user can review the saved draft.

## Decisions

- D1. No new review route. The detail page already shows every issued field and the outstanding errors.
- D2. The button shows only for a draft with no outstanding errors. The server checks again on issue, so a stale page cannot issue an incomplete draft.
- D3. A refusal keeps the user on the page and shows why. An unknown or another owner's id is a 404.
- D4. Issuing uses the stored draft as it is when the user confirms. The edit page link says that it reviews the saved draft.
- D5. Issue is the primary action on a ready draft. The button and dialog are the shared liquid glass components.

Out of scope: blocking edits and deletion after issuing (#171), due and payment status (#172), voiding (#173), sending on issue (#180). No migration and no change to the issue operation.
