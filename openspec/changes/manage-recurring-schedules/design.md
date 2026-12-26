## Decisions

- **Own write.** Pause and resume use a store operation scoped to owner, customer and schedule. It writes `pausedAt` and, on resume, `nextDueAt`. It is conditional on the state it read, so a repeated or concurrent request changes nothing further and does not move the date twice.
- **One control.** The Status field is removed from the edit forms. With two controls, an edit form opened before a pause would resume the schedule when saved.
- **Resume.** The existing rule stays: the next due date becomes the first one from today (UTC) on, counted from the stored date, so missed periods are neither drafted nor charged.
- **Next run.** The run trigger is configured outside the app, so the page shows the UTC due date and no time of day. A date of today or earlier on an active schedule reads as due now, because the next trigger handles it.
- **Run in progress.** A pause does not cancel a draft or charge that a run has already started. It stops every later run.

## Rollback

Reverting the code restores the Status field. Stored records keep the same fields and meaning.
