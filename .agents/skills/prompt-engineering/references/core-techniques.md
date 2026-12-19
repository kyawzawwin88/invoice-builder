# Core prompting techniques

Reference notes for the eight techniques that apply to a single model call, or
to a short pipeline of them. These are the ones worth knowing by heart, because
between them they cover most prompt failures that are not instruction failures.

Each entry gives the mechanics, when it pays for itself, what it costs, and the
paper it came from. The costs are stated because a technique recorded without
its cost reads as a recommendation, which is how prompts accumulate machinery
nobody can justify later.

## Contents

- [Zero-shot prompting](#zero-shot-prompting)
- [Few-shot prompting](#few-shot-prompting)
- [Chain-of-thought prompting](#chain-of-thought-prompting)
- [Self-consistency](#self-consistency)
- [Generated knowledge prompting](#generated-knowledge-prompting)
- [Prompt chaining](#prompt-chaining)
- [Tree of thoughts](#tree-of-thoughts)
- [Meta prompting](#meta-prompting)

## Zero-shot prompting

**Mechanics.** Instruction plus input, no demonstrations. The whole technique
is that instruction-tuned models can perform a task described rather than
shown.

```text
Classify the diff below as refactor, feature, fix, or docs.

Diff:
<diff>

Classification:
```

**When it pays.** As the default. Start here for anything a competent person
could do from the description alone, which is most well-specified tasks. Zero
tokens of overhead, nothing to maintain, and no exemplars that can quietly
bias the answer.

**What it costs.** Nothing, which is the point. The failure mode is not cost
but silence about conventions: a zero-shot prompt cannot convey a format or a
judgement call specific to you, because there is nowhere for that information
to live except the instruction.

**Limits.** When it underperforms, the catalogue's advice is to add
demonstrations, and that advice is right about half the time — it is right for
format and convention failures, and wrong for reasoning failures, where
[chain-of-thought](#chain-of-thought-prompting) is the move. Sorting the
failure first saves a round of wasted editing.

**Provenance.** The capability is attributed to instruction tuning, Wei et al.
(2022), [arXiv 2109.01652](https://arxiv.org/abs/2109.01652), and to
reinforcement learning from human feedback,
[arXiv 1706.03741](https://arxiv.org/abs/1706.03741).

## Few-shot prompting

**Mechanics.** Place input-output pairs before the real input. The model
conditions on the pattern in the examples — a mechanism usually called
in-context learning. One pair is 1-shot; harder tasks take three, five, or ten.

```text
Brief: add retry to the webhook sender
Scope: packages/webhooks only; no change to the public signature

Brief: speed up the booking search
Scope: query layer in services/search; leave the index schema alone

Brief: fix the timezone bug in reminders
Scope:
```

**When it pays.** When the convention is yours rather than general. Output
format, label vocabulary, level of detail, how terse to be, which edge cases
to mention — all of these transmit through examples far more reliably than
through description. This is the first thing to try for a format that drifts.

**What it costs.** Tokens on every single call, and a maintenance burden:
examples drift out of date with the task, and a stale exemplar actively
teaches the wrong thing. Examples also narrow output diversity, which is a
benefit for classification and a loss for drafting.

**What makes demonstrations work.** Findings from Min et al. (2022) are worth
knowing because they are counter-intuitive:

- The **label space** and the **input distribution** do most of the work.
  Examples showing which labels exist and what inputs look like help even when
  individual labels attached to them are wrong.
- **Format matters** on its own. Randomly labelled examples still beat no
  examples, which tells you the model is learning the shape of the task at
  least as much as the mapping.
- Sampling labels from the **true distribution** helps more than sampling them
  uniformly, so examples should look like your real traffic, skew included.

The practical reading: get the format and the label set right first, and treat
the correctness of each individual exemplar as the second-order concern it
turns out to be. This is not licence to use wrong labels — it is a reason to
spend your effort on coverage and realism rather than on polishing three
perfect examples.

**Limits.** Few-shot does not fix multi-step reasoning. The catalogue
demonstrates this with a parity question — whether the odd numbers in a list
sum to an even number — where four well-formed examples with bare `True`/
`False` answers still produce the wrong answer, and a single demonstration
*including the intermediate addition* fixes it. Examples teach what an answer
looks like, not how to compute one.

The productive response is usually to rewrite an exemplar rather than add
more. An exemplar that shows its intermediate steps is few-shot and
chain-of-thought at once, and it is the cheapest form of either — which is
why "stop adding examples" is the wrong lesson to draw from this. Examples
keep doing their own job on the same prompt; they are not the component that
carries the arithmetic. When examples grow past a handful and stop
helping even in that rewritten form, the options are a reasoning technique
proper or fine-tuning.

**Provenance.** Brown et al. (2020),
[arXiv 2005.14165](https://arxiv.org/abs/2005.14165), for in-context learning;
Min et al. (2022), [arXiv 2202.12837](https://arxiv.org/abs/2202.12837), for
the demonstration findings; Touvron et al. (2023),
[arXiv 2302.13971](https://arxiv.org/abs/2302.13971), and Kaplan et al.
(2020), [arXiv 2001.08361](https://arxiv.org/abs/2001.08361), on scale.

## Chain-of-thought prompting

**Mechanics.** Make the intermediate reasoning part of the output, so the model
computes through steps rather than jumping to an answer. Three variants, in
increasing order of effort to set up.

**Zero-shot CoT.** Append a cue asking for stepwise reasoning. The canonical
cue is "Let's think step by step." Nothing else changes. Cheapest possible
version, and often enough.

**Few-shot CoT.** Write demonstrations that include the reasoning, not only
the answer:

```text
Q: A skill lists 12 modules. Three are prose-only with no file. The table has
   10 rows. Do the counts agree?
A: Modules with files are 12 - 3 = 9. The table has 10 rows, so one row has no
   module behind it. The answer is no.
```

One such demonstration is frequently enough, which makes this much cheaper
than it looks.

**Auto-CoT.** Generate the demonstrations instead of writing them. Cluster the
questions in a dataset, take one representative per cluster, and produce its
reasoning chain with zero-shot CoT. Heuristics favour short questions and
chains of about five steps. Useful at dataset scale; overkill for a single
prompt.

**When it pays.** Arithmetic, multi-step logic, commonsense chains, symbolic
manipulation — anything where the answer depends on an intermediate result.
The diagnostic is whether a careful person would need scratch paper. If so,
the model needs the equivalent, and the output is where it keeps it.

It also pays for auditability, independently of accuracy: a visible chain is a
chain you can check, which matters when a wrong answer is expensive and a
human reviews the output.

**What it costs.** Output tokens, and therefore latency and money, on every
call. The reasoning is also not a guarantee — a chain can be fluent,
plausible, and wrong, and a wrong chain is more persuasive than a bare wrong
answer. Treat the chain as evidence to check, not as proof the answer is right.

**Limits.** The original authors describe CoT as an emergent ability that
appears with sufficiently large models, so results from one model do not
transfer downward. Auto-CoT's generated chains can contain mistakes, which is
why the diversity of the selected demonstrations carries the quality.

**Provenance.** Wei et al. (2022),
[arXiv 2201.11903](https://arxiv.org/abs/2201.11903); zero-shot CoT from
Kojima et al. (2022), [arXiv 2205.11916](https://arxiv.org/abs/2205.11916);
Auto-CoT from Zhang et al. (2022),
[arXiv 2210.03493](https://arxiv.org/abs/2210.03493).

## Self-consistency

**Mechanics.** Replace greedy decoding with sampling. Run the same
chain-of-thought prompt several times at a temperature high enough to produce
genuinely different reasoning paths, then take the answer that appears most
often. The reasoning varies; the correct answer is the one multiple paths
converge on.

**When it pays.** When the same prompt on the same input gives different
answers across runs — that variance is the signal this technique exists for.
It helps most where answers are discrete and comparable: a number, a label, a
yes or no. The catalogue's example has a greedy run answering an age question
wrongly while two of three samples agree on the right answer.

**What it costs.** A multiple of everything. Five samples cost roughly five
times the tokens and, unless parallelised, five times the latency. That is the
whole trade, and it is why self-consistency belongs on the few decisions that
justify it rather than on a hot path.

**Limits.** It needs a comparable final answer to vote on, so it does not
apply to free-form prose where no two samples are ever equal. It needs real
diversity, which means a temperature above zero — at zero you buy identical
samples. And a majority is not a guarantee: a model wrong for a systematic
reason will be wrong consistently, and the vote will confirm it.

**Provenance.** Wang et al. (2022),
[arXiv 2203.11171](https://arxiv.org/abs/2203.11171).

## Generated knowledge prompting

**Mechanics.** Two stages. First ask the model to state facts about the input,
then put those statements into the prompt that answers the question.

```text
Stage 1
Input: a skill's reference file is 900 lines
Knowledge:

Stage 2
Question: should this file be split?
Knowledge: <the statements from stage 1>
Explain and answer:
```

**When it pays.** Commonsense questions a model gets wrong by answering too
fast, where the knowledge needed is in its weights but not being recruited.
Writing the facts out first makes them available to the step that uses them.
Reach for it when there is no corpus to retrieve from — when there is,
[RAG](agentic-techniques.md#retrieval-augmented-generation) is the better tool
by a wide margin.

**What it costs.** Two calls, and a dependency on the quality of stage one.
The catalogue's own example makes the weakness vivid: one generated statement
leads to a confident correct answer, and a second, also relevant, leads to the
wrong one with lower confidence. The technique inherits the correctness of
whatever it generated.

**Limits.** It cannot supply a fact the model never had — it can only surface
one it is failing to use. For anything proprietary, recent, or
changing, this technique generates plausible text rather than knowledge, which
is worse than useless because it looks like evidence.

**Provenance.** Liu et al. (2022),
[arXiv 2110.08387](https://arxiv.org/abs/2110.08387).

## Prompt chaining

**Mechanics.** Split the task into subtasks, give each its own prompt, and
feed each output into the next, transforming between steps where useful. A
two-stage document question-answering chain:

1. Extract the passages relevant to the question and return them inside
   `<quotes>` tags. If there are none, say so in fixed words.
1. Given those quotes and the question, compose the answer.

**When it pays.** When one prompt is being asked to do two different jobs and
is doing both adequately rather than either well. Extraction and composition
is the classic pair: the judgement each needs is different, and merging them
means neither can be tuned without disturbing the other.

The other reason is operational, and it is the stronger one for agent work:
each stage can be inspected, tested, and fixed on its own. A failing chain
tells you which stage failed. A failing monolithic prompt tells you nothing.

**What it costs.** More calls, more latency, and a pipeline to maintain. Errors
compound — stage two cannot recover information stage one dropped, so an
over-eager extraction step silently caps the quality of everything after it.
Give early stages an explicit way to say "nothing found" so a gap is visible
rather than imputed.

**Limits.** The decomposition is yours and fixed. When the right sequence of
steps depends on what intermediate results turn up, you want
[tree of thoughts](#tree-of-thoughts) or an agent loop instead.

**Provenance.** No paper; the catalogue credits Anthropic's documentation for
the worked example. The underlying idea is task decomposition, which the
guide's own tips page recommends for prompt design generally.

## Tree of thoughts

**Mechanics.** Generalise a chain into a search. The model proposes several
candidate next thoughts, evaluates its own progress on each, and a search
procedure — breadth-first, depth-first, or beam — explores the tree with
lookahead and backtracking. In the paper's Game of 24 setup, each of three
steps keeps the best five candidates, and each candidate is rated *sure*,
*maybe*, or *impossible* toward the goal.

A prompt-only approximation exists, and it is what most people actually use:
ask the model to simulate a panel of experts who each write one step, share
it, and withdraw when they notice they are wrong. Much cheaper, much weaker,
no real backtracking — a useful way to get candidate generation and critique
without building a search harness.

**When it pays.** Tasks needing exploration or strategic lookahead, where a
single committed line of reasoning reaches a dead end and cannot recover.
Puzzles, planning, and search over a space of partial solutions.

**What it costs.** The most expensive technique here by a wide margin — many
generations and many evaluations per answer, with latency to match. For most
tasks, including most agent tasks, a chain or a well-decomposed
[prompt chain](#prompt-chaining) gets the same answer for a fraction of the
spend.

**Limits.** It needs a state you can evaluate partially. If there is no way to
score a half-finished attempt, there is nothing to prune on and the search
degenerates into sampling. The guide reports that ToT substantially outperforms
other methods on Game of 24 but shows the evidence only as a figure, so treat
the magnitude as unverified here and read the paper for it.

**Provenance.** Yao et al. (2023),
[arXiv 2305.10601](https://arxiv.org/abs/2305.10601); a reinforcement-learned
controller variant from Long (2023),
[arXiv 2305.08291](https://arxiv.org/abs/2305.08291); the expert-panel prompt
variant is credited to Hulbert (2023).

## Meta prompting

**Mechanics.** Describe the *structure* of a problem and its solution rather
than showing filled-in instances. The prompt carries the shape — the fields,
the sequence, the type of each part — and the model supplies the content.

```text
Solve the problem below using this structure.

Restate: <the problem in one sentence>
Knowns: <the given quantities>
Approach: <the method, named>
Work: <the steps>
Answer: <the result, and its units>
```

**When it pays.** When you write many prompts of one shape and exemplars would
dominate the token budget, and when you want the task's structure to do the
steering rather than the particulars of whichever examples you happened to
pick. Because it carries no instances, it also makes a fairer comparison
between models or approaches — nothing is leaking through a well-chosen
example.

**What it costs.** Little in tokens, which is its main attraction. It costs in
applicability: it assumes the model already knows how to do the task and only
needs organising. On genuinely novel tasks, performance degrades towards
zero-shot, because there is nothing in the prompt to teach from.

**Limits.** The structure has to be right. A template that does not match the
task's actual shape constrains the model into a bad decomposition, and that
failure is harder to spot than a missing example, because the output looks
well-organised.

**Provenance.** Zhang et al. (2024),
[arXiv 2311.11482](https://arxiv.org/abs/2311.11482). The guide's comparison
against few-shot prompting is presented only as a figure, so the size of the
advantage is not reproduced here.
