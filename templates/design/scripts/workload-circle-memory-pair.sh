#!/usr/bin/env bash
set -euo pipefail
out="$RUNNER_TEMP/runtime-budget"
export DESIGN_CIRCLE_SAVE_REPEATS=1
export DESIGN_FOOTPRINT_DESKTOP_TEMP="$RUNNER_TEMP/circle-benchmark-profiles"
mkdir -p "$DESIGN_FOOTPRINT_DESKTOP_TEMP"
mv .output "$RUNNER_TEMP/control-output"
(cd ../.. && git apply .github/qa-evidence/design-circle-memory-comparison/candidate.patch)
pnpm build
mv .output "$RUNNER_TEMP/candidate-output"

stop_server() {
  kill -TERM -- "-$server_pid" 2>/dev/null || true
  wait "$server_pid" || true
  trap - EXIT
}

status=0
for phase in control-1 candidate-1 candidate-2 control-2; do
  arm="${phase%-*}"
  ln -sfn "$RUNNER_TEMP/$arm-output" .output
  setsid pnpm start > "$RUNNER_TEMP/$phase-server.log" 2>&1 &
  server_pid=$!
  trap stop_server EXIT
  for _ in $(seq 1 120); do
    curl -sf -o /dev/null "$APP_URL/_agent-native/ping" && break
    sleep 1
  done
  curl -fsS -o /dev/null "$APP_URL/_agent-native/ping"
  DESIGN_FOOTPRINT_HEADED=1 DESIGN_FOOTPRINT_DESKTOP=1 DESIGN_FOOTPRINT_EDITOR_EXIT=1 \
    timeout -k 20s 14m xvfb-run -a pnpm exec tsx scripts/workload-footprint.ts \
      editable-circles "$out/$phase.ndjson" || status=1
  stop_server
done
exit "$status"
