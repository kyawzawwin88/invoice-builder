---
name: prompt-engineering
description: Chooses, writes, diagnoses, and repairs prompts using the established prompt-engineering catalogue — zero-shot, few-shot, chain-of-thought, self-consistency, prompt chaining, tree of thoughts, generated knowledge, RAG, ReAct, Reflexion, PAL, ART, APE, Active-Prompt, meta prompting, and directional stimulus. Applies whenever a task writes or fixes text whose job is to instruct a model; a subagent brief, a SKILL.md, an AGENTS.md or CLAUDE.md, an agent's tool-use loop, a judge prompt for an eval, or a prompt shipped in product code. It covers requests such as "this prompt is not working", "the agent ignores my format", "the model keeps inventing facts", or "write instructions for X", including when no technique is named, and it carries the defenses for prompt injection, prompt leaking, and hallucination.
---

# Prompt engineering

This skill helps you pick the smallest change that fixes a prompt, and name
the technique you picked so the next reader can tell whether it still applies.
It is for the moment when instructions have started to strain — an agent
follows four of your five rules, a format holds for three calls and drifts on
the fourth, a reasoning step lands on a confident wrong number, a brief that
reads perfectly to you produces something unrecognisable.

It carries a symptom-to-technique table, a repair loop, and reference notes on
all 18 techniques in the catalogue plus the adversarial and factuality risks.
Its examples are agent and skill instructions, because that is where the
prompts in this repository live: [`agentic_skills_dev/`](../AGENTS.md) skills,
subagent briefs, and the judge prompts in [`evals/`](../../evals/AGENTS.md).

The thing to carry away, if you read nothing else: **most failing prompts are
not missing a technique, they are missing a sentence**. The catalogue below is
worth reaching for only after the instruction says plainly what you want, and
a surprising share of prompts never get that far. Reaching for
chain-of-thought when the real problem is that the instruction never named the
output format buys nothing and costs tokens on every call afterwards.

## Before reaching for a technique

A technique answers a failure that has already happened, on inputs you have
already seen. Applied speculatively it is cost: more tokens, more latency, and
more prompt for a later reader to understand. Work through this first.

1. Name the failure in one sentence, describing what the output *did* rather
   than what it lacked. "It returned prose where the schema asked for JSON" is
   a failure you can act on. "It did not follow instructions" is not.
1. Read the instruction back as though you had never seen the task. Most
   repairs live here, in [fundamentals.md](references/fundamentals.md):
   a command verb, a named output format, a delimiter between instruction and
   data, one fewer irrelevant detail.
1. Sort the failure into knowledge, reasoning, or format. The three take
   different techniques, and treating one as another is the common waste —
   examples do not fix arithmetic, and step-by-step reasoning does not supply
   a fact the model never had.
1. Check whether you are telling the model what not to do. Prohibitions invite
   vague compliance; the repair is to state the wanted behaviour and give the
   exact fallback for when it cannot be met.
1. Try it on several inputs before concluding anything. A prompt that works on
   one input tells you almost nothing, which is the single most common
   measurement error in prompt work.

## Choosing a technique

Each row is a failure you can observe, not a goal you have.

