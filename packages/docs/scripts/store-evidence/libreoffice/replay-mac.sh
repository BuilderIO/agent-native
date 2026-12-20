#!/bin/bash
set -euo pipefail
if [[ $# != 2 && $# != 3 ]]; then
    echo "Usage: $0 source-archive-folder new.csv [official.dmg]" >&2
    exit 2
fi
[[ $(uname -sm) == "Darwin arm64" && -d "$1" && ! -e "$2" ]] || {
    echo 'Use Apple silicon, a source folder and a new CSV path.' >&2
    exit 2
}
here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d /private/tmp/lo-roundtrip.XXXXXXXX)
mounted=no
cleanup() {
    if [[ $mounted == yes ]]; then
        hdiutil detach "$work/mount" || { echo "Could not eject $work/mount" >&2; return 1; }
    fi
    rm -rf -- "$work"
}
trap cleanup EXIT
trap 'exit 1' INT HUP TERM
mkdir "$work/mount" "$work/tmp"
image=${3:-$work/LibreOffice.dmg}
if [[ $# == 2 ]]; then
    curl -qfsSL --proto '=https' --max-filesize 360000000 --retry 2 \
        -o "$image" 'https://download.documentfoundation.org/libreoffice/stable/26.8.3/mac/aarch64/LibreOffice_26.8.3_MacOS_aarch64.dmg'
fi
digest=$(shasum -a 256 < "$image")
[[ ${digest%% *} == 66524a2350123ab7dfd48c76be86f3e8e371fb2e2acb606cd0e734e9aa455454 ]] || {
    echo 'Image does not match the pinned release.' >&2
    exit 1
}
hdiutil attach -readonly -nobrowse -noautoopen -mountpoint "$work/mount" "$image"
mounted=yes
app="$work/mount/LibreOffice.app"
codesign --verify --strict --deep --verbose=1 "$app"
codesign -dv --verbose=4 "$app" 2>&1 | grep -Fx 'Authority=Developer ID Application: The Document Foundation (7P5S3ZLCN7)'
spctl --assess --type execute -vv "$app"
exe="$app/Contents/MacOS/soffice"
file "$exe" | grep arm64
TMPDIR="$work/tmp" /usr/bin/python3 -IB "$here/replay.py" "$exe" "$1" "$2"
