# Comparing code editors

[Separate M2 Pro trials with a YAML file and an offline formatter](save-offline.md)


Two separate tests ran on an Apple M4 Max on December 19, 2026. Each compares a specific operation on compatible editors. The absence of a result does not imply a slow or unsupported editor.

- [Launching with a text file](launch/README.md) compares how soon the system reports the filename in a window title for Microsoft VS Code, CodeEdit and Zed.
- [Opening and editing text in an already running editor](edit/README.md) compares Microsoft VS Code with VS Code (OSS) via a local code-server instance.

The two clocks start and stop at different events. Neither measures the time from a physical keypress to a visible character. The results describe these particular builds and machine. They should not be combined into an overall ranking.

[Launch to first file access](access/README.md) covers Lapce, CodeEdit, Zed and VS Code. A file read can happen before the editor is ready for input.

[Insert and save](save/README.md) covers five editors using two different input methods.

For single-character edits, separate the first insert after opening each file from the ten subsequent inserts. Discard trial zero for each size. Use the median of five first inserts and the median of 50 subsequent inserts. The timer ends when the editor API resolves, before checking screen paint.
