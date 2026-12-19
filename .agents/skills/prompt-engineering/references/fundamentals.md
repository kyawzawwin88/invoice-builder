# Prompt fundamentals

The parts a prompt is made of, the habits that make each part do its job, and
the sampling settings that change a prompt's behaviour without changing a word
of it. Read this before any technique in the catalogue, because most prompts
that look like they need a technique need a sentence from this file instead.

This is also the file to read before reviewing someone else's prompt. The
review comments that land are nearly all here.

## Contents

- [The four elements](#the-four-elements)
- [Writing the instruction](#writing-the-instruction)
- [Specificity](#specificity)
- [Delimiters and structure](#delimiters-and-structure)
- [Output indicators](#output-indicators)
- [Say what to do, not what not to do](#say-what-to-do-not-what-not-to-do)
- [Starting simple](#starting-simple)
- [Sampling settings](#sampling-settings)

## The four elements

A prompt can carry four kinds of content. Naming them is useful mainly as a
checklist for what is missing when a prompt underperforms.

- **Instruction** — the task to perform. Usually the one element that cannot
  be left out.
- **Context** — external information that steers the answer. Retrieved
  documents, prior turns, the state of the system being acted on.
- **Input data** — the thing to act on, or the question to answer.
- **Output indicator** — the type, shape, or format the answer should take.

Not every prompt needs all four, and the format depends on the task. A
classification prompt can be an instruction, an input, and a colon. An agent
brief is mostly instruction and context, with the input arriving later as a
tool result.

The diagnostic value is in asking which element the model got wrong. An answer
in the wrong format is an output-indicator problem, not an instruction
problem, and the two take different repairs.

## Writing the instruction

Lead with a command verb. *Classify*, *extract*, *summarise*, *rewrite*,
*compare*, *order*. A verb commits you to a single task, which is why vague
prompts so often have no verb at all — "thoughts on this schema?" leaves the
model to choose between reviewing, explaining, and rewriting it.

Put the instruction at the start. Readers of a long prompt, models included,
weight the opening and closing more heavily than the middle, so an instruction
buried after 2,000 tokens of context competes with everything around it.

Separate the instruction from the data with a marker, and say which is which:

```text
### Instruction ###
Rewrite the commit message below in the imperative mood.

### Commit message ###
Fixed the thing where the booking page crashed on empty carts
```

No particular wording is magic. There is no keyword that makes a model try
harder, and prompts written as though there were tend to accumulate
superstition — phrases kept because a run went well once. What actually moves
results is whether the prompt says precisely what you want, in a structure
that makes the parts distinguishable.

## Specificity

More descriptive is better, up to the point where detail stops being relevant.
Two failure modes sit on either side of that line.

**Too vague.** Consider:

```text
Explain this skill's purpose. Keep it short, and don't go into too much
detail.
```

"Short" is unspecified, so the model picks a length, and the pick varies run to
run. "Don't go into too much detail" tells it what to avoid rather than what to
produce. The repair names the budget and the reader:

```text
In two or three sentences, explain what this skill does and when an agent
should load it, for someone who has never opened the repository.
```

Naming the audience does real work: it settles vocabulary, assumed knowledge,
and length at once, which three separate instructions would otherwise have to
cover.

**Too much.** Prompts have length limits, and irrelevant detail competes with
relevant detail for the model's attention. Context that does not bear on the
task is not free — it is a distractor you paid tokens to insert. When a prompt
grows past the point where you can say what each paragraph is for, that is the
signal to split it into a chain rather than to keep appending.

## Delimiters and structure

Structure makes the parts of a prompt distinguishable, which matters for two
separate reasons: the model parses the prompt more reliably, and untrusted
input stays identifiable as input.

- Fence a block of data rather than running it into prose. Triple backticks,
  XML-ish tags, or a row of hashes all work; what matters is that the boundary
  is unambiguous and that the instruction refers to it by name.
- Tag a region you will fill programmatically, so a template bug shows up as a
  visibly empty tag rather than as a sentence that happens to read oddly.
- Ask for structured output when the consumer is code. A schema in the prompt
  and a format name in the instruction do more than a request for "valid JSON".
- Keep one convention within a prompt. Mixing `###`, tags, and bare labels
  makes the structure look accidental.

Structured input matters most where text you did not write enters the prompt.
See [prompt injection](risks.md#prompt-injection) for why the delimiter is a
security control and not only a readability one.

## Output indicators

An output indicator is the cue that tells the model where its answer starts
and what shape it takes. It is the cheapest format control available, and the
most commonly missing one.

Five forms, in increasing strength:

1. **A trailing label.** Ending the prompt with `Sentiment:` or `Verdict:`
   constrains the answer to what follows that label. Nearly free, and often
   enough on its own.
1. **A named format.** Stating the shape before the input:

    ```text
    Desired format:
    skill: <skill name>
    verdict: pass | fail
    reason: <one sentence>
    ```

1. **Demonstrations.** When the convention is specific to you rather than
   general, showing two or three filled-in instances is the reliable control.
   That is [few-shot prompting](core-techniques.md#few-shot-prompting), and
   format is the thing it is best at.
1. **Prefilling the answer.** Not from the guide, and the cheapest
   structural control available. Where the call lets you seed the start of the
   model's turn, open it with the first characters of the format: a `{`, or a
   table's header row. The model is then continuing a structure rather than
   choosing one, so the opening move that drifts into prose is no longer
   available to it. It needs no schema support, and it is the move to reach
   for when the consumer is a person and a schema would be the wrong tool.
1. **A schema the decoder enforces.** Not prompt text at all — a response
   schema, structured-output mode, or constrained decoding supplied through
   the API. This is the one that changes the kind of guarantee you have.

Reach for these in order, and understand why the fifth is different in kind.
The first four leave a malformed answer *unlikely*: three of them ask for a
format, and prefilling forecloses the first wrong move without foreclosing
the later ones. A schema the decoder enforces makes a malformed answer
*impossible*, because tokens that would violate it are never sampled.
Everything else on this page reduces a probability. This removes the
failure.

So when the consumer of an answer is code rather than a person, ask first
whether the model you are calling can be given a schema, before you spend
another round editing wording. A prompt whose output feeds a parser, and which
is still being repaired by adjectives, is usually one API parameter away from
not needing the repair.

Two caveats worth knowing. A schema constrains shape, not sense — a model can
emit a perfectly valid object with the wrong values in it, so this fixes
format failures and no others. And where no schema is available, the next best
thing is cheap and mechanical rather than verbal: validate the response in
code and, on a violation, re-ask once with the validation error attached.
A reformat retry costs one short call and beats making the first prompt
longer, which is the move most people reach for instead.

## Say what to do, not what not to do

Prohibitions underperform, and the reason is worth understanding rather than
memorising: a rule saying what to avoid leaves the entire space of alternatives
open, and the model has to infer which part of that space you meant. It often
infers wrong, and the wrong inference looks like disobedience.

The catalogue's own illustration is a recommendation agent told, in capitals,
not to ask about interests and not to ask for personal information. It asked
about interests. The instruction never said what to do instead, so the
model fell back on the most common shape for the conversation it was in.

The repair has three parts, and all three matter:

1. State the behaviour you want, positively. "Recommend from the current
   trending list."
1. Name the source of truth, so the model is not left choosing one. "Use only
   the titles in the `trending` block below."
1. Give the exact words for the case it cannot satisfy. "If the block is
   empty, reply: Sorry, I could not find a recommendation today."

The third is the part people skip, and it is the one that removes the
improvisation. A model with no sanctioned fallback will invent one.

This generalises past prohibitions. Any rule stated as a boundary — a limit, a
denylist, a "do not touch" — is worth pairing with the sanctioned action, so
that following the rule and completing the task are not in tension.

## Starting simple

Prompt design is iterative, and the iteration is the method rather than a sign
that you started badly. Two consequences:

- Begin with the smallest prompt that could work, and add only in response to
  an observed failure. A prompt assembled from every technique you know cannot
  be debugged, because you cannot tell which part is carrying it and which
  part is dead weight.
- Break a large task into subtasks and build up. This is the same instinct as
  [prompt chaining](core-techniques.md#prompt-chaining), applied during design
  rather than at runtime: if you cannot write one prompt for the whole task,
  that is information about the task, not about your prompt.

Change one thing at a time. Two simultaneous changes that net out to a small
improvement are indistinguishable from one good change and one bad one.

## Sampling settings

These change the output without changing the prompt, so a prompt evaluated at
one setting tells you little about its behaviour at another. They are API
parameters; a chat interface may not expose them.

| Setting | What it does | Where it matters |
| --- | --- | --- |
| Temperature | Low values concentrate probability on the likeliest token; high values flatten the distribution | Low for extraction, classification, and anything a schema consumes; higher for drafting and ideation |
| Top P | Restricts sampling to the smallest set of tokens whose probability mass reaches P | An alternative lever on the same diversity; tune this or temperature, not both |
| Max length | Caps generated tokens | Bounds cost, and stops a run-on answer; a truncated answer is a format failure, so leave headroom |
| Stop sequences | Ends generation when the string appears | Keeps a list bounded, or ends a structured block cleanly |
| Frequency penalty | Penalises a token in proportion to how often it has appeared | Reduces verbatim repetition |
| Presence penalty | Penalises any token that has appeared, regardless of count | Discourages circling one phrasing; raise for variety, lower to keep focus |

Two practical notes. Tune temperature or top P but not both, and the same for
the two penalties — moving both at once makes the effect of either
unattributable. And where a result must be reproducible, say so in the prompt's
documentation along with the setting it assumes, because the next person to
move the temperature will otherwise be unable to tell that they broke it.

Settings also interact with techniques.
[Self-consistency](core-techniques.md#self-consistency) needs a temperature
high enough to produce genuinely different reasoning paths; run it at zero and
you pay for several samples of the same answer.
