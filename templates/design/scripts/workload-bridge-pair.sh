#!/usr/bin/env bash
set -euo pipefail
out="$RUNNER_TEMP/runtime-budget"
for arm in control candidate; do
  if [[ "$arm" == candidate ]]; then
    (cd ../.. && git apply .github/qa-evidence/design-workload-footprint/bridge-pair/candidate.patch)
    DESIGN_FOOTPRINT_PROFILE_MAP=allocation pnpm build
  fi
  setsid pnpm start > "$RUNNER_TEMP/bridge-$arm-server.log" 2>&1 &
  server_pid=$!
  stop_server() {
    kill -TERM -- "-$server_pid" 2>/dev/null || true
    wait "$server_pid" || true
  }
  trap stop_server EXIT
  for _ in $(seq 1 120); do
    curl -sf -o /dev/null "$APP_URL/_agent-native/ping" && break
    sleep 1
  done
  curl -fsS -o /dev/null "$APP_URL/_agent-native/ping"
  for trial in 1 2; do
    DESIGN_FOOTPRINT_PROFILE=1 timeout 4m pnpm exec tsx scripts/workload-footprint.ts empty "$out/$arm-allocation-$trial.ndjson"
    timeout 15m pnpm exec tsx scripts/workload-footprint.ts empty "$out/$arm-ladder-$trial.ndjson"
  done
  DESIGN_FOOTPRINT_DRAG=1 timeout 4m pnpm exec tsx scripts/workload-footprint.ts editable-path "$out/$arm-fidelity.ndjson"
  stop_server
  trap - EXIT
done
python3 - "$out" <<'PY'
import json,pathlib,sys
root=pathlib.Path(sys.argv[1])
def read(name):
    rows=list(map(json.loads,(root/(name+'-fidelity.ndjson')).open()))
    assert any(r['phase']=='native-drag' for r in rows)
    return next(r['sha256'] for r in rows if r['phase']=='path-visual-reference')
assert read('candidate') == read('control'), 'Rendered path screenshot changed'
PY
