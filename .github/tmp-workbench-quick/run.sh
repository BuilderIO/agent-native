#!/usr/bin/env bash
# Tool output stays in $raw on the runner. Only report.py's fixed facts are printed or uploaded.
set -uo pipefail
variant=$1
[[ $variant == stock || $variant == patched ]] || exit 2
input="$GITHUB_WORKSPACE/.github/tmp-workbench-quick"
raw="$RUNNER_TEMP/raw"
results="$RUNNER_TEMP/results"
mkdir -p "$raw" "$results" && cd "$GITHUB_WORKSPACE/vscode" || exit 2

finish() {
  python3 -I "$input/report.py" "$variant" "$input" "$raw" "$PWD" "$results/report.json" 2> "$raw/report.log"
  local status=$?
  ((status < 2)) || echo "report failed"
  exit "$status"
}
step() {
  local name=$1 start=$SECONDS status=0
  shift
  "$@" > "$raw/$name.log" 2>&1 || status=$?
  echo "$name $status $((SECONDS - start))" >> "$raw/steps"
  echo "$name: exit $status after $((SECONDS - start)) s"
  return "$status"
}
check_base() {
  local head
  head=$(git rev-parse HEAD) && [[ $head == 5333c1dd678257d8b3d71cbd683e0923ad2d3d0d ]] && git diff --quiet HEAD
}
apply_patch() {
  (cd "$input" && shasum -a 256 -c changes.patch.sha256) &&
    git apply --index "$input/changes.patch" &&
    git diff --cached --name-status --no-renames -- 'src/**/*.test.ts' > "$raw/changed-tests"
}
prefetch_ripgrep() {
  local name=ripgrep-v15.0.1-aarch64-apple-darwin.tar.gz dir code try
  dir="$(node -p 'require("os").tmpdir()')/vscode-ripgrep-cache-1.17.1" && mkdir -p "$dir" || return 1
  for try in 1 2 3; do
    code=$(curl -sSL -o "$dir/$name" -w '%{http_code}' "https://github.com/microsoft/ripgrep-prebuilt/releases/download/v15.0.1/$name")
    [[ $code == 200 ]] && break
    echo "HTTP $code"
    [[ $code == 000 || $code == 5?? ]] || return 1
    sleep $((try * 5))
  done
  echo "2fa16464fd8638588a67c7fc172d3c4b57fbdc65dff366e10b0b0e90734628a6  $dir/$name" | shasum -a 256 -c -
}
select_tests() {
  local file
  : > "$raw/present"
  : > "$raw/absent"
  while read -r file; do
    [[ $file =~ ^src/vs/[A-Za-z0-9_./-]+\.test\.ts$ && $file != *..* ]] || return 1
    if [[ -f $file ]]; then echo "$file" >> "$raw/present"; else echo "$file" >> "$raw/absent"; fi
  done < "$input/tests.txt"
  [[ -s $raw/present ]] && { [[ $variant == stock ]] || [[ ! -s $raw/absent ]]; }
}

step base check_base || finish
if [[ $variant == patched ]]; then step patch apply_patch || finish; fi
step select select_tests || finish
step ripgrep prefetch_ripgrep || finish
step pnpm npm install --global pnpm@12.26.0 --no-audit --no-fund || finish
step install pnpm install --frozen-lockfile || finish
step build pnpm run build-fast || finish
step electron pnpm run electron || finish
export BUILD_ARTIFACTSTAGINGDIRECTORY="$raw"
step tests ./scripts/test.sh --runList "$raw/present" --reporter spec --tfs quick --use-mock-keychain --password-store=basic
if [[ $variant == patched ]]; then
  export NODE_OPTIONS=--max-old-space-size=6144
  step types pnpm run typecheck-client
fi
finish
