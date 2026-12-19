#!/usr/bin/env bash
# validate.sh — validate a commit message against Conventional Commits v1.0.0
# https://www.conventionalcommits.org/en/v1.0.0/#specification
#
# Usage:
#   validate.sh "feat: add farm list automation"   # message as argument
#   validate.sh -f .git/COMMIT_EDITMSG             # message from file (commit-msg hook)
#   echo "fix: prevent racing" | validate.sh       # message from stdin
#
# Exit 0 = valid, exit 1 = invalid (reasons printed to stderr).

set -u

msg=""
if [ "${1:-}" = "-f" ]; then
  [ -r "${2:-}" ] || { echo "error: cannot read file '${2:-}'" >&2; exit 2; }
  msg=$(cat "$2")
elif [ $# -ge 1 ]; then
  msg="$1"
else
  msg=$(cat)
fi

# Strip comment lines the way git does before recording the message.
msg=$(printf '%s\n' "$msg" | grep -v '^#' || true)

fail=0
err() { echo "INVALID: $1" >&2; fail=1; }

header=$(printf '%s\n' "$msg" | head -n1)

if [ -z "$header" ]; then
  err "empty commit message"
  exit 1
fi

# Rule 1/4/5/13: <type>[(scope)][!]: <description>
# type = noun (letters only); scope = noun in parens, non-empty; '!' before colon;
# colon MUST be followed by a space and a non-empty description.
header_re='^[A-Za-z]+(\([^()]+\))?!?: [^ ].*$'
if ! printf '%s' "$header" | grep -Eq "$header_re"; then
  err "header '\`$header\`' does not match '<type>[(scope)][!]: <description>'"
  # Pinpoint the most common mistakes:
  if printf '%s' "$header" | grep -Eq '^[A-Za-z]+(\([^()]+\))?!?:[^ ]'; then
    err "missing space after the colon (rule 1: colon and space are required)"
  elif ! printf '%s' "$header" | grep -q ':'; then
    err "no ':' found — every commit needs a type prefix like 'feat: ' or 'fix: '"
  elif printf '%s' "$header" | grep -Eq '^[A-Za-z]+\(\)'; then
    err "scope must be a non-empty noun in parentheses (rule 4)"
  fi
fi

# Rule 6: body (anything after the header) must be separated by one blank line.
line2=$(printf '%s\n' "$msg" | sed -n '2p')
total_lines=$(printf '%s\n' "$msg" | wc -l | tr -d ' ')
if [ "$total_lines" -gt 1 ] && [ -n "$line2" ]; then
  err "body must be preceded by exactly one blank line after the description (rule 6)"
fi

# Rules 12/15/16: BREAKING CHANGE footer must be uppercase, with ': ' separator.
# Catch lowercase/mixed-case variants (rule 15's one case-sensitive exception).
if printf '%s\n' "$msg" | grep -Eiq '^[[:space:]]*breaking[- ]change' ; then
  if ! printf '%s\n' "$msg" | grep -Eq '^BREAKING[- ]CHANGE: '; then
    err "breaking-change footer must be uppercase 'BREAKING CHANGE: ' or 'BREAKING-CHANGE: ' (rules 12, 15, 16)"
  fi
fi

if [ "$fail" -eq 0 ]; then
  echo "OK: conventional commit"
  exit 0
fi
exit 1
