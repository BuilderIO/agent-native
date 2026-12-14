# Spec: unhobbling the Agent Native harness

Source: [Unhobbling agent harnesses](https://claude.dev/blog/unhobbling-agent-harnesses/).
Its point: structure that patched older models now holds newer ones back. Give
the model the goal, the reason and the finish line, real limits it can plan
around, and general tools; drop rituals, scripts and boosters.

Scope: the runtime agent inside Agent Native apps (`packages/core/src/agent`,
`server/prompts`, `server/agent-chat`, template `AGENTS.md`), plus repo dev
skills that repeat the same patterns. ai-services harnesses are out of scope.
Paths are under `packages/core/src/` unless they start with `templates/` or
`.agents/`.

## Summary

We already avoid three of the nine anti-patterns: no think tools or forced
reasoning tags, no per-step LLM reviewer, no forced delegation in the runtime
prompt. The biggest gaps: the model can't see its limits or the clock, the
default output cap is small now that thinking is always on, effort is left to
the provider default, and unattended runs can't say "something is broken here".
The prompt also carries dev-repo rules a production agent can't act on.

| #   | Change                                              | Anti-pattern | Priority |
| --- | --------------------------------------------------- | ------------ | -------- |
| 1   | Show the model its time, step and token limits      | 7, 8         | P0       |
| 2   | Raise the default output cap from 8,192             | 7            | P0       |
| 3   | Add a `report-problem` tool for unattended runs     | extra        | P0       |
| 4   | Set effort on purpose per surface                   | effort       | P1       |
| 5   | Cut stale and dev-only text from the runtime prompt | 4            | P1       |
| 6   | Collapse overlapping narrow tools                   | 5            | P1       |
| 7   | Drop boosters from tool descriptions                | 9            | P2       |
| 8   | One completion check, not repeated read-back rules  | 1, 2         | P2       |
| 9   | Loosen the dev `delegating-work` skill              | 6            | P2       |
| —   | Reasoning scaffolds: nothing to remove              | 3            | —        |

## How we measure

Each change ships behind a setting or flag and is judged with `agent-native eval`
(`cli/eval.ts`), which runs `*.eval.ts` cases through the real production loop.
Build the eval set first:

- Promote 30-50 real runs per surface with `promote-trace-eval`
  (`observability/actions/promote-trace-eval.ts`): short chat asks, long chat
  work, background agent-team runs, automations. Include runs that hit
  `run_timeout`, `loop_limit` or `max_tokens_continuation_limit`.
- Plant 5-10 broken-environment cases for #3 (revoked credential, missing
  resource, a tool that returns empty with no error).
- Compare before and after on pass rate, cost per task, turns, wall time, and
  counts of truncations, auto-continues and limit stops.

Run each arm at least three times. The article's numbers come from a toy
benchmark; trust only our own before/after.

## 1. Show the model its limits and the clock (P0)

**Finding.** The loop has many hard limits and the model sees none up front:
400 iterations and a 20M input-token turn budget (`agent/loop-settings.ts:12-14,28`),
a 40 s foreground chunk (`agent/run-manager.ts:224`), a 13-15 min background
ceiling and a 90 min turn (`app-config/run-lifecycle-invariants.ts:3-26`). The
only time signal is the date and a `<current-time>` stamp
(`agent/runtime-context.ts:96-114`). After a cut-off the model is told "do not
mention internal reconnects, time limits, or step limits, and continue as if
this is the same uninterrupted run" (`agent/continuation-prompt.ts:1-2`), plus a
vague "internal step budget" note (`agent/production-agent.ts:5033-5066`). The
article found a model that sees elapsed time against a deadline paces itself
and parallelizes more; hidden limits make it misjudge.

