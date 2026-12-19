# Splits to recognise and refuse

Reference notes for [the SPIDR skill](../SKILL.md). Each entry is a way of
dividing a story that feels like progress and leaves the team worse off, with
the argument for why and the repair. The last section is a set of questions
for reviewing a split someone else produced.

These matter more than the five techniques do. A team that knows SPIDR and
still splits by layer has gained nothing, because the layer split is the
default that SPIDR exists to displace.

## Splitting by architectural layer

**What it looks like.** "Create the reviews table." "Add the reviews
endpoint." "Build the review form."

**Why it is wrong.** No slice is usable on its own, so none can be
demonstrated and none can be released. Worse, nothing is learned until the
last one lands: every assumption about whether the design works — whether the
schema supports the query the screen needs, whether the endpoint returns what
the form wants — is tested at the end, which is exactly when there is no time
to act on the answer. The split has preserved the size of the risk while
appearing to reduce the size of the work.

It also hides the real cost. Three layer slices estimated separately
consistently total less than the integrated story, because the integration is
nobody's slice.

**The repair.** Take one narrow path through all the layers. One currency, one
file format, one card type, one rule relaxed — then schema, endpoint, and
screen for that narrow case, in one slice. The second slice widens it. This
is what every SPIDR technique produces and the layer split does not.

**The honest exception.** Sometimes a genuine API is the product, and "the
API" is a complete slice because a developer is the user. The test is whether
someone outside the team could use the slice for something. If the only
consumer is your own next slice, it is a layer split with better framing.

## Splitting by task

**What it looks like.** "Design the booking screen." "Write the tests for
booking." "Update the help pages." "Set up the feature flag."

**Why it is wrong.** These are steps in doing a story, not smaller stories.
Tracking them as backlog items makes the backlog a task board, inflates the
apparent amount of work, and detaches each task from the reason it exists —
so when priorities shift, a team ends up with designs for a feature it is no
longer building.

**The repair.** Ask who is better off when this item is done. If the answer
is "nobody yet, but the next item needs it", it is a task. Put it under a
story, as a subtask or a checklist item, and leave the backlog for stories.

## Splitting by CRUD verb

**What it looks like.** "I can create a service." "I can view my services."
"I can edit a service." "I can delete a service."

**Why it is often wrong.** It is mechanical, and mechanical splits ignore what
the story is actually about. Create with no view is not demonstrable. Delete
is usually a handful of lines plus a confirmation, not a story. And the four
slices rarely carry equal weight, so the split tells you nothing useful about
sizing.

**When it is fine.** Sometimes the verbs genuinely differ in weight and
value — a create flow with validation and a delete that has to handle
historical bookings are properly separate concerns. If that is the case, you
have arrived at a Rules or Data split and the CRUD shape is a coincidence.
Name the real reason rather than the verb, so the reader can check it.

**The repair.** Start with create-and-view as one slice, since that is the
smallest demonstrable unit, then split what remains by the rules each
operation has to honour.

## Splitting into spikes

**What it looks like.** A backlog whose next three items are "investigate
telephony providers", "investigate voice costs", and "prototype a call flow".

**Why it is wrong.** Research multiplies comfortably: every answer raises two
more questions, and none of it is falsifiable against reality. It defers the
moment where the team finds out whether the thing works, which is the moment
all this is for.

**The repair.** One spike at a time, time-boxed, with its question written as
a question and the slice it unblocks named. If the question could be answered
by building the smallest real slice, build the slice instead — it answers the
same question and leaves working software behind.

## Splitting into dust

**What it looks like.** Sixteen share destinations as sixteen stories. Each
of twelve currencies as its own item.

**Why it is wrong.** Every slice costs something to write, estimate, review,
and track. Below a certain size that overhead exceeds the value of the
separation, and the backlog becomes unreadable — which costs the team the
ability to see what is coming.

**The repair.** Group until each slice is worth its own tracking. One slice
for the first destination, which carries the scaffolding, and one for the
remaining fifteen is usually right. Where the group is genuinely long, make
it a checklist inside one story.

## Leaving the parent story in play

**What it looks like.** The original story sits in the backlog next to the six
slices that replaced it, still estimated.

**Why it is wrong.** The work is counted twice, so velocity and forecasts are
both wrong, and nobody can tell whether "done" means the parent or the
slices.

**The repair.** The parent becomes an epic, a label, or nothing. If it keeps
an estimate, the slices do not.

## Splitting without recording what was deferred

**What it looks like.** A clean set of slices, and the relaxed rules exist
only in the memory of whoever was in the room.

**Why it is wrong.** This is the failure mode specific to the Rules and Data
techniques, and it is the most expensive one, because the slice *works*. A
demonstration of the version with no profanity filter and no attendance check
looks exactly like a finished review feature. Everyone plans accordingly. The
rules surface later as bugs, reported by customers, against a feature
everybody believed was done.

**The repair.** Every relaxed rule and every excluded data type becomes a
named later slice at the moment the split is made, with the ones that must
land before release marked as such. Present the deferral list beside the
slices, never after them, and never as an afterthought.

## Reviewing somebody else's split

Six questions, in the order that finds problems fastest:

1. Pick any slice. Can you describe what a person can do once it ships that
   they could not do before? If not, it is a layer or a task.
1. Could it be demonstrated at a review? A slice that can only be shown by
   pointing at code is not a slice.
1. Do the slices add up to the original, and is anything in them that was not
   in the original? Both drifts happen, and the second is worse.
1. Where is the list of what was deferred? If there is not one, the Rules and
   Data slices are hiding work.
1. How many slices are there, and could any two be merged without losing
   anything? Over-splitting is as common as under-splitting and less often
   caught.
1. Which slice is first, and does it retire the largest risk? If the first
   slice is the easiest one, the split has been optimised for comfort.
1. Does the first slice build any automation that one person could do by hand,
   once, for one customer? Importers, provisioning rules, and default
   generators get waved through because they look like part of the story. They
   are scope, and they are usually the largest thing in the slice.
