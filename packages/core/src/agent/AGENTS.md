# Chat run path

What happens between `POST /_agent-native/agent-chat` and the first model
call. Read before adding a read, write, or await to this path: every turn
pays for it, in order.

## Rules

- Load once, up front. A value the turn reads before the model call belongs
  in `resolveRunContext` (`run-context.ts`), loaded with the rest in one
  parallel step. Do not add another lazy read deep in the handler.
- `agent-chat-run.pglite.spec.ts` holds the endpoint to a statement budget
  before the model call and to the same SSE stream and saved thread as
  `createProductionAgentHandler`. Lower the budget when you remove
  statements; never raise it to make a change pass.
- Work that only tidies up after a run (retention sweeps, evals) runs in a
  recurring sweep, not on the request path.
- Durability costs belong to the runtime that needs them. A long-lived server
  does not need a fenced write per streamed event.

## Order of a simple turn

Simple turn: production handler, foreground, existing thread, text only,
no history in the body.

1. **Entry** (`server/agent-chat-plugin.ts`, `invokeAgentChatHandler`):
   session, then org scope from `org_members` and `active-org-id`.
2. **Seam** (`chat-run-handler.ts`): with `agent.runPipeline: "resolved"`,
   `resolveRunContext` loads the turn's settings in one statement and opens
   the turn-start reads below.
3. **Handler setup** (`production-agent.ts`, `handleAgentChatEvent`):
   - AI-setup readiness: `oauth_tokens`, `app_secrets`;
   - plugin `prepareRequest`: parent-completion injections, thread access;
   - action surface;
   - owner API key and engine resolution: settings, `app_secrets`,
     `oauth_tokens`;
   - model defaults;
   - context directives.
4. **Context `Promise.all`**: these run in parallel:
   - system prompt (`prepareRun`, then `loadResourcesForPrompt`, about 16
     `resources` reads);
   - time;
   - screen, URL and selection (`application_state`);
   - files context;
   - loop settings;
   - Jev credentials;
   - prior connection note.
5. **Prompt preload**: Jev tools and context, plus `memory/MEMORY.md`.
6. **Claim** (`run-store.ts`, `tryClaimRunSlot`): one transaction. It takes
   the thread-slot and continuation locks, binds the turn initiator, checks
   for pending approvals and queued receipts, and inserts `agent_runs`.
7. **Thread**: history recovery reads `thread_data`. The previous-turn note
   reads `agent_runs`. `persistSubmittedUserMessage` reads the thread and
   writes `thread_data`.
8. **Run start** (`run-manager.ts`, `startRun`):
   - the execution-lease transaction;
   - fenced writes for the model, the first events and `diag_stage`;
   - an abort poll.
9. **Loop** (`runAgentLoopInternal`):
   - the tool-call journal;
   - context directives again;
   - the X-Ray manifest write (not awaited);
   - observational memory (two tiers).

   Then `engine.stream`.

## Turn-start reads

In a resolved turn, these callers share one read through `run-context.ts`:
- the thread row (`readThreadAtTurnStart`): the plugin's access check and
  history recovery;
- editor access (`resolveEditableThreadAtTurnStart`): the history branch,
  busy-submission admission and the plugin;
- context directives: leave-out and the loop's first iteration. Later
  iterations read fresh, because a tool call can change them.

A snapshot is only good until the turn writes the thread.
`persistSubmittedUserMessage` and everything after it read with `getThread`.

## Known repeats

These are still on the path:
- the owner API key resolves twice (handler and `prepareRun`);
- `memory/MEMORY.md` is read twice;
- the persist path reads the thread twice (its own read and
  `updateThreadData`'s optimistic check).

The first two should come from `resolveRunContext`.

Also still on the request path: after every run, `cleanupOldRuns`
(`run-manager.ts`) and `runAutomatedEvals` (via the trace flush) run, and
in profiling their statements overlapped the next turn.

## Request types the handler branches on

Each type needs the parity spec to cover it before the resolved pipeline
serves it:
- durable background dispatch and worker;
- queued submissions (busy admission, receipt replay, promotion);
- continuations;
- attachments;
- private history;
- plan mode;
- custom-agent and `@agent` references;
- hosted harness;
- resumed tool approvals;
- setup resume;
- completed-turn replay.

The anonymous and dev handlers are separate option sets on the same
handler. Inbound A2A does not use this handler.