**Change.** Add a small `<run-budget>` block to the runtime context each turn:
elapsed time, the wall-clock limit for this run kind, steps used of max, context
used of the window. Rewrite the continuation prompt to say plainly what happened
("stopped at the 13 min background limit after 41 steps; N min left in this
turn"); keep "don't tell the user about reconnects" as a separate rule. Every
hard limit stays as a backstop.

- **Effect.** Fewer `run_timeout` truncations and auto-continues; less repeated
  work after a continue.
- **Risk.** Some models rush or wrap up early when they see a limit (the article's
  countdown case). Show limits generous for the task and watch for early stops.
  Put the block at the end of the context so the cached prompt doesn't change.
- **Measure.** Long-chat and background sets: truncations, auto-continues, wall
  time, pass rate, and graded "early wrap-up" answers.

## 2. Raise the default output cap (P0)

**Finding.** Engines default to 8,192 output tokens
(`agent/engine/output-tokens.ts:6-9`), with a 64K cap for main chat (`:11`).
Thinking needs at least 8,000 tokens of headroom (`:41`) and is always on for
current Claude models, so one long answer or large tool call hits the cap. Each
hit costs a continuation, and three in a row end the turn
(`production-agent.ts:2617`). Truncated tool arguments are already a known case
(`production-agent.ts:7368`).

**Change.** Default Anthropic main-chat and background runs to 64K (or the
model's max if lower). Keep 8,192 for small internal calls like observational
memory. Keep the 3-in-a-row stop.

- **Effect.** Far fewer `max_tokens` continuations and truncated tool calls on
  design, slides and long write-ups. The cap is a ceiling, so short asks cost the
  same.
- **Risk.** Higher worst-case cost and longer single calls inside the 40 s
  foreground chunk; check a 64K call continues cleanly past the soft timeout.
- **Measure.** `max_tokens` stops, truncated-argument retries, cost per task, p95
  call latency.

## 3. A tool to report task and environment problems (P0)

**Finding.** Unattended runs (automations, recurring jobs, background teams)
have no way to say "this can't work". The nearest tool, `automation-no-op`
(`jobs/actions/automation-no-op.ts`), records the run as `skipped`, so a broken
credential and "nothing to do today" look the same. Failures are typed only when
the system catches them (`jobs/automation-outcome.ts`). The article names this
tool directly: report "a missing file, a credential that doesn't work, or a
tool that fails without an error".

**Change.** Add one `report-problem` action in unattended runs:
`{ kind: "credential" | "missing_resource" | "tool_failure" | "unclear_task" |
"other", summary, details? }`. It writes a typed outcome on the run (not
`skipped`), shows in the run UI and the owner's notifications, and doesn't end
the run. Description: use it when something outside your control stops you
doing the task well.

- **Effect.** Broken automations become visible instead of quietly "skipped".
  This is our top repeat bug class: a failure coerced into a clean state.
- **Risk.** Over-reporting on flaky tools. Rate-limit per run and group repeats.
- **Measure.** Planted broken cases: share that report the real cause (target:
  most). Healthy set: false reports (target: near zero).

## 4. Set effort on purpose (P1)

**Finding.** Effort defaults to `auto`, which sends nothing and takes the
provider default (`shared/reasoning-effort.ts:1-17`). Skills can set it
(`agent/skill-run-settings.ts:33`) and users can pick it
(`production-agent.ts:17101-17105`), but no surface has a chosen default. The
article: if work looks shallow, raise effort before adding instructions.

**Change.** Pick a default per surface and write down why: e.g. `medium` for
chat, `high` for background and automations, `low` stays for observational
memory (`observational-memory/internal-run.ts:51`). When a quality complaint
would become a new prompt rule, try a skill-level `effort` first.

- **Effect.** Predictable cost and depth per surface; a lever that replaces "be
  thorough" text.
- **Risk.** `high` raises background cost; measure before defaulting.
- **Measure.** Same set at `auto`, `medium`, `high`: pass rate vs cost per
  surface. Pick the cheapest level within one point of the best.

## 5. Cut stale and dev-only text from the runtime prompt (P1)

**Finding.** The production prompt is ~20-22K characters before actions,
built in `server/agent-chat/framework-prompts.ts` from
`server/prompts/framework-core.ts` and `shared-rules.ts`. Parts are for another
audience or an old incident:

- Rule 7 says "Always use `defineAction` with a Zod `schema:`"
  (`framework-core.ts:51-54`), but the production agent "cannot edit source
  code" (`framework-prompts.ts:109,161`).
- Dev-mode text repeats repo conventions (four areas, shadcn/ui, Tabler icons,
  `framework-prompts.ts:149-152,185-188`) that `AGENTS.md` and skills already carry.
- A scripted "three beats" turn for connect-builder (`framework-prompts.ts:123`).
- Three ~1K variants of the `db-*` vs warehouse rule (`shared-rules.ts:55,67,78`)
  that repeat the `db-query` description (`server/agent-chat/script-entries.ts:124`).
- A GPT overlay, "Keep going until the task is fully resolved"
  (`server/prompts/model-overlays.ts:19-22`), repeating Autonomy.
- Per-tool recovery scripts (`agent/action-continuation-guidance.ts:8-12`).
- Style rules with no reason: "No emojis as icons. No em dashes…"
  (`framework-core.ts:114`).

**Change.** Keep a section only if it states a goal, a why, a boundary or a
finish line. Delete rule 7's coding lines and the dev conventions list from the
production prompt; replace the three-beats script with the goal and the one
required approval; keep one `db-*` sentence; drop the GPT line; replace recovery
scripts with the fact that matters ("the design was saved; read it before
regenerating"); give kept style rules a reason. Target: 30% shorter.

- **Effect.** Lower input cost every turn; fewer scripts followed where they
  don't fit.
- **Risk.** A removed line was quietly fixing a real failure. Cut in small
  batches, each with an eval run; the prompt snapshot test keeps each diff
  reviewable.
- **Measure.** Full set per batch: pass rate holds; input tokens per turn and
  cost per task drop.

## 6. Collapse overlapping narrow tools (P1)

**Finding.** General tools exist: `db-query`/`db-exec`/`db-patch`
(`script-entries.ts`), `run-code` (`server/agent-chat/run-code-tools.ts:40`),
`provider-api-request` (`provider-api/actions/provider-api.ts:396`). Beside
them sit narrow tools doing the same job: five dev `db-admin-*` tools
(`db-admin/agent-tools.ts:27-153`); `github-repo-*` file tools; ten single-verb
`context-*` tools and 24 `review` tools (`framework-tools.ts:272-281,342-365`);
`tool-orchestration` and `get-code-execution` beside `run-code`
(`run-code-tools.ts:41-44`). `chat-history`, `agent-teams` and `resources`
already show the better shape: one tool with an action enum.

**Change.** Fold `db-admin-*` into `db-*`; fold `context-*` and `review` into
one tool each with an action field. Keep `github-repo-*` only if evals show they
beat `provider-api-request`. Keep any narrow tool that enforces access,
approvals or safety.

- **Effect.** Smaller tool lists, fewer wrong-tool picks, less `tool-search`.
- **Risk.** Access checks in a narrow tool get lost in a merge. Each fold keeps
  the same scope checks, listed in its PR.
- **Measure.** Wrong-tool picks and `tool-search` calls per task; pass rate on
  tasks that used the removed tools.

## 7. Drop boosters from tool descriptions (P2)

**Finding.** The core prompt is nearly booster-free; tool descriptions aren't:
`db-query` "IMPORTANT: This tool CANNOT access external data sources…"
(`script-entries.ts:124`); `db-admin` "PREFER THIS… ALWAYS use it"
(`db-admin/agent-tools.ts:105`); `call-agent` "ONLY… NEVER… IMPORTANT"
(`scripts/call-agent.ts:886-890`); email "IMPORTANT — DRAFT-FIRST SAFETY RULE"
(`server/email-actions.ts:41`).

**Change.** Rewrite each as a plain sentence with the reason. Keep the email
draft-first rule (it guards an outward action) but state it plainly. Add a
guard that flags new all-caps emphasis in action descriptions.

- **Effect.** Small cost drop (the article saw ~11% from one booster); less
  over-caution on nearby tools.
- **Risk.** Low. Watch for email sends without a draft.
- **Measure.** Cost per task; wrong-source answers on warehouse questions;
  sends without a draft (must stay zero).

## 8. One completion check, not repeated read-back rules (P2)

**Finding.** No per-step LLM reviewer; per-step checks are deterministic loop
breakers (`production-agent.ts:5845-5855`), which is fine. A final-answer hook,
`finalResponseGuard` (`production-agent.ts:4885`), exists and some templates use
it (`templates/brain/server/lib/brain-response-guard.ts:262`). The "confirm it
landed" rule is repeated in `shared-rules.ts:83`, `framework-prompts.ts:44`,
`framework-core.ts:101`, `templates/clips/AGENTS.md:21` and
`templates/chat/AGENTS.md:16`.

**Change.** Keep one finish-line statement in shared rules: "done means the
change shows in the tool result or the data, and you say what you did". Delete
the copies. A template that needs more puts it in its `finalResponseGuard` with
specific failure text and a retry limit: the article's one final check.

- **Effect.** Fewer redundant re-reads after writes; same false-"done" rate.
- **Risk.** The rule exists because "called" was mistaken for "worked". Keep the
  one rule; cut only copies.
- **Measure.** Reads right after writes (should drop); graded false-"done" claims
  on the write-heavy set (must not rise).

## 9. Loosen the dev `delegating-work` skill (P2)

**Finding.** The runtime prompt is already right: "Default to doing the work
yourself…" (`server/agent-chat/context-tools.ts:169`). The dev skill says the
opposite: "Do NOT do this on the main thread", spawn a coding subagent "even
for a small fix" (`.agents/skills/delegating-work/SKILL.md:25-32`), with a fixed
work-to-tier table. The article found forced delegation cost ~55% more because
the child repeats lookups.

**Change.** Rewrite it as when delegation pays (parallel independent work, a
large read whose conclusion is all you need) and when it doesn't (work needing
context you already hold). Drop the small-fix mandate.

- **Effect.** Lower cost on small dev tasks; fewer handoff losses.
- **Risk.** Main-thread context grows on long sessions; the "large read" case
  covers that.
- **Measure.** `node scripts/agent-friction-report.mjs --weeks 2` before and
  after; cost on a few replayed small dev tasks.

## Not changing

- **Reasoning scaffolds (3).** No think tool or forced plan tags. Rule 13's
  `manage-progress` (`shared-rules.ts:88-90`) is a task list for the user, and
  already says "never create single-step plans". Keep.
- **Hard limits** stay as backstops; #1 only shows them.
- **Approval gates** for outward actions stay.

## Rollout

1. Build the eval set and record a baseline. Nothing ships before this.
2. Ship #2 and #3: small, isolated, easy to read in the numbers.
3. Ship #1 behind a flag on background runs, then chat.
4. Run the effort sweep (#4) and set per-surface defaults.
5. Prompt cuts (#5) in small batches, one eval run each; then #7 and #8.
6. Tool folds (#6) one cluster at a time, keeping access checks.
7. #9 is a skill edit; do it any time.

Re-run the full set after each step and on each new model: the right amount of
structure moves with the model.
