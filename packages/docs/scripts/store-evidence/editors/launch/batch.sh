#!/bin/bash
set -eo pipefail
cd "$(dirname "$0")"
swiftc window.swift -o window
unset ELECTRON_RUN_AS_NODE NODE_OPTIONS
for i in "VS Zed CodeEdit" "Zed CodeEdit VS" "Zed CodeEdit VS" "CodeEdit VS Zed" "VS Zed CodeEdit" "Zed CodeEdit VS"; do
 for p in $i;do
  bash winrun.sh "$p" |tee -a desktop.log
  if tail -1 desktop.log |grep 'true';then exit 1;fi
  sleep .6
 done
done
