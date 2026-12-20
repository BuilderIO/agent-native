#!/bin/bash
set -eo pipefail
cd "$(dirname "$0")"
swiftc window.swift -o window
unset ELECTRON_RUN_AS_NODE NODE_OPTIONS
for order in "Lapce VS Zed CodeEdit" "VS Zed CodeEdit Lapce" "Zed CodeEdit Lapce VS" "CodeEdit Lapce VS Zed" "Lapce VS Zed CodeEdit" "CodeEdit Zed VS Lapce";do
 for app in $order;do
  bash winrun.sh "$app" |tee -a access.log
  sleep .4
 done
done
