# Agentic and automated techniques

Reference notes for the 10 techniques that reach outside a single model call:
they retrieve documents, call tools, run code, loop over attempts, or optimise
the prompt itself. These are the entries most relevant to agent work, and also
the ones where the gap between a paper's setup and a working system is widest.

Each entry gives the mechanics, when it pays for itself, what it costs, and
the paper it came from. Where the catalogue states a result without showing
the evidence, this file says so rather than repeating the claim as settled.

## Contents

- [Retrieval augmented generation](#retrieval-augmented-generation)
- [ReAct](#react)
- [Reflexion](#reflexion)
- [Program-aided language models](#program-aided-language-models)
- [Automatic reasoning and tool-use](#automatic-reasoning-and-tool-use)
- [Automatic prompt engineer](#automatic-prompt-engineer)
- [Active-Prompt](#active-prompt)
- [Directional stimulus prompting](#directional-stimulus-prompting)
- [Multimodal chain-of-thought](#multimodal-chain-of-thought)
- [Graph prompting](#graph-prompting)

## Retrieval augmented generation

**Mechanics.** Pair a retriever with the generator. For a given input, fetch
supporting documents from a source, concatenate them with the original prompt
as context, and generate from the combination. The original recipe pairs a
sequence-to-sequence model (parametric memory) with a dense vector index
(non-parametric memory) reached through a neural retriever, but the pattern
works with any retriever and any instruction-following model.

**When it pays.** Knowledge-intensive tasks, and specifically these three
cases: facts that change over time, facts private to your organisation, and
answers that need a citation. Because the index can be updated without
retraining anything, RAG is the only technique here that makes a model's
knowledge maintainable.

**What it costs.** An index to build, populate, and keep fresh — the
engineering is mostly outside the prompt, and most RAG failures are retrieval
failures rather than prompt failures. Also context: retrieved passages
compete with your instruction for the model's attention, so retrieving more is
not reliably better.

**Limits.** It constrains the answer only as far as the prompt insists. A
passage in the context does not stop a model drawing on its weights, so a
prompt that wants grounded answers has to say that the context is the only
permitted source, and give the fallback words for when the answer is not
there. Compare [generated knowledge][genknow], which has the same shape and
none of the grounding.

[genknow]: core-techniques.md#generated-knowledge-prompting

**Provenance.** Lewis et al. (2021),
[arXiv 2005.11401](https://arxiv.org/abs/2005.11401); a survey at
[arXiv 2312.10997](https://arxiv.org/abs/2312.10997) (December 2023). The
guide introduces it through a Meta AI blog post from September 2020, and names
Natural Questions, WebQuestions, CuratedTrec, MS-MARCO, Jeopardy, and FEVER
as the benchmarks.

## ReAct

**Mechanics.** Interleave reasoning and acting in one trajectory. The model
emits a thought, then an action, receives an observation from the environment,
and continues. Actions are the tools available — a search, a lookup, a
calculation, a finish. Thoughts decompose the question, extract information
from observations, and decide the next move.

```text
Question: which eval suite gates on followability, and why?
Thought 1: find the suites, then read what each gates on.
Action 1: Search[evals followability gate]
Observation 1: <result>
Thought 2: both suites report it; check which one explains the decision.
Action 2: Lookup[gated]
...
Action 4: Finish[neither gates on it; the check misfires on prose]
```

Few-shot exemplars are trajectories of this shape. For decision-making tasks
with many actions, thoughts are used sparingly rather than before every step.

**When it pays.** Whenever the information needed to answer is not in the
context and a tool can fetch it. This is the base pattern nearly every coding
and research agent runs on, so the value in reading it closely is less "should
I use this" than understanding its failure modes.

**What it costs.** Many calls, and an environment that has to exist and be
reliable. The trajectory grows with every observation, so long runs press
against the context window and the early thoughts fall out of effective view.

**Limits.** Three, all reported by the authors and all recognisable from
practice:

- **It inherits retrieval quality.** A non-informative result derails the
  reasoning, and the model struggles to recover and reformulate — a failure
  loop anyone who has watched an agent search the same wrong phrase four
  times will recognise.
- **The structure constrains it.** Forcing every step into thought-action-
  observation reduces flexibility in how reasoning can be expressed, and the
  paper measures that cost: ReAct beats chain-of-thought on fact verification
  but trails it on multi-hop question answering, where free reasoning helps
  more than retrieval does.
- **Prompting alone is not close to expert performance** on the interactive
  benchmarks. The authors' strongest results come from switching between
  ReAct and CoT with self-consistency rather than committing to either.

The practical lesson for an agent brief: give the agent a sanctioned way to
say that a search failed and to try a different formulation, because the
default behaviour under a bad observation is repetition.

**Provenance.** Yao et al. (2022),
[arXiv 2210.03629](https://arxiv.org/abs/2210.03629), with PaLM-540B, on
HotpotQA, FEVER, ALFWorld, and WebShop.

## Reflexion

**Mechanics.** Add a loop across attempts. Three components:

- **Actor** — generates the trajectory. Usually a ReAct or CoT agent.
- **Evaluator** — scores that trajectory, by rule or by model.
- **Self-reflection** — turns the score and the trajectory into a verbal
  critique, stored in memory and prepended to the next attempt.

The cycle is: attempt, evaluate, reflect, attempt again with the reflection in
context. No weights change; the learning is entirely text in the prompt, which
is why the authors call it verbal reinforcement.

**When it pays.** When attempts are cheap, failure is detectable, and the same
mistake recurs. Test-driven code generation is the ideal case: the test
suite is the evaluator, and the critique it produces is specific. The
catalogue also reports strong results on interactive decision-making and
multi-hop question answering.

**What it costs.** Several full attempts per task, plus the evaluation and
reflection calls. It is the most expensive loop here after tree of thoughts,
and it only pays when the first attempt genuinely fails often.

**Limits.** All three are worth taking seriously before building on it:

- **It depends on accurate self-evaluation.** On complex tasks the agent has
  to judge its own work, and a confidently wrong self-assessment turns the
  loop into reinforcement of the error.
- **Memory is bounded.** The implementation uses a sliding window with a
  maximum capacity, so on long tasks early lessons are evicted. Durable
  storage is suggested for anything substantial.
- **Test-driven generation needs specifiable behaviour.** Where output is
  non-deterministic or depends on the environment, there is no clean
  input-output mapping to evaluate against, and the evaluator becomes the
  weak link.

**Provenance.** Shinn et al. (2023), "Reflexion: Language Agents with Verbal
Reinforcement Learning", [arXiv 2303.11366](https://arxiv.org/abs/2303.11366).
Reported results include 130 of 134 ALFWorld tasks, and gains over prior work
on MBPP, HumanEval, and LeetCode Hard in Python and Rust.

## Program-aided language models

**Mechanics.** Have the model write a program as its reasoning step, and let
an interpreter produce the answer. The prompt carries few-shot exemplars where
each question appears as a comment and the reasoning appears as code.

```python
# Q: The suite was baselined on 2026-12-05. What date is 90 days later?
from datetime import datetime, timedelta
baselined = datetime(2026, 12, 5)
later = baselined + timedelta(days=90)
later.strftime('%Y-%m-%d')
```

The model continues the pattern for the new question, and the generated code
is executed.

**When it pays.** Any reasoning chain whose hard part is arithmetic, dates, or
mechanical data manipulation. Models are unreliable arithmetic engines and
interpreters are exact, so moving the calculation across that boundary removes
the error class rather than reducing it.

**What it costs.** You have to execute generated code, which is the whole
risk. In a trusted setting that is a sandbox and a timeout; where any part of
the input is untrusted, generated code is an execution primitive an attacker
would like to reach, so the sandbox is not optional. See
[prompt injection](risks.md#prompt-injection).

**Limits.** It moves the failure rather than removing it: the model can still
write a program that computes the wrong thing correctly. Code is easier to
review than a prose chain, which is a genuine advantage, but it is not
self-validating. PAL also needs a runtime, which rules it out where you have
only a model call.

**Provenance.** Gao et al. (2022),
[arXiv 2211.10435](https://arxiv.org/abs/2211.10435).

## Automatic reasoning and tool-use

**Mechanics.** A frozen model generates its reasoning steps as a program,
interleaving chain-of-thought with tool calls, and selects its own
demonstrations. A task library holds multi-step reasoning and tool-use
demonstrations; for a new task, ART retrieves related demonstrations from it
and generalises. Generation pauses at each tool call, the output is spliced in,
and generation resumes. Both libraries are editable, so a human can correct a
reasoning step or add a tool without retraining.

**When it pays.** When you have many related tasks and want tool use to
generalise across them rather than hand-writing a prompt per task. The
human-in-the-loop correction path is the distinctive part: mistakes become
library edits.

**What it costs.** The library is the system, and it has to be built and
curated. For a single task this is strictly more work than writing a
[ReAct](#react) prompt by hand.

**Limits.** The catalogue reports improvements over few-shot prompting and
automatic CoT on unseen tasks, and gains over hand-written CoT when human
feedback is included, but shows the results only as a figure and names no
failure modes. Treat the magnitude as unverified here.

**Provenance.** Paranjape et al. (2023),
[arXiv 2303.09014](https://arxiv.org/abs/2303.09014).

## Automatic prompt engineer

**Mechanics.** Treat instruction wording as a search problem. An inference
model proposes candidate instructions from output demonstrations, each
candidate is executed against a target model, and the best is selected by
score. Black-box optimisation, with natural language as the search space.

**When it pays.** When a prompt runs often enough that a wording improvement
compounds, and you have a scored eval to select against. The scored eval is
the precondition, not an optional extra — without it there is nothing to
optimise and you are back to picking by impression.

**What it costs.** Many model calls per round. It also produces instructions
nobody wrote and nobody can explain, which is an acceptable trade for a
production classifier and a poor one for a skill file humans maintain.

**Limits.** It optimises against the metric you gave it, including that
metric's blind spots. A selection that improves a held-out score while
degrading behaviour you forgot to measure is the expected outcome, not a
surprise.

**Notable result.** APE found a zero-shot CoT cue that outperforms the
canonical "Let's think step by step": "Let's work this out in a step by step
way to be sure we have the right answer." The guide reports improvements on
MultiArith and GSM8K, as a figure only. The transferable lesson is modest and
real — cue wording matters more than it looks like it should.

**Provenance.** Zhou et al. (2022),
[arXiv 2211.01910](https://arxiv.org/abs/2211.01910). Related work the guide
lists: Prompt-OIRL ([arXiv 2309.06553](https://arxiv.org/abs/2309.06553)),
OPRO ([arXiv 2309.03409](https://arxiv.org/abs/2309.03409)), AutoPrompt
([arXiv 2010.15980](https://arxiv.org/abs/2010.15980)), Prefix Tuning
([arXiv 2101.00190](https://arxiv.org/abs/2101.00190)), and Prompt Tuning
([arXiv 2104.08691](https://arxiv.org/abs/2104.08691)).

## Active-Prompt

**Mechanics.** Choose which examples deserve human annotation, instead of
annotating whichever came first. Four steps:

1. Query the model k times on each training question, with or without a few
   CoT examples.
1. Compute an uncertainty metric over the k answers — disagreement among them.
1. Send the most uncertain questions to a human, who writes the reasoning
   chain by hand.
1. Use those newly annotated exemplars for inference.

**When it pays.** When CoT exemplars are the bottleneck, annotation time is
scarce, and you have a pool of representative questions. It is a labelling
strategy more than a prompting technique, and it answers a real problem: a
fixed set of hand-written exemplars rarely suits every task you later apply it
to.

**What it costs.** k calls per candidate question to measure uncertainty, plus
the human annotation it directs. It needs a question pool, which rules it out
for one-off prompts.

**Limits.** Disagreement is a proxy for difficulty, and a model can be
confidently and consistently wrong — those questions score as certain and
never reach the annotator, which is exactly where annotation would help most.
The guide names no failure modes.

**Provenance.** Diao et al. (2023),
[arXiv 2302.12246](https://arxiv.org/abs/2302.12246).

## Directional stimulus prompting

**Mechanics.** Train a small policy model to generate a hint, or stimulus, for
each input. The hint is added to the prompt for a frozen black-box model,
steering it toward the wanted output without any access to its weights.

**When it pays.** When you cannot fine-tune the model that matters, need
per-input steering rather than one fixed instruction, and have enough data to
train the small model. Summarisation with required coverage of specific points
is the guide's example domain.

**What it costs.** A trained model in the loop, with the data collection and
training that implies. This is the least prompt-like entry in the catalogue
and the least likely to be the right answer to a prompting problem.

**Limits.** The guide's example is marked as coming soon and shows only a
comparison diagram, so there is nothing here to evaluate the technique
against. Read the paper before building on it.

**Provenance.** Li et al. (2023),
[arXiv 2302.11520](https://arxiv.org/abs/2302.11520).

## Multimodal chain-of-thought

**Mechanics.** Extend chain-of-thought to prompts carrying both text and
images, in two stages: generate a rationale from the multimodal input, then
infer the answer from the rationale. Separating the two keeps the answer step
from having to re-interpret the image.

**When it pays.** Tasks where the evidence is visual and the reasoning is
multi-step — reading a chart, a diagram, or a screenshot and reasoning about
what it shows. For agent work, the obvious case is reasoning about a
screenshot of a running interface.

**What it costs.** Two stages, and a model that accepts images. The usual CoT
caveat applies doubly: a rationale that misreads the image will be fluent
about it.

**Provenance.** Zhang et al. (2023), covered at
[the guide's multimodal CoT page][mmcot].

[mmcot]: https://www.promptingguide.ai/techniques/multimodalcot

## Graph prompting

**Mechanics.** Represent the input as a graph and prompt over that structure,
so relationships are explicit rather than implied by the order of sentences.

**When it pays.** Where the data is genuinely relational and flattening it to
prose loses the edges — dependency graphs, call graphs, entity relationships.

**Limits.** The guide's page is a stub: it names the direction and cites no
worked example or result. Treat it as an open area rather than a technique
with established practice, and read the primary literature before relying on
it.

**Provenance.** See [the guide's graph prompting page][graph].

[graph]: https://www.promptingguide.ai/techniques/graph
