## Why

An invoice must keep what was issued. Today a ready draft can be checked and numbered, but nothing issues it, and pages read live draft fields and the live customer name. Issue #169.

## What Changes

- One owner-scoped `issue` operation: check the draft, then write status, number, dates and a snapshot in one conditional single-document update.
- New `issued` status ("Issued"), counted as issued and open (owed) wherever those status groups are used, including statements and the client portal.
- An invoice with a snapshot is shown (list, detail, customer grouping, invoice email) from the snapshot.

## Decisions

- D1. The write matches only the owner's draft with no snapshot, at the checked `updatedAt` and number. Otherwise the draft is read and checked again, at most 3 writes.
- D2. A snapshot marks an invoice as issued: repeating the operation returns the stored values and writes nothing, whatever the status is by then.
- D3. A draft that already has a number keeps its number and dates. Numbering is shared with `assignNumber`.
- D4. The customer's name comes through a port wired in the workspace package. A missing or blank name refuses the draft as incomplete; no number is consumed.
- D5. The snapshot holds seller name and address, customer id, name and billing address, currency, payment terms, tax rate, line items and totals.
- D6. Customer-scoped reads (customer tab, statement, portal, payment insights) group an issued invoice under the snapshot customer, so a later edit cannot move it to another customer. Customer deletion is refused for either id.
- D7. The invoice email reads the same values as the detail page, so its recipients match what the page shows.
- D8. No migration. Invoices without a snapshot read as before.

Out of scope: Issue action and review screen (#170); blocking edits and deletion (#171), so the edit form still shows live fields; due and payment status (#172); amounts in balances (#177); exchange rates (#200).