| Symptom in the output | Reach for | Notes |
| --- | --- | --- |
| Task is familiar and the instruction is vague | Nothing yet — tighten the instruction | [fundamentals](references/fundamentals.md#writing-the-instruction) |
| Format drifts between otherwise good answers | An output indicator, then demonstrations | [few-shot](references/core-techniques.md#few-shot-prompting) |
| The shape is right and the convention is yours alone | Few-shot demonstrations | [few-shot](references/core-techniques.md#few-shot-prompting) |
| A parser consumes the output and a malformed answer is unacceptable | A schema the decoder enforces, not more wording | [fundamentals](references/fundamentals.md#output-indicators) |
| The failure has to become impossible rather than less likely | A mechanism outside the prompt: a schema, code, a permission | [fundamentals](references/fundamentals.md#output-indicators) |
| The model is doing arithmetic or anything else code does exactly | Program-aided prompting, with the harness running the code | [PAL](references/agentic-techniques.md#program-aided-language-models) |
| The answer has to start in a given shape and no schema is available | Prefill the model's turn with the first characters of it | [fundamentals](references/fundamentals.md#output-indicators) |
| Multi-step arithmetic or logic lands on a confident wrong answer | Chain-of-thought | [CoT](references/core-techniques.md#chain-of-thought-prompting) |
| No room for exemplars, reasoning still needed | Zero-shot CoT | [CoT](references/core-techniques.md#chain-of-thought-prompting) |
| Same prompt, same input, answer varies run to run | Self-consistency — sample and vote | [self-consistency](references/core-techniques.md#self-consistency) |
| One prompt does extraction and composition at once | Prompt chaining | [chaining](references/core-techniques.md#prompt-chaining) |
| The task needs candidate plans weighed before committing | Tree of thoughts | [ToT](references/core-techniques.md#tree-of-thoughts) |
| A fact the task depends on is missing, and it changes over time | Retrieval augmented generation | [RAG](references/agentic-techniques.md#retrieval-augmented-generation) |
| Commonsense background is missing and there is no corpus to retrieve | Generated knowledge | [knowledge](references/core-techniques.md#generated-knowledge-prompting) |
| You are writing many prompts of one shape and examples dominate the budget | Meta prompting | [meta](references/core-techniques.md#meta-prompting) |
| An agent must look things up while it reasons | ReAct | [ReAct](references/agentic-techniques.md#react) |
| An agent repeats the same mistake across attempts | Reflexion | [Reflexion](references/agentic-techniques.md#reflexion) |
| Arithmetic or date handling inside a reasoning chain | Program-aided language models | [PAL](references/agentic-techniques.md#program-aided-language-models) |
| Reasoning and tool choice both need to generalise to new tasks | Automatic reasoning and tool-use | [ART](references/agentic-techniques.md#automatic-reasoning-and-tool-use) |
| You are hand-tuning instruction wording by trial | Automatic prompt engineer | [APE](references/agentic-techniques.md#automatic-prompt-engineer) |
| Your hand-written CoT exemplars do not suit the task | Active-Prompt | [Active-Prompt](references/agentic-techniques.md#active-prompt) |
| A frozen model needs per-input steering you cannot fine-tune in | Directional stimulus prompting | [DSP](references/agentic-techniques.md#directional-stimulus-prompting) |
| Untrusted text reaches a trusted instruction | Injection defenses | [risks](references/risks.md#prompt-injection) |
| The prompt's own exemplars or rules come back in the output | Leaking defenses | [risks](references/risks.md#prompt-leaking) |
| Confident, coherent, invented facts | Factuality mitigations | [risks](references/risks.md#factuality) |

## The repair loop

When a prompt is already written and failing, this is the order that wastes
least. Each step either fixes the prompt or tells you which reference to open.

1. **Reproduce it.** Collect three or four inputs where it fails and two where
   it works. Without the working cases a repair cannot be told from a
   regression, and prompt changes regress quietly.
1. **Read the output as evidence.** A model that answers a question you did
   not ask is usually reading a sentence you did not mean to write. The output
   often points at the exact phrase. What you have at the end of this step is
   a hypothesis and not a finding — a handful of failures cannot separate your
   explanation from a neighbouring one. Mark it as provisional when you hand
   it to someone else, and name the check that would confirm it against their
   failures rather than yours.
1. **Ask whether the prompt is the right place to fix it.** Before editing a
   word, check whether something outside the prompt removes the failure rather
   than making it less likely: a schema the decoder enforces, the arithmetic
   done in code, the untrusted text passed as a value, a narrower tool
   permission. Where one exists and the failure actually matters — a parser
   consumes the answer, money moves, an injection would act — do that first
   and let the wording become documentation of it. Walking the ladder below
   when the architectural fix was available is the most common way this loop
   wastes a day, and the reason to ask the question before you start rather
   than after the second re-run.
1. **Fix the instruction first.** Command verb, output format, delimiters,
   irrelevant detail removed, prohibitions rewritten as the wanted behaviour.
   Re-run. A large share of failures end here.
1. **Add the smallest technique that matches the sort.** Format failure takes
   an output indicator, or a decoder-enforced schema where the consumer is
   code; reasoning failure takes a reasoning technique; knowledge failure
   takes retrieval or generated knowledge. One at a time, so you can tell
   which one worked.
1. **Re-run on the whole set, failures and working cases both.** Keep the
   change only if the working cases survive.
1. **Write down what you tried.** One line next to the prompt naming the
   failure it answers. A technique whose reason is not recorded reads as
   decoration, and the next person deletes it or copies it into a prompt where
   it does nothing.

## Stop signs

Five moves that look like fixes and are not.

- **Listing what not to do.** "Do not ask for personal information" leaves the
  model to guess what to do instead, and it guesses badly. Name the wanted
  behaviour and give the exact words for the fallback case.
- **Adding examples to fix arithmetic.** Demonstrations teach format and label
  space, not multi-step reasoning — the catalogue's own few-shot page shows
  four well-formed examples failing a sum that one line of chain-of-thought
  gets right. Sort the failure before you treat it. Note what this does and
  does not license: the examples are not the problem and deleting them is not
  the fix. Usually the move is to change what one example *demonstrates*, so
  that it shows the intermediate steps, rather than to add six more showing
  only answers.
- **Capitalised emphasis instead of a sentence.** Shouting a rule does not add
  the information the rule was missing, and in a long prompt the shouted lines
  compete with each other. Write the reason the rule exists; a model that
  understands why can handle the case you did not foresee.
- **Trusting one sample.** Prompt changes are evaluated on distributions, not
  anecdotes. One good run after a change is roughly as likely as one good run
  before it.
- **Interpolating untrusted text into an instruction.** Any text your prompt
  did not author — a fetched page, a file, a tool result, a user's message —
  can carry instructions. Delimiting it in a labelled region is where most
  people stop, and it is the second-best move: a delimiter is a convention
  the content can imitate, and hardening it with random sentinels makes it a
  better convention rather than a boundary. Where the call allows it, pass
  the text as a value the instruction refers to — a JSON-quoted string your
  serialiser produced — so an injected newline or heading arrives as data
  and not as a line of your prompt. See
  [risks.md](references/risks.md#prompt-injection).

## Pairs people confuse

- **Chain-of-thought and self-consistency.** CoT changes what one answer looks
  like; self-consistency changes how many answers you take and picks the
  majority. Self-consistency runs *on top of* CoT, and multiplies its cost.
- **Prompt chaining and tree of thoughts.** Chaining is a fixed pipeline whose
  stages you wrote. ToT is a search the model steers, with candidates scored
  and abandoned. Chaining is cheaper and debuggable; reach for ToT only when
  the path genuinely cannot be fixed in advance.
- **RAG and generated knowledge.** Both put facts in the context before the
  question. RAG fetches them from a source you control, so they can be cited
  and corrected; generated knowledge asks the model to state them from its own
  weights, which cannot fix a fact it never had.
- **ReAct and Reflexion.** ReAct interleaves thought and action *within* one
  attempt. Reflexion adds a loop *across* attempts, writing a critique into
  memory for the next try. Reflexion generally wraps a ReAct or CoT actor.
- **PAL and chain-of-thought.** Both produce intermediate steps. CoT's steps
  are prose the model also has to evaluate; PAL's steps are code an
  interpreter evaluates, which is why PAL wins wherever the failure is
  arithmetic rather than judgement.
- **Few-shot and fine-tuning.** Both teach by example. Examples in the prompt
  cost tokens on every call and change in one edit; fine-tuning front-loads
  the cost and freezes the behaviour. When examples grow past a handful and
  stop improving, that is the signal to weigh the other.
- **APE and Active-Prompt.** APE searches for better *instruction* wording.
  Active-Prompt picks which *examples* are worth a human's annotation effort,
  by finding the inputs the model is least certain about.
- **Meta prompting and few-shot.** Few-shot shows filled-in instances; meta
  prompting shows the empty shape and lets the model fill it. Meta prompting
  is cheaper and more general, and it assumes the model already knows the task
  — on genuinely novel tasks it degrades towards zero-shot.

## Writing instructions for agents and skills

Most prompts in this repository instruct an agent rather than answer a
question, which changes what the catalogue is for. Four things carry over.

- **A brief is a prompt, and the same rules bind it.** A subagent brief that
  names the files, the boundaries, and what done looks like is the instruction
  step above, done properly. One that says "based on the findings" assumes
  context the fresh agent does not have, which is an impreciseness failure
  wearing a different hat.
- **Put the decision procedure where the decision happens.** A rule in
  paragraph nine about a choice made in step one is read too late. This is why
  a selection table beats a list of descriptions: it is organised by the
  question the reader actually has.
- **Progressive disclosure is a token budget, and it is also a reasoning
  budget.** Detail an agent does not need is detail it can be distracted by.
  The folder's convention — a short `SKILL.md` pointing into
  `references/` — is the structural form of the "only relevant details"
  tip from [fundamentals.md](references/fundamentals.md#specificity).
- **Explain why a rule exists.** An agent that knows the reason can apply it
  to the case you did not list; one given a bare prohibition cannot. This is
  also the practical repair for the shouting anti-pattern: a sentence of
  reasoning does what a capitalised imperative only gestures at.

[references/agent-instructions.md](references/agent-instructions.md) works
these through for skill files, subagent briefs, tool-use loops, and the judge
prompts in the eval suites.

## Reference notes

Read the file for the problem you have. Each technique entry gives the
mechanics, when it pays for itself, what it costs, and the paper it came from.

- [Fundamentals](references/fundamentals.md) — the four prompt elements,
  writing instructions, specificity, delimiters, output indicators, saying
  what to do instead of what not to do, and the sampling settings that change
  a prompt's behaviour without changing its text.
- [Core techniques](references/core-techniques.md) — zero-shot, few-shot,
  chain-of-thought and its three variants, self-consistency, meta prompting,
  generated knowledge, prompt chaining, and tree of thoughts.
- [Agentic techniques](references/agentic-techniques.md) — RAG, ReAct,
  Reflexion, PAL, ART, APE, Active-Prompt, directional stimulus prompting,
  multimodal CoT, and graph prompting.
- [Risks](references/risks.md) — prompt injection, prompt leaking,
  jailbreaking, the defenses that hold and the ones that do not, factuality,
  and bias in exemplar selection.
- [Agent instructions](references/agent-instructions.md) — applying all of the
  above to skill files, subagent briefs, tool-use loops, and judge prompts.

## Attribution

The technique catalogue, the names, and the selection of entries follow the
[Prompt Engineering Guide][guide] by DAIR.AI, which is MIT licensed. None of
its prose or examples is reproduced here: every reference note is written from
scratch, and the worked examples are written against this repository's own
skills and eval suites. Read the guide itself as a second treatment and for
its links to primary sources — the reference notes cite the same papers by
author, year, and arXiv identifier so you can go straight to them.

Techniques carry their papers' names, not the guide's, and the papers are
where the claims about what a technique does are actually established. Where a
guide page states a result without reproducing the evidence, the reference
notes say so rather than repeating the claim as settled.

[guide]: https://www.promptingguide.ai/
