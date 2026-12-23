#!/bin/bash
# Runs one phase of look.mjs inside the reviewed offline firewall group, with a clean environment.
set -euo pipefail
exec sudo -n /usr/bin/env -i GITHUB_ACTIONS=true RUNNER_ENVIRONMENT="$RUNNER_ENVIRONMENT" \
  GITHUB_OUTPUT="$GITHUB_OUTPUT" HOME="$HOME" PATH="$PATH" LANG=en_US.UTF-8 "$(command -v node)" \
  .github/tmp-chat-standin/offline.mjs "$(id -u)" "$LOOK/look.mjs" \
  "$1" "$RUNNER_TEMP/code" "$RUNNER_TEMP/local" "$PATCH" "$RUNNER_TEMP/asks" "$RUNNER_TEMP/look-mouse"
