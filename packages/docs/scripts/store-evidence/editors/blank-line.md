# Codex CLI and OpenCode, December 27, 2026

Codex CLI 0.180.0 and OpenCode 1.19.6 each made the exact edit in 10 of 10 npm packages. Both preserved all 74 paths and changed only the ten package.json files.

Each app started with a fresh copy of each package. We supplied the same scripted replies offline and asked each app to read the name and version, append one blank line and read the file back. Codex CLI ran on Linux with its sandbox off. We rechecked the OpenCode results from Ubuntu 24.04 against the same input files and line endings.

| Package           | Original bytes | Bytes after either edit |
| ----------------- | -------------: | ----------------------: |
| abbrev            |           1232 |                    1233 |
| agent-base        |           1059 |                    1061 |
| aproba            |            740 |                     741 |
| archy             |            978 |                     979 |
| balanced-match    |           1596 |                    1597 |
| bin-links         |           1478 |                    1479 |
| binary-extensions |            827 |                     828 |
| brace-expansion   |           1551 |                    1552 |
| cacache           |           1965 |                    1966 |
| chalk             |           1640 |                    1641 |

The original agent-base file ended without a newline, so the edit needed two line feeds. This replaces our earlier Codex CLI result that substituted chownr for agent-base. The earlier sandbox blocked a read during setup.

We checked the saved bytes twice, including an independent SHA-256 comparison. Names and versions stayed the same. This measures the saved edit only. We didn’t verify a round trip through another editor.
