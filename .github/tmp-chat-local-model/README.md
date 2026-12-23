# Signed-Out Local Model Chat Check for Agent Workbench

Self-contained scripts that verify a real local AI model answers one short message inside My Code (`com.agentnative.mycode`) with the Agent Workbench skin active, signed out, with no account, API key, or login.

## Files

- `config.json` - Pinned versions, URLs, SHA-256 hashes, licences, and test prompt.
- `build-mycode.ts` - Clones `microsoft/vscode` at `5333c1dd678257d8b3d71cbd683e0923ad2d3d0d` into a new `--out-dir` (fails if it already exists, never deletes it), verifies and applies `mods/vscode/vscode-agent-workbench/changes.patch` (commit `275527745a44eb4fc628fd8553db47621dc9cd49`), stamps My Code identity, pre-populates the `@vscode/ripgrep` 1.17.1 cache from the public `microsoft/ripgrep-prebuilt` release URL with pinned SHA-256 verification (no API call, no token, refuses existing cache dir, cleans up only the cache dir it creates), and runs `pnpm install --frozen-lockfile`, `pnpm run electron`, `pnpm run build-fast`. Passes `GITHUB_TOKEN` only to `pnpm run electron`. Emits only fixed-enum structured failure facts (no child output, URLs, or paths) to console and `diagnostics.json`.
- `run-test.ts` - Requires explicit `--vscode-dir` and `--evidence-dir`, creates its own scratch directory with `mkdtempSync` and deletes only that scratch directory on exit (never deletes the build). Downloads and verifies official Ollama `v0.40.25` (`ollama-darwin.tgz`, SHA-256 + macOS Developer ID signature), starts Ollama bound strictly to `127.0.0.1:11434`, pulls and verifies `qwen2.5:1.5b` (Apache 2.0, ~0.99 GB, tool calling enabled), runs a direct warmup prompt, launches My Code in a private profile with `--use-mock-keychain` and `--password-store=basic`, switches chat to `Local`, selects the Ollama model, sends exactly one prompt (no retry), verifies visible non-empty answer text and a post-send HTTP 200 chat request in Ollama's log, saves `chat-answer.png` only after all checks pass, and writes allowlisted `versions-and-hashes.json` and `diagnostics.json` with no raw page or Ollama text.
- `.github/workflows/tmp-chat-local-model.yml` - Temporary GitHub Actions workflow (`macos-15`, actions pinned by commit SHA, `contents: read`, no repo secrets), triggered on push to the temporary check branch, uploading only `chat-answer.png`, `versions-and-hashes.json`, and `diagnostics.json`.

## What This Test Does Not Prove

- The Ollama provider entry is written directly into the profile's `chatLanguageModels.json`, so the manual **Add Models** UI clicks are untested.
- No ChatGPT login (or any other account/API key login) is tested.
- The Agents window chat is not covered; this checks Local chat in the normal editor window only.

## Manual Click Path (Editor Window)

1. Open a trusted folder in My Code and open chat (`Cmd+I`).
2. Click the model selector in the composer (reads `Models` while signed out) -> click the `+` button (`Add Models...`) in the picker header -> click **Add Models** -> **Ollama (Deprecated)** -> confirm `http://localhost:11434`.
3. In the chat panel header, click `...` -> **Toggle Session Controls**.
4. In the row below the composer, change the session target dropdown (the first menu in that row) to **Local** (must be done while the chat is empty).
5. Click the model selector and choose the Ollama model.
6. Send a short message.
