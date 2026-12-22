# Editing large text files on an Apple M4 Max

[Desktop data](desktop.json) · [Code-server data](oss.json) · [Shared test](test.cjs)

December 19, 2026. We ran Microsoft VS Code 1.148.0 followed by VS Code (OSS) in code-server 4.151.0 (editor 1.151.0), locally in headless Chromium 159. These are the official distributions, not the Agent-Native packaged builds. The second uses a local server and a browser. We measured that whole arrangement. We cannot attribute its differences to the open-source license or any single component.

Both ran the same extension on 1, 10 and 50 MiB plain text files made of 128-byte lines. Each file was freshly written to a new path, likely in the OS cache. We rotated the order across six rounds, discarded the first and calculated a median for each size across five opens and 55 single-character inserts. Every run checked the line count and each resulting edit.

- **Open** spans the call to openTextDocument through showTextDocument resolving.
- **Edit** measures editor.edit inserting one A at the start of the document. On each open, the test inserted eleven characters in succession. It then reverted without saving.

Neither metric times keyboard input, screen paint, syntax analysis or app startup. Large-file mode can disable editor features. No equivalent extension API was available for Zed, Lapce or CodeEdit.

## Repeat

On macOS with Node, Microsoft VS Code in Applications, and [code-server 4.151.0](https://github.com/coder/code-server/releases/tag/v4.151.0) extracted, copy this folder to a temporary directory. Install playwright-core@1.63.0 there and its Chromium browser. Then run:

```sh
bash run.sh
bash oss.sh /absolute/path/to/code-server-4.151.0-macos-arm64/bin/code-server
```

Use a trusted, single-user machine. The second test runs a temporary unauthenticated local server on loopback port 19583. Both use temporary profiles. Compare local-results.json and local-oss.json with the published data.
