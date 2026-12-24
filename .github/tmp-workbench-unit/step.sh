#!/bin/bash
# Runs one phase and says how it ended. offline.mjs hands on the exit code of unit.mjs only after its own checks passed: no way
# out before and after, the network back, and a proven cleanup. In every other case it ends with 1. So these codes, which only
# unit.mjs uses, prove a phase that ran to its end, also when its result is red. Anything else leaves both words unsaid.
set -uo pipefail
code=0
bash "$UNIT/offline.sh" "$1" || code=$?
case "$code" in
  0 | 41) echo "completed=true" >>"$GITHUB_OUTPUT" ;;
  40) printf 'completed=true\nfailed_tests=true\n' >>"$GITHUB_OUTPUT" ;;
esac
exit "$code"
