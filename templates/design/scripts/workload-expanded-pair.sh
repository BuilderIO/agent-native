#!/usr/bin/env bash
set -euo pipefail
out="$RUNNER_TEMP/runtime-budget"
mv .output "$RUNNER_TEMP/control-output"
(cd ../.. && git apply .github/qa-evidence/design-workload-footprint/expanded-pair/candidate.patch)
pnpm --filter @agent-native/core build
DESIGN_FOOTPRINT_PROFILE_MAP=allocation pnpm build
mv .output "$RUNNER_TEMP/candidate-output"
(cd ../.. && pnpm exec vitest run --root packages/core src/shared/html-document.spec.ts)
pnpm exec vitest run app/components/design/design-canvas/native-preview-surface.test.ts
start_arm() {
  local arm="$1"
  ln -sfn "$RUNNER_TEMP/$arm-output" .output
  setsid pnpm start > "$RUNNER_TEMP/expanded-$arm-server.log" 2>&1 &
  server_pid=$!
  trap stop_server EXIT
  for _ in $(seq 1 120); do
    curl -sf -o /dev/null "$APP_URL/_agent-native/ping" && break
    sleep 1
  done
  curl -fsS -o /dev/null "$APP_URL/_agent-native/ping"
}
stop_server() {
  kill -TERM -- "-$server_pid" 2>/dev/null || true
  wait "$server_pid" || true
  trap - EXIT
}
for phase in control-1 candidate-1 candidate-2 control-2; do
  arm="${phase%-*}"
  start_arm "$arm"
  DESIGN_FOOTPRINT_PROFILE=1 timeout 4m pnpm exec tsx scripts/workload-footprint.ts empty "$out/$phase-allocation.ndjson"
  if [[ "${phase#*-}" == 1 ]]; then
    DESIGN_FOOTPRINT_DRAG=1 timeout 4m pnpm exec tsx scripts/workload-footprint.ts editable-path "$out/$arm-fidelity.ndjson"
  fi
  stop_server
done
python3 - "$out" <<'PY'
import json,pathlib,sys,statistics
root=pathlib.Path(sys.argv[1])
def phase(file,key):
    return next(r for r in map(json.loads,file.open()) if r['phase']==key)
def numbers(arm):
    return [phase(f,'cold-retained-allocation')['heapAfterForcedCollection']['usedSize'] for f in sorted(root.glob(arm+'-*-allocation.ndjson'))]
assert phase(root/'control-fidelity.ndjson','path-visual-reference')['sha256'] == phase(root/'candidate-fidelity.ndjson','path-visual-reference')['sha256']
for arm in ('control','candidate'):
    phase(root/(arm+'-fidelity.ndjson'),'native-drag')
control=numbers('control')
cand=numbers('candidate')
delta=statistics.median(control)-statistics.median(cand)
print(json.dumps(dict(control=control,candidate=cand,delta=delta)))
(root/'expanded-comparison.json').write_text(json.dumps(dict(control=control,candidate=cand,medianPostGcSavedBytes=delta,ladderDiagnosticThresholdBytes=2000000)))
if delta>=2e6:(root/'run-expanded-ladder').touch()
PY
if [[ -e "$out/run-expanded-ladder" ]]; then
  for phase in control-1 candidate-1 candidate-2 control-2; do
    start_arm "${phase%-*}"
    timeout 15m pnpm exec tsx scripts/workload-footprint.ts empty "$out/$phase-ladder.ndjson"
    stop_server
  done
fi
