## Context

Create, CSV import and unarchive must never leave a workspace with more active customers than its plan allows, including when requests overlap or one stalls. MongoDB is standalone, so there are no transactions. An earlier lease-based lock failed this: a writer paused past its lease let a second request take the last slot, then resumed and wrote too.

## Decision

Enforce the limit with one atomic update on one document, so the admission decision is the write that enforces it.

- Collection `customer_active_counts`, document `{ _id: ownerId, active }`, behind the customer store (`active-counter.ts`).
- Lazy initialisation: when the document is missing, count the owner's non-archived customers and insert `{ _id, active }`. `_id` is unique, so when two requests initialise at once one insert fails with a duplicate key, is ignored, and both re-read the winner. Existing data needs no migration.
- Reserve `k` slots: `findOneAndUpdate`-style `updateOne({ _id, active: { $lte: limit - k } }, { $inc: { active: k } })`. No match means the limit is reached: refuse, nothing written. An unlimited plan increments without the condition.
- Then write: create inserts, import inserts the accepted rows, unarchive updates only a customer that is currently archived.
- Release what was not used with `$inc: { active: -k }`: the whole reservation when the write throws or matches nothing, or the part of an import that was not stored. After a failed bulk insert the store counts the rows that were stored, so the counter stays exact.
- Keep the counter in sync on every status change: archive decrements only when the update archived an active customer; delete decrements only when it removed an active customer; unarchive of an already active customer takes no slot.
- Import classifies rows against the remaining capacity, reserves for the accepted rows, and when another request took slots in between (reservation refused) classifies again against what is left.

The plan rule (which plan, which limit, the refusal) stays in `quota.ts`; MongoDB specifics stay in the store adapter.

## Residual risk

A process that dies between reserving and writing leaves the counter high. That is safe, since the workspace is never over its limit, but it can refuse a request that would have fit until the counter is rebuilt (delete the workspace's `customer_active_counts` document). A request that stalls after reserving holds its slot for as long as it stalls.

## Alternatives rejected

- Lease lock per workspace: not a fence; a stalled holder writes after its lease expired.
- Count then insert: lets overlapping requests pass the limit.
- Transactions: unavailable on standalone MongoDB.
