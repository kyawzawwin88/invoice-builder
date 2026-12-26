## Context

MongoDB may be standalone, so there are no multi-document transactions. Every guarantee rests on single-document writes and indexes.

Verified stored shape (A5): since #191 a draft line may carry `sourceId`. `writeIssue` sets status, number, dates and snapshot and leaves `lineItems` as they are. Only draft-only writes change `lineItems`. So every invoice issued by the previous version still holds its source ids in `lineItems.sourceId`, while `snapshot.lineItems` has none.

## Decisions

- D1. **Claim.** `writeIssue` also stores `billedSourceIds`, the distinct source ids of the lines, only when there is at least one. Index `{ownerId, billedSourceIds}`, unique, partial on `billedSourceIds` being a string.
- D2. **Lookup.** A source is billed when another invoice of the owner claims it, or is not void, has left draft (status or snapshot) and has a line with it. The second branch covers invoices issued without a claim. A claim counts whatever the status, so lookup and index never disagree.
- D3. **Check.** The lookup is part of the issuance check. It therefore runs before a number is taken, and the existing "Before you can issue" list and row errors show the affected lines. No new UI component.
- D4. **Losing a race.** A duplicate key on the claim index (told apart from the number index by its key pattern) writes nothing. The existing retry loop reads the draft again, the lookup finds the winner, and the refusal names the lines. The loser may leave a gap in the numbers, as a lost race already can.
- D5. **Retry of the winner.** The lookup ignores the invoice being checked, and an issued invoice still returns what was first issued.
- D6. **Void.** `writeVoid` unsets `billedSourceIds` in the update that sets `void`. `lineItems` and the snapshot keep the link.
- D7. **Status changes.** `setStatusOwned` will not take a draft without a snapshot but with sourced lines out of draft, because that would skip the claim. No app calls it today.
- D8. **Snapshot.** Snapshot lines keep `sourceId`. This supersedes the part of #191's D6 that kept it off the snapshot. The detail data strips it and the PDF payload picks its fields.
- D9. **Selection.** Billed records are left out of the selectable list, for both the editor and the save check. A saved draft that selected one opens with the existing stale warning, and its line gets the row error.
- D10. **Wording.** The billed and repeated messages have generic shared defaults. Recruitment replaces them through its line conversion config.

## What is guaranteed by what

| Case | Guarantee |
| --- | --- |
| Two invoices issued by this version, at any time, also concurrently | Unique index |
| A source already billed by the previous version (no claim) | Lookup |
| The same source twice on one draft | Issuance check (a unique multikey index does not reject repeats inside one document) |

Remaining race: while instances of the previous version still run during a rollout, one of them writes no claim. If it and this version issue the same source at the same moment, both can succeed. The window closes when the rollout finishes. A backfill was rejected: it needs a migration step and can fail on data already billed twice.

Rollback: the previous version ignores `billedSourceIds`. A void made by it keeps the claim, so after rolling forward that source stays blocked and is reported as billed on the void invoice. This fails closed. Recovery is to unset `billedSourceIds` on void invoices.

## Index safety

No existing document has `billedSourceIds`, so the partial index starts empty and cannot fail on existing duplicates. If it still cannot be created (permissions, a conflicting index, the database down), `ensureIndexes` rejects, the runtime does not start, and every invoice request fails until it succeeds. Nothing issues without the index.

## Risks

- Two invoices that already billed the same source before this change stay as they are. The lookup blocks a third.
