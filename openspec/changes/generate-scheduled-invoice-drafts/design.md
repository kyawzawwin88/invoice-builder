## Decisions

- **Identity.** An invoice made from a series stores the series id and the billing period (`periodOf`, UTC `YYYY-MM`). A unique partial index on owner, series and period enforces one per period. A read-then-insert check alone is not enough, because QStash can deliver twice at once.
- **Retry.** A duplicate-key error on that index returns the existing invoice. It never overwrites it, so edits the user made to the draft survive.
- **Order.** For each due template: create or find the draft, then handle autopay, then advance. The schedule never advances before its draft exists.
- **Advance.** A template advances when its charge succeeded, failed, or was skipped because autopay is off. A pending charge does not advance; the next run finds the same draft. Advancing on skip prevents a period that already has a draft from being charged later when autopay is turned on. A schedule without defaults still advances only on succeeded or failed.
- **Shared rules.** The invoice package creates the draft through its existing validation, customer ownership check and server-side totals. The app only maps the stored defaults to that input.
- **Failure isolation.** A draft that cannot be created is counted, is not charged and does not advance. Other series and owners continue. The signed route then answers 500, so QStash delivers again.

## Rollback

Reverting the code leaves the source fields and index unused. Drafts stay ordinary invoices. Schedules already advanced stay advanced.
