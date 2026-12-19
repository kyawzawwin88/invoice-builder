---
name: spidr-technique
description: Split a user story, epic, or backlog item that is too big, using SPIDR — Spike, Path, Interfaces, Data, Rules — into vertical slices that each still deliver value. Use this whenever a story will not fit in an iteration, sprint planning or backlog refinement stalls on size, an estimate comes back as "too big" or two estimates disagree wildly, or someone asks how to break down, slice, carve up, phase, or decompose a feature, epic, ticket, or requirement. Load it even when the request never says "user story" — "this ticket is huge", "how do we ship this incrementally?", "what is the smallest thing we could build first?", and "can we get something in front of users sooner?" are all this skill. It also names the splits that look like progress and are not; by architectural layer, by task, by CRUD verb, or into a pile of spikes.
---

# SPIDR story splitting

This skill splits a backlog item that is too big into slices a team can finish,
using the five techniques Mike Cohn collected as SPIDR: Spike, Path,
Interfaces, Data, and Rules. It is for the moment when a story is clearly too
large and the pull is to break it along the lines the code happens to follow —
one story for the database, one for the API, one for the screen — which
produces pieces nobody can use and nobody can demonstrate.

The five names are easy. The judgement is not, and that is what most of this
skill is about: which technique the story in front of you is asking for, how
small to stop, and how to tell a slice from a task.

The thing to carry away, if you read nothing else: **a slice goes through
every layer it touches**. Splitting is about narrowing what the story covers —
fewer data types, one route in, a relaxed rule, a plainer screen — never about
separating the parts of the stack from each other.

## Does the story need splitting

Splitting a story that already fits costs more than it returns, so check
first:

- The team can finish it comfortably inside one iteration. Leave it alone.
- The story already contains its own split. A story with "and" in it, or with
  a bulleted list of behaviours, has been written as several stories joined
  together. Separate them and stop; SPIDR has nothing to add.
- Nobody can estimate it, and the disagreement is about facts rather than
  effort. That is ignorance, not size. Go to Spike.
- It is too big and the shape is unclear. That is the case this skill is for.

## The five techniques

| Letter | Technique | The question it asks |
| --- | --- | --- |
| S | Spike | What do we genuinely not know yet? |
| P | Path | If there are several ways through this, which one first? |
| I | Interfaces | What is the plainest interface that still works? |
| D | Data | Which data could we not support yet? |
| R | Rules | Which rule could we relax for now? |

[techniques.md](references/techniques.md) covers each one properly: the
signals that point to it, how to apply it, what it costs, and the traps.

## Reading the story for the technique it wants

The wording of a story usually names its own splitting axis. This is the
fastest way in.

| What you see in the story | Reach for | Because |
| --- | --- | --- |
| "or", a list of channels, providers, or ways in | Path | Each route through the story is already a slice |
| "all", "any", "every", a list of types, formats, currencies, locales | Data | Support one kind first, the rest become later slices |
| "must", "unless", "only if", validation, compliance, limits, quotas | Rules | Relax the rule now, honour it before release |
| Two browsers, mobile and desktop, drag-and-drop, "polished", "like X does it" | Interfaces | Ship the plain version, enrich it in later slices |
| "we don't know", build versus buy, estimates that disagree several-fold | Spike | The story is big because of ignorance, not work |

A story often answers to two or three of these at once, and the slices that
come out are the better for it. Combining Data and Rules — one currency, no
refunds yet — usually produces the smallest honest first slice.

## The order to try them in

Work through the questions in this order. It is a checklist rather than a
ranking, and you will rarely use all five on one story.

1. **Which rule could we relax for now?** Rules tend to remove the most work
   for the least loss of usefulness, because a rule is often most of the code
   and none of the point.
1. **Which data could we not support yet?** A handful of data types usually
   carry most of the complexity. Drop them and the story shrinks sharply while
   still working end to end.
1. **Which single way in could we build first?** Alternate paths are the most
   visible split and the easiest to agree on.
1. **What is the plainest interface that still works?** Useful, but watch the
   cost below.
1. **What do we genuinely not know?** Last, always.

Spike goes last for a reason worth stating plainly: the other four leave a
slice someone could use, and a spike leaves none. It produces knowledge, which
is sometimes exactly what you need and never what you ship. A backlog whose
next three items are all spikes is a backlog with no value in it.

## What a good slice looks like

- It goes through every layer it needs to. A slice that stops at the API is
  not a slice.
- Someone could use it. Note that this is a lower bar than releasing it — the
  version with one currency and no refunds is genuinely useful to build and
  demonstrate even though you would not put it in front of customers. Build
  in that order anyway; what you lose by not releasing it, you gain by finding
  out early whether the shape works.
- It is demonstrable at a review, by someone describing what a person can now
  do.
- It is a story, not a step. "Design the booking screen" is a task, and tasks
  live under a story rather than beside it.
- It contains no machinery you could do by hand once. Narrowing a story tends
  to pull in a mechanism that makes the narrow version comfortable — an
  importer, a provisioning rule, a migration script, a generator of defaults.
  Ask what you would do instead if it did not exist. When the answer is "set it
  up by hand for the first customer", the mechanism is a later slice and the
  slice in front of you is still too big. This one is easy to miss, because the
  machinery feels like part of the story rather than scope, and it usually
  costs more than the thing it serves.
