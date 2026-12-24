## Why

An issued invoice can still be edited: the edit write matches only the id and the owner, and the detail page always offers **Edit**. Drafts cannot be deleted at all. Issue #171.

## What Changes

- The server edits or deletes an invoice only while it is a draft: status draft and no issued snapshot. The condition is part of the single database write, so it also holds against a concurrent issue.
- A refused edit or delete writes nothing and says that the invoice is no longer a draft, also when the submitted fields are invalid.
- The detail page shows **Edit invoice** and a new confirmed **Delete invoice** only on drafts, in all six apps.
- `/invoices/{id}/edit` redirects to `/invoices/{id}` for an invoice that is not a draft.

## Supersedes

- `add-invoice-detail-page`, requirement "Invoice detail actions": the edit link is no longer unconditional. It is offered on drafts only.

## Decisions

- A1. The rule is a condition of the write (owner, status draft, no snapshot), not only a check before it.
- A2. A refusal writes nothing and says the invoice is no longer a draft. An unknown, malformed or other owner's id gives not-found.
- A3. The edit page of an invoice that is not a draft redirects to its detail page.
- A4. Delete is permanent, confirmed, offered on the detail page only, and returns to `/invoices`.
- A5. Invoices issued before snapshots are read-only too. No migration.
- A6. A number held by a deleted draft is never reused; the counter already behaves so.
- A7. Deleting a generated recurring draft removes the document and leaves no tombstone. Once the series has advanced, the scheduled run does not revisit that period, so the draft stays deleted. While the series has not advanced (interrupted run or pending charge), the next run creates that period's draft again; at most one exists. The same applies if the user moves the series' next due date back to that period. `createForSeries`, the recurring store and the scheduled run are unchanged.

Nothing else refers to a draft: the chosen record ids are stored on the invoice itself and records keep no invoice id, so deleting a draft frees nothing and leaves nothing behind.

## Capabilities

### Modified Capabilities
- `invoice`: editing and deleting are limited to drafts; drafts can be deleted.

## Impact

`packages/nextjs/invoice` (store, service, actions, views), `packages/nextjs/workspace` (invoice pages and actions), and each app's `src/app/actions.ts`. No new dependencies, tokens, events or stored fields.

Out of scope: due and payment status (#172), void (#173), payments (#174 to #176), email (#180, #181), recurring schedule management (#186).
