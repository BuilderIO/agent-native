#!/bin/bash
# Runs one phase of prove.mjs inside the reviewed offline firewall group, with a clean environment.
set -euo pipefail
exec sudo -n /usr/bin/env -i GITHUB_ACTIONS=true RUNNER_ENVIRONMENT="$RUNNER_ENVIRONMENT" \
  GITHUB_OUTPUT="$GITHUB_OUTPUT" HOME="$HOME" PATH="$PATH" LANG=en_US.UTF-8 "$(command -v node)" \
  "$PROOF/offline.mjs" "$(id -u)" "$PROOF/prove.mjs" "$1" "$RUNNER_TEMP/code" "$PATCH" "$RUNNER_TEMP/tools"
