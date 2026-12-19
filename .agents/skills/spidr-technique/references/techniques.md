# The five SPIDR techniques

Reference notes for the five techniques in
[the SPIDR skill](../SKILL.md): what each one is, the signals in a story that
point to it, how to apply it, what it costs, and the traps. Read the section
for the technique the story seems to want, or read the last section if two
techniques both look right.

Every example here is written against the laters.com booking domain:
customers booking appointments with providers, reminders, payments, and the
provider-side calendar.

## Spike

A spike is time set aside to learn something, sometimes with throwaway code or
a prototype. The team comes out of it knowing more. It does not come out of it
with working software, and that distinction is the whole reason spikes are
both necessary and dangerous.

Pulling a spike out of a story shrinks the story by removing the research from
it. What is left is work the team can now estimate, because the question that
made estimation impossible has an answer.

### Signals

- Two people estimate the same story and the numbers differ several-fold.
  They are not disagreeing about effort, they are disagreeing about facts.
- The story contains a build-versus-buy decision nobody has tested.
- A third-party API, SDK, or data feed the team has not used appears in the
  story, and its behaviour under the conditions you care about is unknown.
- The conversation keeps circling back to "it depends".

### How to apply it

Write down the question before the spike starts, as a question. "Can the
provider's SDK take a payment and reverse it from our stack within one
request?" is a spike. "Look into payments" is a budget with no end.

Then put a box round it: a fixed duration, and the slice it unblocks named by
number. A spike that ends with "we need another spike" is allowed exactly
once, and the second one needs the first one's findings written down to
justify it.

### What it costs

An iteration with a spike in it delivers less. That is the deal, and it is
usually worth it, but it means a spike has to buy enough certainty to pay for
the slice it displaced.

### Traps

- **Spike as procrastination.** Research feels like progress and risks
  nothing. When the question could be answered by building the smallest real
  slice instead, build the slice: it answers the same question and leaves
  something behind.
- **Spikes before the uncertainty is named.** Teams spike because a story is
  big rather than because it is unclear. Big and unclear are different
  problems and only one of them is Spike's.
- **Prototype code promoted to production.** A spike's code was written to
  answer a question, not to be maintained. Deciding in advance that it is
  disposable is what makes a spike fast.

### Example

**As a provider, I can have appointment reminders read out to customers by
phone.** Nobody here has built voice. The spike: stand up one scripted call
through two candidate telephony providers, and find out what happens on a
voicemail pickup, since that is the case that decides whether the feature is
worth having. One week. It unblocks the first real slice and may kill the
feature, which is also a result worth a week.

## Path

If a user can accomplish the story in more than one way, each way is a
candidate slice. Build one route end to end, then add routes.

### Signals

- The word "or" in the story.
- A list of providers, channels, networks, or payment methods.
- A happy path and several exception paths — a booking that succeeds, one
  that clashes, one that the provider declines, one that the customer
  abandons halfway.
- A sign-in story, which is almost always several paths wearing one sentence.

### How to apply it

Draw every route through the story, including the ones that fail. Then pick
the first route by which one teaches you the most or serves the most people,
not by which is easiest — the easy route often avoids the part of the design
that is actually in question.

Group the rest. Several routes that share almost all their implementation
belong in one later slice; a route with its own integration, its own failure
modes, or its own compliance surface deserves its own.

### What it costs

The first route sometimes needs scaffolding the later routes will reuse, so
slice one is bigger than slice two. That is not a reason to avoid the split,
but it is a reason to say so when you present it, or the team will think the
estimate is wrong.

### Traps

- **Forgetting the unhappy paths.** They are where the work hides. A story
  split only along its successful routes will come back larger than it left.
- **One slice per route, mechanically.** Sixteen routes is not sixteen
  stories. Group until each slice is worth the overhead of tracking.

### Example

**As a customer, I can book an appointment.** The routes: from a provider's
public page, from a link the provider texted me, by repeating my last booking,
and by accepting a slot the provider offered me. Four slices, and the second
is nearly free once the first exists, so they go together. The fourth inverts
who initiates and is really a different feature — raise it separately rather
than smuggling it in as a slice.

## Interfaces

Split by which interface the story has to work through, or deliver one
interface over several iterations, plain first and richer later.

Two distinct readings, both useful:

- **Across interfaces.** Chrome this iteration, Safari next. Web now, the iOS
  app later. The API first, the console after.
- **Through one interface.** The plainest thing that works now, the designed
  version later. A dropdown of names before a grid of logos.

### Signals

- A list of browsers, devices, or platforms.
- Interaction words that imply craft: drag-and-drop, inline editing, live
  preview, autocomplete, "like the one on X".
- A design that is finished and detailed, where a text field and a button
  would prove the same thing.

### How to apply it

Ask what the plainest interface is that still lets someone complete the task.
Build that. Then treat each step up in richness as its own slice, so the team
can stop when the returns flatten — which is the real prize here, because
nobody can tell where that point is in advance.

### What it costs

This is the technique whose first slice is least likely to be releasable, and
it is the one most often resisted, because shipping a plain interface feels
like shipping something unfinished. Be honest in the presentation: say that
slice one is for the team and the review, not for customers.

There is also rework. A plain interface replaced by a rich one is work done
twice, which is sometimes the right trade and sometimes not. It is the right
trade when the plain version is what tells you whether the rich version is
worth designing.

### Traps

- **Confusing this with splitting by layer.** "The UI story" and "the backend
  story" is not an Interfaces split, it is the layer anti-pattern. An
  Interfaces slice still goes all the way down; it is the *presentation* that
  is simplified, not the stack that is sliced.
- **A plain interface that cannot complete the task.** A form that collects
  the data and cannot submit it is not a slice.

### Example

