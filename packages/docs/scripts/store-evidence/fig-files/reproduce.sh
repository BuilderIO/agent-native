#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p files thumbnails guest logs renders matched diffs
export HOME="$PWD/guest"
if [[ ! -x figcraft-cli-0.21.0-macos-universal/figcraft-cli ]]; then
  curl -q -fsSL https://github.com/storytold/figcraft/releases/download/v0.21.0/figcraft-cli-0.21.0-macos-universal.zip -o cli.zip
  python3 -c "import hashlib,json;assert 'sha256:'+hashlib.sha256(open('cli.zip','rb').read()).hexdigest()==next(a['digest'] for a in json.load(open('release.json'))['assets'] if a['name'].endswith('macos-universal.zip'))"
  unzip -qo cli.zip
fi
if [[ ! -x node_modules/.bin/openpencil ]]; then npm ci --userconfig=/dev/null --no-audit --no-fund; fi
if [[ ! -x venv/bin/python ]]; then
  python3 -m venv venv
  venv/bin/python -m pip install pillow==13.0.0 numpy==2.5.5
fi
venv/bin/python verify.py
venv/bin/python run.py >run.log
venv/bin/python render.py >render.log
env -i HOME="$HOME" PATH="$PATH" node region.mjs >region.log 2>&1
venv/bin/python slice.py
venv/bin/python compare.py
venv/bin/python verify.py --results
