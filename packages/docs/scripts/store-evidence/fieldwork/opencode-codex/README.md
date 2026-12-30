# OpenCode vs Codex fieldwork and sources

Verified on December 29, 2026 against primary documentation, public repositories, live local CLI runs and independent benchmark results.

## Verified versions and official links

- **OpenCode**: CLI and OpenCode Desktop `v2.7.0` (`anomalyco/opencode` tag `v2.7.0`), MIT license. Official VS Code chat extensions: [OpenCode Beta (`sst-dev.opencode-v2`)](https://marketplace.visualstudio.com/items?itemName=sst-dev.opencode-v2) and [OpenCode v1 (`sst-dev.opencode`)](https://marketplace.visualstudio.com/items?itemName=sst-dev.opencode).
- **Codex**: Codex CLI `0.180.0` (`openai/codex` tag `rust-v0.180.0`, Apache-2.0 license), Codex inside the **ChatGPT desktop app** (macOS, Windows and Linux preview; OpenAI folded the standalone Codex app into the ChatGPT desktop app under **Codex** in the sidebar; closed source), and the official IDE extension [`openai.chatgpt`](https://marketplace.visualstudio.com/items?itemName=openai.chatgpt) for VS Code, Cursor and Windsurf.
- **Models and providers**: `https://models.dev/api.json` listed 330 providers and 10,882 models on December 29, 2026. OpenCode also auto-discovers local Ollama (`127.0.0.1:11434`), LM Studio (`1234`) and vLLM (`8000`). Codex centers on OpenAI models (GPT-6.3 Astra, GPT-6.2 Sol, GPT-6.1 Terra, GPT-6 Luna) and adds built-in Amazon Bedrock, Google Cloud Vertex AI, OpenAI-compatible gateways and local Ollama or LM Studio via `--oss`.

## Paired local-model CLI recordings

We recorded paired interactive terminal runs of OpenCode `v2.7.0` and Codex CLI `0.180.0` on the same Apple M4 machine using the exact same local model (`qwen3:4b-instruct-2507-q4_K_M` served by Ollama `v0.40.26` with a 16,384-token context window, no account sign-in) against clean copies of a small Python retry helper repository (`retry.py` and `test_retry.py`):

1. **Bug fix and unit tests** (`opencode-fix`, `codex-fix`): Same prompt asking each agent to cap `next_delay_seconds()` at `max_seconds`, add `test_caps_at_max_seconds` asserting `next_delay_seconds(10, max_seconds=5.0) == 5.0` in `test_retry.py`, and run `python3 -m unittest`. A shared one-line `AGENTS.md` file in the sample repository instructed the local 4B model to update files via its built-in edit tool or `cat << 'EOF' > filename.py` instead of `apply_patch` heredocs, which `qwen3:4b-instruct` otherwise misformatted under Codex CLI. Both runs edited both files and passed all 4 unit tests.
2. **Read-only planning workflow** (`opencode-plan`, `codex-plan`): Same prompt asking each agent to plan case-insensitive `Retry-After` header matching in `retry.py` without editing files. Codex CLI switched into `/plan` mode and presented its confirmation menu (`Implement this plan?`); OpenCode switched into `Plan` mode via `Shift+Tab` and answered the same read-only planning prompt (lowercasing the `Retry-After` header name) without editing files. Both agents toggle Plan mode with `Shift+Tab` (Codex also accepts `/plan`).

## Harness overhead and independent benchmark

- **Local harness overhead (no AI model)**: Three-round M4 measurements from [fieldwork/coding-agents/runs.csv](../coding-agents/runs.csv) comparing Codex CLI `0.180.0` and OpenCode `2.6.7` on three scripted file and search jobs with scripted local replies.
- **Vals AI Harness Benchmark (155 coding tasks, medium reasoning effort)**: Published at [vals.ai/benchmarks/harness-benchmark](https://www.vals.ai/benchmarks/harness-benchmark).
  - **Matched model (`GPT-6.2 Sol`, medium)**: OpenCode `1.18.29` scored **60.62%** at **$3.18/test** and **25m 49s** average runtime (5,793 steps, 12,673 tool calls, 450 subagent launches); Codex `0.163.0` scored **59.28%** (within ±3.03% SE) at **$1.61/test** and **17m 51s** average runtime (11,005 steps, 11,028 tool calls, 0 subagent launches).
  - **Other models available in OpenCode (not covered by Codex OpenAI plans)**: Claude Opus 5.5 scored **60.75%** ($24.48/test, **56m 27s**) and Gemini 4 Neon scored **53.64%** ($4.73/test, **22m 06s**) in OpenCode `1.18.29`.

## Codex user feedback

We audited 31 distinct firsthand developer reports about Codex CLI, the ChatGPT desktop app Codex workflow and Codex Cloud posted on Hacker News between November 1 and December 29, 2026: **14 positive, 4 mixed, 13 negative** (one vote per author).

### Positive (14)

- [mmaunder (51004338)](https://news.ycombinator.com/item?id=51004338)
- [azuanrb (51004325)](https://news.ycombinator.com/item?id=51004325)
- [amarvashishth (51003393)](https://news.ycombinator.com/item?id=51003393)
- [qlte (50997232)](https://news.ycombinator.com/item?id=50997232)
- [drawnwren (50996490)](https://news.ycombinator.com/item?id=50996490)
- [datadrivenangel (50905925)](https://news.ycombinator.com/item?id=50905925)
- [romanhn (50885138)](https://news.ycombinator.com/item?id=50885138)
- [nickandbro (50892762)](https://news.ycombinator.com/item?id=50892762)
- [alexwaygood (50720829)](https://news.ycombinator.com/item?id=50720829)
- [Lwerewolf (50656694)](https://news.ycombinator.com/item?id=50656694)
- [data_ders (50414898)](https://news.ycombinator.com/item?id=50414898)
- [mjrbrennan (50387527)](https://news.ycombinator.com/item?id=50387527)
- [PierceJoy (50373737)](https://news.ycombinator.com/item?id=50373737)
- [matheusmoreira (50385543)](https://news.ycombinator.com/item?id=50385543)

### Mixed (4)

- [skissane (50871485)](https://news.ycombinator.com/item?id=50871485)
- [satvikpendem (50790779)](https://news.ycombinator.com/item?id=50790779)
- [joshka (50509013)](https://news.ycombinator.com/item?id=50509013)
- [rcgeorge23 (50376216)](https://news.ycombinator.com/item?id=50376216)

### Negative (13)

- [UpToTheSky (51100865)](https://news.ycombinator.com/item?id=51100865)
- [arend321 (51102215)](https://news.ycombinator.com/item?id=51102215)
- [calebj0seph (51038439)](https://news.ycombinator.com/item?id=51038439)
- [andai (51024240)](https://news.ycombinator.com/item?id=51024240)
- [clumsysmurf (50874244)](https://news.ycombinator.com/item?id=50874244)
- [EMM_386 (50673176)](https://news.ycombinator.com/item?id=50673176)
- [allexsendev (50653640)](https://news.ycombinator.com/item?id=50653640)
- [nxobject (50451241)](https://news.ycombinator.com/item?id=50451241)
- [sadilek (50411454)](https://news.ycombinator.com/item?id=50411454)
- [aftbit (50408976)](https://news.ycombinator.com/item?id=50408976)
- [spwa4 (50353296)](https://news.ycombinator.com/item?id=50353296)
- [written-beyond (50349966)](https://news.ycombinator.com/item?id=50349966)
- [minraws (50327486)](https://news.ycombinator.com/item?id=50327486)

## Desktop UI captures (December 29, 2026)

- **OpenCode Desktop v2.7.0** (Apple M4, macOS 26.6.2, clean isolated profile, local Ollama `qwen3:4b-instruct-2507-q4_K_M`, zero sign-in):
  - `opencode-desktop-fix.mp4` (`1280x800`, H.264 `yuv420p`, 30 fps, ~13.0s): same `retry.py` cap + `test_caps_at_max_seconds` + `python3 -m unittest` prompt; 4/4 tests passing.
  - `opencode-desktop-review.mp4` (`1280x800`, H.264 `yuv420p`, 30 fps, ~8.2s): opens the `Files Changed 2` / `Git changes +4 -1` inline diff review pane beside the chat.
  - `opencode-desktop-models.mp4` (`960x600`, H.264 `yuv420p`, 30 fps, 13.5s): continuous single take with visible cursor starting in the `retry-helper` chat, opening the real multi-provider picker (`Recent`, local `Ollama` `qwen3:4b-instruct-2507-q4_K_M`, `OpenCode Free` options), switching to `DeepSeek V4.1 Flash 1214 Free`, and clicking the review toggle to open `Git changes +5 -2`.
- **Codex in ChatGPT desktop app (`26.1218.102019`)** (Apple M4, clean synthetic `retry-helper` folder, private sidebar collapsed before capture, hosted `GPT-6.3 Astra Light`):
  - `codex-desktop-fix.mp4` (`1280x800`, H.264 `yuv420p`, 30 fps, ~13.1s): same `retry.py` cap + `test_caps_at_max_seconds` + `python3 -m unittest` prompt; 4/4 tests passing.
  - `codex-desktop-review.mp4` (`1280x800`, H.264 `yuv420p`, 30 fps, ~9.8s): opens the `Changes` (`Unstaged +6 -2`) diff pane beside the chat showing `retry.py`, `test_retry.py`, `Revert all`, `Stage all`, and expanded `Worked for 18s` trace.
  - `codex-desktop-models.mp4` (`960x600`, H.264 `yuv420p`, 30 fps, 12.9s): continuous single take captured via native macOS Screenshot (`Record Selected Portion`, normal macOS system pointer only, zero overlays) starting in the synthetic `retry-helper` chat (`GPT-6.3 Astra Light`), opening the reasoning and OpenAI `Select model` menu (`GPT-6.3 Astra` through `GPT-5.6 Luna`), switching to `GPT-6.2 Sol Light`, returning to chat, and opening the `Changes` (`Unstaged +5 -2`) diff pane.
- Because the two desktop captures ran different models (local 4B vs hosted cloud), turn duration is explicitly disclosed as not directly comparable across those clips; paired local-model CLI clips (`opencode-fix`, `codex-fix`, `opencode-plan`, `codex-plan`) and the Vals AI Harness Benchmark provide matched-model comparisons.
