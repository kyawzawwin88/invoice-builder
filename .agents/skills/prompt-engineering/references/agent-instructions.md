# Prompts that instruct agents

The catalogue was written mostly for prompts that answer a question. Most
prompts in this repository instruct an agent instead: a skill file an agent
loads, a brief for a subagent, a tool-use loop, or a judge prompt that scores
another model's work. This file works the techniques through for those four
shapes.

The difference that matters is that an agent acts. A question-answering prompt
that misfires produces a bad paragraph; an instruction prompt that misfires
produces a bad paragraph, several wrong edits, and a confident report that
everything went well. So the emphasis shifts: formats matter less, boundaries
and fallbacks matter much more.

## Contents

- [Skill files](#skill-files)
- [Subagent briefs](#subagent-briefs)
- [Tool-use loops](#tool-use-loops)
- [Judge prompts](#judge-prompts)
- [Reviewing an instruction prompt](#reviewing-an-instruction-prompt)

## Skill files

A `SKILL.md` is a prompt with an unusual constraint: you do not know which task
it will be loaded for. That rules out most of the catalogue, since you cannot
write demonstrations for a task you have not seen, and puts the weight on
structure.

**Organise by the question the reader has, not by the taxonomy of the
material.** This is why the sibling skills in this folder lead with a selection
table. An agent arriving at a skill has a symptom and needs a technique; a list
of techniques with descriptions makes it read everything to find the one row
that applies. The table is also the cheapest form of the guide's
specificity tip — it puts the relevant detail adjacent to the decision and
leaves the rest for a reference file.

**Treat progressive disclosure as a reasoning budget, not only a token
budget.** Detail an agent does not need for this task is detail that can pull
it off course. A short entry point that points into `references/` is the
structural version of including only relevant context, and it is why this
folder's convention exists.

**Explain why each rule exists.** A rule without a reason can only be matched
literally, so it fails on the first case you did not enumerate. A rule with a
reason generalises. This is also the repair for capitalised emphasis: shouting
a rule adds no information, and in a long file several shouted rules compete.
Where a constraint is genuinely hard, the sentence explaining the consequence
does more work than the capitals would.

**State the fallback.** A skill that says what not to do, with no sanctioned
alternative, produces improvisation — the same failure as the recommendation
agent in [fundamentals.md](fundamentals.md#say-what-to-do-not-what-not-to-do),
with higher stakes because an agent will act on its improvisation. Give the
exact words or the exact action for the case the rule blocks.

**Say what the skill does not cover.** An agent that knows a boundary stops at
it; one that does not will extend the skill's authority into territory it was
never tested on.

## Subagent briefs

A brief is a one-shot prompt to a reader with none of your context, and that
is the whole difficulty. The failure is nearly always the same: the brief
assumes knowledge that lives in the conversation the brief came from.

A brief that works names five things.

1. **The task, as a command.** A verb and an object, not a topic.
1. **Where to work.** The files, directories, or systems in scope — and what
   is out of scope, because an agent given a repository and a vague goal will
   find something to change.
1. **What it may assume.** Facts established elsewhere, stated outright.
   "Based on the findings above" refers to something the subagent cannot see,
   and is the single most common defect in a delegated brief.
1. **What done looks like.** The artifact, its location, its shape. An agent
   with no completion criterion either stops early or keeps going.
1. **What to report back.** Its report is what reaches you, so ask for the
   answer rather than the material to derive it from. A brief that says
   "summarise X" returns a summary; one that says "read X" returns a reading
   and leaves the summarising to you.

Two technique-level notes. Demonstrations are usually the wrong tool here,
because each brief is different and exemplars would be stale by the second
one; the exception is the shape of the *report*, where showing the wanted
format pays. And when you find yourself writing a brief whose steps depend on
what earlier steps turn up, that is a [prompt chain][chaining] wearing the
wrong clothes — split it, so each stage can be checked.

[chaining]: core-techniques.md#prompt-chaining

## Tool-use loops

An agent that calls tools is running [ReAct](agentic-techniques.md#react)
whether the prompt says so or not, so its documented failure modes are the
ones to write against.

**Give a sanctioned way to fail a step.** The characteristic ReAct failure is
dependence on retrieval quality: a bad observation derails the reasoning and
the agent struggles to reformulate, often repeating a failing call. The repair
is an explicit instruction for that case — what to try next, how many times,
and when to stop and report the obstacle rather than working around it.

**Say when not to use a tool.** Tool descriptions naturally say what a tool
does, which biases toward using it. The decision an agent actually faces is
whether this tool or another, and that belongs in the description: when to
reach for it, and what to use instead.

**Keep untrusted results in their place.** Tool output is the main injection
channel for an agent. State that results are data to be evaluated rather than
instructions to follow, and say why — an agent that understands the reason
applies it to a channel you did not list. See
[prompt injection](risks.md#prompt-injection).

**Push arithmetic out to a tool.** Where a loop computes dates, sums, or
counts, the [PAL][pal] instinct applies: a script is exact and a reasoning
chain is not. For an agent with a shell this costs one command and removes an
error class.

[pal]: agentic-techniques.md#program-aided-language-models

**Decide how much reasoning to make visible.** A visible chain is auditable
and costs tokens on every step. For decision-heavy loops it is worth it; for
long mechanical ones, the original ReAct work used thoughts sparingly rather
than before every action, and that trade still holds.

## Judge prompts

A prompt that scores another model's output is a classification prompt with an
unusually slippery label space, and the techniques that apply are the plain
ones.

- **Give the criterion, not the adjective.** "Is this a good summary?" scores
  nothing reproducible. "Does the summary state every figure that appears in
  the source, with no figure the source does not contain?" is checkable by two
  readers who would otherwise disagree.
- **One criterion per call.** A judge asked for five judgements at once blends
  them, and a blended score cannot tell you which criterion regressed. This is
  [prompt chaining](core-techniques.md#prompt-chaining) applied to grading.
- **Demonstrate the boundary.** Few-shot pairs are at their strongest here:
  the hard part of grading is the near-miss, and one example either side of the
  line transmits where the line is far better than prose.
- **Ask for the reason before the verdict.** Reasoning before answering is
  [chain-of-thought](core-techniques.md#chain-of-thought-prompting), and in
  grading it has a second benefit — the reason is the evidence a human needs
  to audit a disputed score.
- **Prefer a deterministic check wherever one exists.** A judge that spends
  model calls on something a script could assert is a worse check as well as a
  more expensive one: scripts do not drift. The eval suites in
  [`evals/`](../../../evals/AGENTS.md) split assertions from scored judgement
  for this reason.
- **Fix the temperature, and record it.** A judge whose sampling settings move
  produces a baseline that cannot be compared with itself.

## Reviewing an instruction prompt

A checklist for reviewing a skill, brief, or agent instruction. Each item is a
failure this file or [fundamentals.md](fundamentals.md) explains.

- Does the opening say what the reader should do, as a verb?
- Is anything stated as a prohibition without a sanctioned alternative?
- Does any rule lack its reason, so that it can only be matched literally?
- Is capitalised emphasis standing in for a sentence that should explain why?
- Does the structure match the order of the reader's decisions, or the
  taxonomy of the material?
- Is there detail here that this task does not need?
- Does untrusted content have a delimited place, labelled as data?
- Is there a completion criterion, and a defined way to fail?
- Would a reader with none of your context be able to act on it?
- Has it been tried on more than one input?