- Taken together the slices add up to the original, with nothing invented and
  nothing quietly lost.
- Everything deferred is written down as a later slice. A relaxed rule that
  only lives in someone's memory is a defect with a delivery date.

On size: aim for slices the team can finish in a couple of days, which from a
sprint-sized story usually means two to eight of them. Sixteen alternate paths
rarely means sixteen stories — group them until each slice is worth tracking
separately.

## How to present a split

Give the restated story, the slices in build order, what has been deferred,
and where to start. Name the letter on each slice: it is how a reader checks
your reasoning rather than taking the split on trust, and it teaches the
technique at the same time.

```markdown
## Story

<the original, restated in one line, and why it is too big>

## Slices

1. **<slice as a user story>** — *<Letter>*: <what it narrows or relaxes>.
   <what it still delivers>
1. ...

## Deferred

- <each rule, data type, path, or refinement a later slice restores>

## Where to start

<which slice first, and the risk it retires>
```

When the story turns out not to need splitting, or SPIDR genuinely does not
reach it, say so and say why. A manufactured split is worse than none, because
the team now has to maintain it.

## Worked example

**As a customer, I can pay for my booking when I book it.**

Too big: three payment methods, 12 currencies, automatic refunds on
cancellation, retries on failure, receipts — and nobody here has used the
payment provider's SDK.

1. **Spend two days in the provider's sandbox** — *Spike*: confirm a card
   charge and a refund work from our stack, and decide hosted checkout versus
   embedded fields. Delivers knowledge, not function; the estimates below
   depend on its answer.
1. **As a customer, I can pay for a booking by card in GBP** — *Data* and
   *Rules*: one currency, no refunds, and a failed payment shows an error and
   leaves the booking unpaid. Proves money can move through our stack.
1. **As a customer, cancelling inside the free window refunds me
   automatically** — *Rules*: restores the refund rule the slice above
   ignored.
1. **As a customer, I can pay in any of the 12 currencies we support** —
   *Data*: restores the other 11.
1. **As a customer, I can pay with Apple Pay or Google Pay** — *Path*: the
   two alternate routes, which the hosted checkout page may give nearly free.
1. **As a customer, I enter my card on the booking page rather than a
   provider page** — *Interfaces*: the same transaction behind a better
   interface.

Deferred: refunds (slice 3), currencies beyond GBP (slice 4), wallet payments
(slice 5), inline card entry (slice 6), retry on failure and receipt emails
(not yet sliced — raise them as their own stories).

Start with slice 2 once the spike reports. It is the one that retires the real
risk, which is whether we can charge a card at all.

[worked-examples.md](references/worked-examples.md) has five more, including
a story that should not have been split and an epic that needed three
techniques at once.

## Splits that look like progress

Each of these feels productive and leaves the team worse off.
[anti-patterns.md](references/anti-patterns.md) argues them in full and gives
the repair.

- **By architectural layer.** "Build the payments table", then "add the
  endpoint", then "build the form". No slice is usable, none can be
  demonstrated, and you learn nothing about whether the design works until the
  last one lands. Repair: take one narrow path — one currency, one card type —
  through all three layers.
- **By task.** "Design the screen", "write the tests", "update the docs".
  Repair: ask who is better off once this is done. If the answer is "nobody
  yet", it is a task and belongs under a story.
- **Into spikes.** Research multiplies comfortably and defers the moment of
  truth. Repair: one spike, time-boxed, with the question it answers written
  down and the slice it unblocks named.
- **Into dust.** Sixteen share destinations as sixteen stories. Repair: group
  until each slice carries its own tracking overhead.
- **Leaving the parent in play.** The original sits in the backlog beside its
  slices and gets estimated twice. Repair: the parent becomes an epic, a
  label, or nothing.

## Reference notes

- [techniques.md](references/techniques.md) — the five techniques in depth:
  signals, application, cost, and traps, with examples for each.
- [anti-patterns.md](references/anti-patterns.md) — the splits to recognise
  and refuse, each with its repair, plus review questions for a split someone
  else produced.
- [worked-examples.md](references/worked-examples.md) — complete splits of
  five realistic items, in the output format above.

## Attribution

SPIDR is Mike Cohn's, published by Mountain Goat Software as
[Five Simple but Powerful Ways to Split User Stories][mgs]. He derived it by
grouping more than a thousand collected stories by how they had been split,
looking for the smallest set of techniques worth remembering.

None of that article's prose or examples are reproduced here. The five names,
the questions each asks, and the observation that a simplified version is
worth building even when it is not worth releasing come from it; the ordering
advice, the diagnostic table, the anti-patterns, and every example in this
skill are written fresh against the laters.com booking domain. Read the
original as a second treatment — it is short — and Mountain Goat's companion
piece on splitting mistakes for more on what goes wrong.

The INVEST criteria that "what a good slice looks like" leans on are Bill
Wake's.

[mgs]: https://www.mountaingoatsoftware.com/agile/five-simple-but-powerful-ways-to-split-user-stories