**As a provider, I can rearrange my week by dragging appointments around a
calendar grid.** Slice one: a list of the week's appointments, each with an
"edit time" field that saves. Unglamorous, fully functional, and it surfaces
every clash and permission question the drag version would have hit. Slice
two: the grid, read-only. Slice three: dragging within a day. Slice four:
dragging across days, which is where the time-zone questions live.

## Data

Ask whether value can be delivered against less data than the story assumes:
fewer types, formats, currencies, locales, volumes, or sources. A few kinds of
data usually carry most of the complexity.

### Signals

- "All", "any", "every", "across", "including".
- A list of formats, file types, currencies, languages, or integrations.
- A rare case that the team keeps bringing up — most providers have one
  location, but some have twelve.
- Volume or scale in the story: "handles our largest providers".

### How to apply it

List the kinds of data the story mentions, then mark the ones that carry
disproportionate complexity. Build without them. Each one you set aside
becomes a later slice, and you often discover that two of the five never
needed building.

The honest part: say out loud that the first slice is probably not
releasable. A booking system that only accepts GBP is not something you give
customers. Build it in that order anyway — the restriction cuts the work
sharply while keeping the slice end to end, so the design gets tested early
and cheaply.

### What it costs

If the restriction is wrong, the simplification is load-bearing and the later
slice is a rewrite. Restricting *which* currencies is safe; assuming a single
currency throughout the schema is not. Keep the restriction at the edges —
validation, configuration, a feature check — and out of the data model.

### Traps

- **Hardcoding the simplification.** `const CURRENCY = 'GBP'` scattered
  through the code is how a Data split turns into a migration.
- **Starting with the easy data instead of the representative data.** The
  first slice should be the one that exercises the real shape. Pick the
  commonest kind, not the simplest.
- **Building the machinery that supplies the data.** This is the trap specific
  to Data, and the easiest one to walk into. Having restricted the story to one
  kind of record, you notice the slice is awkward unless something puts those
  records there — so an importer, a sync, or a rule that creates them on demand
  arrives inside the first slice. Ask what you would do without it. Loading one
  pilot customer's data by hand, or having support enter it, is usually an
  afternoon, and it defers a mechanism that is often larger than the feature it
  feeds. Those manual afternoons also tell you what the mechanism should do,
  which is knowledge you cannot get by building it first.

  The test generalises past data: any automation in a first slice that a person
  could perform once, for one customer, is a later slice.

### Example

**As a provider, I can import my existing appointments.** Six file formats,
recurring appointments, multiple time zones, and attachments. Slice one: a
single CSV of one-off appointments in the provider's own time zone. That is
most of the real imports and a fraction of the work. Recurrence, time zones,
the other five formats, and attachments are four later slices, and recurrence
is the one to size carefully because it touches the model rather than the
edge.

## Rules

Relax a rule the story will eventually have to honour, and restore it in a
later slice. Rules are often most of the code and none of the point, which
makes this the highest-yield technique on a typical story.

Rules worth relaxing include business rules, validation, compliance and legal
requirements, performance and scale targets, accessibility and
internationalisation, permissions, and error recovery.

### Signals

- "Must", "must not", "only if", "unless", "at least", "within".
- Validation lists, quotas, limits, thresholds.
- Compliance, audit, or regulatory language.
- Performance numbers in the story: "returns in under 200ms".
- Any sentence about what happens when things go wrong.

### How to apply it

List every rule the story implies, including the ones nobody wrote down.
Then, for each, ask what the cost would be of not honouring it *in this
iteration, in a build nobody has released*. Most of the answers are "none",
and those rules come out.

Then — and this is the step that gets skipped — write each relaxed rule into
a later slice, with the one that must land before any release marked. A
relaxed rule that nobody wrote down is a defect that has been scheduled.

### What it costs

Nothing, if the restoration is tracked. Everything, if it is not: this is the
technique that produces the most technical debt when applied carelessly,
because the omissions are invisible in a working demonstration. The feature
looks finished.

Some rules cannot be relaxed even temporarily, and recognising them is part
of the technique. A rule whose violation would leak data, charge the wrong
person, or breach a regulation in a build anyone outside the team can reach is
not a candidate, however much work it represents.

### Traps

- **Relaxing a rule that holds the design up.** "Ignore permissions for now"
  usually means retrofitting authorisation through every query later.
  Permissions, multi-tenancy, and audit trails are cheaper to build in than
  to add.
- **Demonstrating the relaxed version without saying what is missing.** A
  stakeholder who sees it working will plan as though it is done.
- **Never getting round to the restoration slices.** If they keep losing
  priority, the split was a way of declaring the story finished early.

### Example

**As a customer, I can leave a review of my appointment.** The rules:
reviews only from customers who attended, no profanity, no personal data,
provider right of reply within 14 days, and no editing after 48 hours. Slice
one relaxes all five — any signed-in customer can post any text — and is
genuinely useful for proving the flow and the display. The attendance rule and
the profanity filter are the two that must land before release; the other
three are later slices, and right of reply is large enough to be its own
story.

## When two techniques both fit

They usually both fit, and the split is better for using both. Combining Data
and Rules — one currency and no refunds — is the standard way to reach a first
slice small enough to matter.

Where they genuinely compete, this is the tiebreak:

- Prefer the technique that leaves a slice someone could use. Rules, Data, and
  Path all tend to; Interfaces sometimes does not; Spike never does.
- Prefer the one that keeps the simplification at the edge of the system.
  Restricting data at validation is safer than relaxing a rule that the model
  depends on.
- Prefer the one that retires the larger risk first. The first slice's job is
  to find out whether the design works.
- If two splits are equally good, take the one with fewer slices. Each slice
  costs something to track, review, and estimate.
