# Worked examples

Five complete splits in the output format
[the SPIDR skill](../SKILL.md) defines, against the laters.com booking
domain. Read them for the shape of a finished split and for the judgement
calls, which are called out as notes.

The fourth example is a story that should not have been split, and the fifth
is an epic that needed three techniques at once. Those two are the ones worth
reading if you only read two.

## A notifications story, split on rules

### Story

**As a customer, I am reminded about my appointment before it happens.**
Too big: four channels, provider-configurable timing, quiet hours, time
zones, opt-out handling, and retries when a channel fails.

### Slices

1. **As a customer, I get one email 24 hours before my appointment** —
   *Rules* and *Data*: a fixed 24 hours, email only, the provider's time zone
   assumed, no quiet hours, no retry. End to end, and it proves the scheduling
   mechanism that every later slice depends on.
1. **As a provider, I choose how long before the appointment reminders go
   out** — *Rules*: restores configurable timing.
1. **As a customer, reminders respect my time zone** — *Data*: restores the
   time-zone handling the first slice assumed away.
1. **As a customer, I can turn reminders off** — *Rules*: the opt-out. Must
   land before release, since sending to people who have declined is not a
   thing we can do even briefly.
1. **As a customer, I get reminders by text as well as email** — *Path*: the
   second channel.
1. **As a customer, no reminder reaches me between 9pm and 8am** — *Rules*:
   quiet hours.
1. **As a provider, a reminder that fails is retried** — *Rules*: error
   recovery.

### Deferred

Configurable timing (2), time zones (3), opt-out (4, release blocker), text
channel (5), quiet hours (6), retries (7), push and voice channels (not
sliced — separate stories, since both need platform work).

### Where to start

Slice 1. The risk is the scheduler, not the channels: everything later assumes
we can reliably act on a future time, and nothing proves that until a reminder
actually arrives.

### Note

Opt-out is a relaxed rule that is also a release blocker, and the split says
so. That annotation is the difference between a deferral and a defect.

## A search story, split on paths

### Story

**As a customer, I can find a provider.** Too big: search by name, by service,
by location, by availability, with filters, sorting, and pagination.

### Slices

1. **As a customer, I can find a provider by typing their name** — *Path*:
   one route, exact-ish matching, first 20 results, no filters. The narrowest
   useful thing, and it stands up the whole search path from query to result
   card.
1. **As a customer, I can find providers by the service I want** — *Path*:
   the second route, which needs the service taxonomy and is the biggest of
   these.
1. **As a customer, I can find providers near me** — *Path*: location, which
   brings in geocoding and is nearly a separate feature. Size it on its own.
1. **As a customer, I can narrow results to providers free this week** —
   *Path* and *Data*: availability, which couples search to the calendar.
1. **As a customer, I can page through more than 20 results** — *Rules*:
   restores the limit the first slice imposed.

### Deferred

Service search (2), location (3), availability (4), pagination (5), sorting
and the filter panel (not sliced — raise once we know which routes people
use).

### Where to start

Slice 1, then slice 2. Name search is the cheapest way to get the result card,
the empty state, and the query plumbing settled, all of which the other
routes reuse.

### Note

Slices 3 and 4 are each arguably too large to be slices. That is a finding,
not a failure: say it in the presentation rather than pretending the split is
even. They need splitting again once they come up, which is the right time to
do it.

## A reporting story, split on interfaces and data

### Story

**As a provider, I can see how my business is doing.** Too big: six metrics,
charts, date-range comparison, CSV export, and a scheduled monthly email.

### Slices

1. **As a provider, I can see my bookings and revenue for this month** —
   *Data* and *Interfaces*: two metrics of six, as two numbers on a page, this
   month only. No chart, no comparison.
1. **As a provider, I can see the same figures for any month** — *Rules*:
   restores the date range.
1. **As a provider, I can see the other four metrics** — *Data*: the
   remaining metrics, which should be cheap if slice 1 built the aggregation
   generically. If it did not, this slice is where we find out.
1. **As a provider, I can see how this month compares with last** —
   *Rules*: comparison.
1. **As a provider, I can see bookings over time as a chart** —
   *Interfaces*: the same data, better presented.
1. **As a provider, I can export the figures as CSV** — *Path*: a second way
   out of the same data.

### Deferred

Date range (2), four metrics (3), comparison (4), chart (5), export (6),
scheduled email (not sliced — it is a notifications story, not a reporting
one).

### Where to start

Slice 1. It answers the question that decides everything else: can we compute
these figures from the booking data we already keep, at acceptable speed, or
do we need to pre-aggregate?

### Note

The scheduled email was in the original story and is not in the slices. It
left as its own story rather than silently vanishing. Dropping scope during a
split is legitimate; dropping it quietly is not.

## A story that should not have been split

### Story

**As a provider, I can mark an appointment as a no-show.** Brought to
refinement as a candidate for splitting because the epic above it was large.

### Slices

None. The story is one state change, one permission check, and one line of
display. The team sized it at under a day.

### Where to start

Build it.

### Note

The pull to split everything is strong once a team has learned SPIDR, and it
has a cost: this story could have been three — the state change, the
permission, the display — and every one of those would have been a layer or
task split dressed in SPIDR vocabulary. The techniques do not apply to a
story that already fits, and saying so is a correct answer.

Two signals that a story is already small enough: nobody disagreed about the
estimate, and nobody can name a rule worth relaxing.

## An epic that needed three techniques

### Story

**As a provider, I can take deposits on bookings so that no-shows cost me
less.** An epic, not a story: deposit rules per service, payment, partial
refunds against a cancellation policy, provider-side reporting, and
customer-facing wording in four languages.

### Slices

1. **Confirm partial refunds against our payment provider** — *Spike*: two
   days. Whether partial capture and partial refund work the way the
   cancellation policy needs them to decides the shape of slices 3 and 4. If
   they do not, this epic looks different.
1. **As a provider, I can require a fixed deposit on all my services, and
   customers pay it when booking** — *Rules* and *Data*: one deposit amount
   across every service rather than per-service, GBP only, English only, and
   no refunds at all — a cancelled booking keeps the deposit. Not releasable,
   and the fastest way to find out whether the money flow works.
1. **As a customer, cancelling outside the notice period refunds my deposit
   in full** — *Rules*: the first half of the policy.
1. **As a customer, cancelling inside the notice period refunds part of my
   deposit** — *Rules*: the second half, and the one the spike is about.
1. **As a provider, I can set a different deposit for each service** —
   *Data*: restores the per-service rule.
1. **As a customer, deposit wording appears in my language** — *Data*: the
   other three languages.

### Deferred

Full refunds (3), partial refunds (4), per-service amounts (5), languages
(6). Release blockers among them: slices 3 and 4, because taking deposits
with no refund path is not something customers can be exposed to, and slice 6
for the markets that require it.

Provider-side reporting on deposits taken, held, and refunded was in the epic
and is not a slice here. It is a reporting story with its own value, so it
leaves as its own item rather than riding along — the same call as the
scheduled email in the example above.

### Where to start

Slice 1, immediately followed by slice 2. The epic's risk is concentrated in
the payment provider's refund behaviour, and no amount of discussion settles
it.

### Note

Three techniques, in the order the skill recommends: Rules took out the most
work, Data took out the next most, and Spike came last in the thinking even
though it runs first in the plan. That inversion is normal — write the spike
when you discover which question the slices depend on, then put it at the
front of the build order.
