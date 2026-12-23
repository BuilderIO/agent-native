# Combined Signed-Out Local Model and Stand-In Chat Check for Agent Workbench

Self-contained workflow and scripts that build My Code (`com.agentnative.mycode`) for both `stock` (unpatched) and `patched` (Agent Workbench) variants on macOS, run the offline stand-in routing parity suite on both variants, run the signed-out local Ollama model chat test on both variants, and compare `stock` vs `patched` routing results.

## Files

- `.github/tmp-chat-local-model/config.json` - Single source of truth for pinned mod commit, patch path, patch SHA-256, VS Code base commit, ripgrep archive, Ollama archive, and model digests.
- `.github/tmp-chat-local-model/build-mycode.ts` - Builds either `stock` or `patched` (`--variant` strictly required; only `"stock"` or `"patched"` accepted). Verifies patch SHA-256 in both variants, applies the patch only for `patched`, verifies the entire source tree (excluding `product.json` and gitignored build output) matches the requested variant both before and after `build-fast`, prefetches `@vscode/ripgrep` 1.17.1 from the public release URL without a token, passes `GITHUB_TOKEN` solely to `pnpm run electron`, and emits only fixed-enum failure facts (no child output, URLs, or paths).
- `.github/tmp-chat-local-model/run-test.ts` - Signed-out local Ollama (`qwen2.5:1.5b`) chat test on either build (`--variant` required). Turns on the local model provider through **Chat: Manage Language Models**, then picks the model and sends one message. Saves `chat-answer.png` only after all checks pass, plus allowlisted `versions-and-hashes.json` and `diagnostics.json`.
- `.github/tmp-chat-standin/run-test.mjs` and `standin.cjs` - Offline stdio stand-in chat routing parity suite (editor and Agents windows, look off vs on, stock vs patched).
- `.github/workflows/tmp-chat-local-model.yml` - Matrix workflow (`stock`, `patched`) on `macos-15` plus `compare-routing` on `ubuntu-latest`.

## Updating to the Final Patch (Exact Steps)

When the final patch is ready, only the patch file and `config.json` need to change:

1. Replace the patch file at the path named by `mod.patchPath` in `.github/tmp-chat-local-model/config.json` (currently `mods/vscode/vscode-agent-workbench/changes.patch`, which is already included in `sparse-checkout`).
2. Compute its SHA-256 (`shasum -a 256 <patch-file>`).
3. Update `mod.commit` and `mod.patchSha256` (and `mod.patchPath` only if moved inside a sparse-checked-out folder) in `.github/tmp-chat-local-model/config.json`.
4. Rebuild the temporary commit with `git commit-tree` on the approved parent commit. Neither `build-mycode.ts`, `run-test.ts`, `run-test.mjs`, nor `tmp-chat-local-model.yml` needs edits because all read `mod.patchPath` and `mod.patchSha256` from `config.json`.

## What the Local-Model Test Does Not Prove

- The Ollama provider entry is written directly into the profile's `chatLanguageModels.json`, so the manual **Add Models** UI clicks are untested.
- A new signed-out profile lists no local models until **Chat: Manage Language Models** is opened once. That is VS Code's own first-run rule, in both builds, and the test does it first.
- No ChatGPT login (or any other account/API key login) is tested.
- The Agents window chat is not covered by the Ollama test (it is covered offline by the stand-in routing suite).

## Short Profile Paths

Both tests keep their scratch folder in `/private/tmp`. macOS rejects socket paths over 103 bytes, and VS Code creates one inside the profile folder. With the runner's default temporary folder the path is 109 bytes, so the app exits before it opens a window.

## Protections That Stay On

- The stand-in suite runs offline. `.github/tmp-chat-standin/offline.mjs` puts one firewall rule in an anchor of its own on the disposable runner. It blocks every outside TCP and UDP connection for the test and all the processes it starts. The runner's own rules are never reloaded. The block is checked before and after the suite.
- The rule and its enable reference are removed afterwards, also after a failure. The local-model test starts only when that cleanup is confirmed.
- Name lookups go through macOS itself, so they are not covered by that rule. The connections that would follow are blocked.
- Electron's own sandbox stays on in both tests, and both check it in the running app.
- Workspace Trust stays on in both tests. Only the made-up test folder is trusted, through the throwaway profile. No prompt is accepted.
