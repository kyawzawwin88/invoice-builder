---
name: git-conventional-commit
description: Write git commit messages following the Conventional Commits v1.0.0 specification. Use whenever committing changes, writing or reviewing a commit message, asked for "conventional commits", commit message format/style, or setting up commit-message validation (commit-msg hook).
---

# git-conventional-commit — Conventional Commits v1.0.0

Every commit message MUST follow the [Conventional Commits v1.0.0 spec](https://www.conventionalcommits.org/en/v1.0.0/#specification). Paths below are relative to the project root. A validator ships with this skill at `.claude/skills/git-conventional-commit/validate.sh` — run any commit message through it before committing.

## Format

```
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

- **type** — required noun: `feat` (new feature → SemVer MINOR), `fix` (bug fix → SemVer PATCH), or others: `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- **scope** — optional noun in parentheses naming the codebase section: `fix(parser):`. Must be non-empty if present.
- **description** — required short summary, immediately after the colon **and a space**. Imperative mood, no trailing period, keep the header ≤ 72 chars.
- **body** — optional free-form paragraphs, separated from the description by exactly **one blank line**.
- **footers** — one blank line after the body; `Token: value` per line. Tokens use hyphens instead of spaces (`Reviewed-by:`, `Refs: #123`). The one exception is `BREAKING CHANGE`.

## Breaking changes

Signal a breaking change in either (or both) of two ways:

1. **`!` before the colon**: `feat(api)!: send an email to the customer when a product is shipped`
2. **Uppercase footer**: `BREAKING CHANGE: environment variables now take precedence over config files` (`BREAKING-CHANGE:` is a valid synonym; lowercase is NOT valid — this is the spec's only case-sensitive token)

Either form maps to a SemVer MAJOR bump, regardless of type.

## Examples (all pass `validate.sh`)

```
docs: correct spelling of CHANGELOG
```

```
feat(lang): add Polish language
```

```
feat: allow provided config object to extend other configs

BREAKING CHANGE: `extends` key in config file is now used for extending other config files
```

```
fix: prevent racing of requests

Introduce a request id and a reference to latest request. Dismiss
incoming responses other than from latest request.

Reviewed-by: Z
Refs: #123
```

## Validate a message (agent path)

Run the message through the validator; exit 0 = valid, 1 = invalid with reasons on stderr:

```bash
.claude/skills/git-conventional-commit/validate.sh "feat(lang): add Polish language"
```

Multi-line messages via argument or stdin both work:

```bash
printf 'feat: extend config\n\nBREAKING CHANGE: extends key changed\n' | .claude/skills/git-conventional-commit/validate.sh
```

Validate the message git is about to record (usable from a `commit-msg` hook):

```bash
.claude/skills/git-conventional-commit/validate.sh -f .git/COMMIT_EDITMSG
```

## Enforce on every commit (commit-msg hook)

From the repo root of any git repository:

```bash
cp .claude/skills/git-conventional-commit/validate.sh .git/hooks/
printf '#!/bin/sh\nexec .git/hooks/validate.sh -f "$1"\n' > .git/hooks/commit-msg
chmod +x .git/hooks/commit-msg .git/hooks/validate.sh
```

After this, `git commit -m "added stuff"` is rejected with the reason, and `git commit -m "feat: add greeting"` goes through.

## Gotchas

- The colon **must** be followed by a space — `feat:add thing` is invalid (spec rule 1). This is the most common mistake.
- The body needs a blank line after the description; `git commit -m "title" -m "body"` inserts it for you, but a hand-written `-m "title\nbody"` does not.
- `breaking change:` in lowercase is silently ignored by conventional-commit tooling (no MAJOR bump) — the validator flags it as an error rather than letting it pass.
- Types are case-insensitive per the spec (rule 15), so `Feat:` passes validation — but stick to lowercase for consistency with tooling defaults.
- The validator strips `#`-comment lines like git does, so it works on `COMMIT_EDITMSG` files that still contain the commented status block.
- Revert commits: use the `revert` type and reference the reverted SHAs in a footer, e.g. `revert: let us never speak of the noodle incident` + `Refs: 676104e, a215868`.
