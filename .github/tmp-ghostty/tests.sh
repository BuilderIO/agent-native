#!/bin/bash
set -euo pipefail
test "$GITHUB_ACTIONS" = true
source_dir=$(cat "$RUNNER_TEMP/ghostty-source")
cd "$source_dir"
suite="$RUNNER_TEMP/TagTests"
mkdir -p "$suite/Sources/Ghostty" "$suite/Tests/GhosttyTests"
cp macos/Sources/Ghostty/{Ghostty.Shell,TagAgent}.swift "$suite/Sources/Ghostty/"
echo 'enum Ghostty {}' > "$suite/Sources/Ghostty/Namespace.swift"
cp macos/Tests/TagAgentTests.swift "$suite/Tests/GhosttyTests/"
cat > "$suite/Package.swift" <<'SWIFT'
// swift-tools-version: 5.10
import PackageDescription
let package = Package(name: "TagTests", platforms: [.macOS(.v13)], targets: [
    .target(name: "Ghostty", swiftSettings: [.unsafeFlags(["-enable-bare-slash-regex"])]),
    .testTarget(name: "GhosttyTests", dependencies: ["Ghostty"])
])
SWIFT
swift test --package-path "$suite" -j 2
echo swift >> "$RUNNER_TEMP/passed"
export HOME="$(git rev-parse --path-format=absolute --git-common-dir)/agent-native/ghostty/home"
zig build test -Demit-macos-app=false -Dtest-filter=cursorIsAtEmptyPrompt \
  -Dtest-filter=promptInputBounds -Dtest-filter='empty prompt shortcut' --summary all
echo zig >> "$RUNNER_TEMP/passed"
echo "Swift and Zig tests passed" > "$RUNNER_TEMP/evidence/tests.txt"
