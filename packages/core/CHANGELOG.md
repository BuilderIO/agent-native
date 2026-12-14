# @agent-native/core

## 1.0.0

### Major Changes

- ea6123a: Remove the legacy settings view from agent chat surfaces.

### Minor Changes

- e977e59: Automatically expose eligible backend actions as WebMCP tools on authenticated app pages.

### Patch Changes

- 0a07d1a: Route chat "What went wrong?" feedback through the shared Agent-Native form so its configured Slack integration receives the chat and request context.
- 4af2889: Use the cube loader for app shells and agent activity, with long-running hints delayed to five minutes.
- a1b4ae8: Make recurring automation actions available to delegated Agent-Native turns.
- 8fe0f75: fix: keep authentication email links on their canonical HTTPS origin
- 6675922: Fail closed when collaborative client initialization cannot load a valid state, with typed retryable errors and no outbound updates before synchronization succeeds.
- 0fee765: Keep MCP OAuth callbacks from returning to chat until the saved server is connected.
- 1f8e13c: Route managed Google OAuth through the provider-aware root callback on standalone apps.
- Release all public npm packages with a patch version bump.
- c2b2ca7: Track usage of the MCP server an app exposes. Every `initialize`, `tools/list`, `tools/call`, `resources/list`, and `resources/read` now emits an analytics event through the framework's provider-agnostic `track()`, so the metrics land in whichever provider the app has configured (PostHog, Mixpanel, Amplitude, webhook, Agent-Native Analytics).

  Event and property names follow PostHog's MCP analytics vocabulary — `$mcp_tool_call`, `$mcp_tool_name`, `$mcp_duration_ms`, `$mcp_is_error`, `$mcp_client_name`, `$mcp_vendor_client`, … — so PostHog's MCP dashboards work with no mapping layer. Both transports report identically: the events are emitted from the shared server builder, with the handshake captured at the HTTP mount where the client's own name and version are on the wire.

  Tool results are never sent. Tool arguments are off by default; set `MCP_ANALYTICS_PARAMETERS=true` (`observability.mcpCaptureParameters`) to include them as redacted `$mcp_parameters`, or `MCP_ANALYTICS=false` (`observability.mcpEvents`) to turn the events off entirely.

- 5820376: Use a monochrome Agent-Native mark in app sidebars.
- c2b2ca7: Name agent traces by what started them. Background automation runs now emit `background_automation_run:<job name>` as their span name (plus a `run_label` property carrying `recurring-job:` / `manual-automation:` / `automation:`), and a chat turn that sets `usageLabel` emits `agent_run:<label>` instead of a bare `agent_run`.

  `sendToAgentChat` accepts a `usageLabel`, which rides the submit payload through the composer and the chat request body to that label.

- 8edbd88: Preserve custom OpenRouter model IDs selected in Agent settings.
- 3feb9ce: Make Builder.io free-credit activation consent a compact one-click popover with an existing-account fallback during onboarding.
- 8239ce1: Show the Connect AI setup card above shared chat composers when provider credentials fail.
- c2b2ca7: Make the agent output-token ceiling configurable and stop scheduled runs from silently getting a smaller one than chat.
  - `agent.maxOutputTokens` (env `AGENT_MAX_OUTPUT_TOKENS`), `agent.mainChatMaxOutputTokens` (default 64K) and `agent.emptyResponseRetryMaxOutputTokens` (default 128K) are declared app-config fields, so the global cap is no longer a bare `process.env` read and an app can set it from `defineAppConfig`. Every value is still clamped down to the model's documented ceiling.
  - The background automation runner now passes the same model-aware ceiling the interactive paths pass. It previously passed none, so every scheduled job and dispatched automation ran at the flat per-engine default — a lower completion budget than chat, on exactly the runs that emit the largest single tool call.
  - A `max_tokens` stop is now recognised as truncation when tool-call parts are present, not only when they are absent. A tool call cut off mid-arguments used to read as a schema error: the model was told to "retry with arguments that match the tool schema" and re-sent the same oversized payload against the same ceiling until the identical-error breaker ended the turn, with the tool never executed. The retry now raises the ceiling and the error names the real cause.

- ef5d097: Restore hosted first-run onboarding after email verification and sign-in redirects.
- 5b7a8ea: Replace flashing skeleton pulses with a smooth whole-surface loading shine.
- 48b09d5: Add shared shine and rotating loading labels to the app shell, and slightly enlarge active tool-call cube loaders.
- Updated dependencies [844fa10]
- Updated dependencies [4af2889]
- Updated dependencies
- Updated dependencies [dcc9f89]
- Updated dependencies [163dd55]
- Updated dependencies [5b7a8ea]
  - @agent-native/toolkit@0.18.0
  - @agent-native/recap-cli@0.5.21

## 0.242.0

### Minor Changes

- 8cc923b: `analyticsPanelRowsRequestSchema` and `analyticsPanelRowsSchema` (from `@agent-native/core/shared`) describe a read of every row a saved Analytics panel returns, in batches of up to `ANALYTICS_PANEL_ROWS_MAX_PAGE` rows, for an app that keeps the rows as records, such as a Content collection.
- 3c2fe26: Add `publishAppSelection` and `useAppSelection` to `@agent-native/core/client/host`. They post the app's current selection to the host window as `agentNative.selection` on change, and again when the host dispatches `agentNative.selectionRequest`. Design reports the selected layer or the screens selected in the overview.
- ec67f0a: Let an app decide who can sign up. Set `AUTH_SIGNUP=app` and register a policy with `registerSignupAdmission` from `@agent-native/core/org`: an account is created only when the policy admits it. Under `open` and `invited`, a registered policy can refuse people those settings admit. Nothing changes without a policy or the new setting.
- a7ae2ae: Meaning search embeds with Builder's text model, `builder-text-embedding` (OpenAI `text-embedding-3-small` at 1,024 dimensions), instead of its multimodal Voyage model, when an organization uses Builder's gateway. `createBuilderTextEmbeddingFamily()` makes that family, and `readEmbeddingFamilyAvailability`, `availableEmbeddingFamilies` and `resolveDefaultEmbeddingFamily` take `{ textOnly: true }` to pick it; without it they still return the multimodal family, so callers that embed images are unchanged. The text model's similarity floor is 0.22, measured on the question-search eval's invented pages, and it indexes up to 20 calls a minute per key, on a budget of its own, where the multimodal model allows 2. Its vectors don't match the multimodal model's, so an app's pages need embedding again: add another `semanticSearchMigration()`, as Content does here. The gateway must serve `builder-text-embedding` (BuilderIO/ai-services#7315) before this ships.
- a3653aa: Migration: call `applyText`, `applyJson`, `applyPatchOps`, `searchAndReplace` and `applyUpdate` after your database transaction commits. Inside one they now throw `CollabWriteInTransactionError` for ordinary documents (live copies keep refusing with `LiveCopyError`).

  These writes are no longer silently skipped, or built on out-of-date content, when another server instance changed the document: each one locks the document's row, loads it, applies its change and saves before committing, so concurrent writers to the same document take turns. A write that waits more than five seconds for the lock throws `CollabWriteBusyError` without saving, and the collab HTTP routes answer it with a retryable 503.

- 1ffe092: An organization's dbt Cloud workspace connection now provides dbt's remote MCP server automatically, with the Discovery and LSP toolsets on and the Semantic Layer, Admin API and SQL toolsets off. Workspace-connection MCP providers are now descriptors: HubSpot and dbt are built in, each in its own file, and an app can add its own with `registerWorkspaceConnectionMcpProvider`. A provider can report a missing credential as a visible error, and a bearer token is only sent while the connection still points at the endpoint the server was built for. `dbtCloudHosts` derives an account's MCP and Discovery API URLs from its Semantic Layer URL, and `resolveProviderApiBearerToken` resolves a provider's bearer credential for a workspace connection. `readAppSecretVersion` is now exported from `@agent-native/core/secrets`, so data read with a secret can be keyed to the version that read it.

### Patch Changes

- 329a214: Turn gates now receive an AbortSignal, so a waiting gate can be cancelled without hanging the composer.
- bff0172: Use the centered minimal sign-in card across all hosted apps, standardize social provider labels to "Continue with Google" and "Continue with ChatGPT" with compact 8px spacing, move the subtle Terms/Privacy notice below the card, and enable automatic Builder signup on apps.agent-native.com.
- 245a84f: Honor unambiguous, callable tool names when chat falls back to keyword search for a task, within the existing result limit.
- 1a82c23: Fix collab editors on heavily edited documents silently missing changes after falling behind. When a document's state vector is too long to send in a URL, catching up now asks for the whole state, as opening a document already does.
- c4a6d3b: Prevent embedded app widgets from throwing when a previously bridged window becomes cross-origin during listener migration.
- d10145f: `deleteWorkspaceConnection` takes `exclusiveToApp`, deleting only while that app is the connection's sole allowed app with no other app's grant, and `deleteAppSecretIfVersion` is now exported from `@agent-native/core/secrets`.
- d10145f: A workspace-connection MCP bearer token is now sent only while the connection's request headers still match the ones the server was built with, not just its endpoint URL.
- d10145f: The dbt provider API no longer falls back to one account's Semantic Layer host; each request uses its connection's configured URL, and a connection without one fails with a clear error.
- 4737f0b: Update the Design exploration skill to plan new screens, resolve styles and verify scoped repairs with the available Design tools.
- caafdd2: Let an app move its comments' anchors in the review kit without changing when each was last edited, with `moveMirroredReviewAnchors(…, { keepUpdatedAt: true })`.
- Release all public npm packages with a patch version bump.
- 937663b: When a Slack (or other messaging) run stops because a tool needs a connection, such as a GitHub request with no working workspace connection, the reply now says what isn't connected and who can fix it, instead of "The model finished without a visible answer." The app's own chat shows a connect card for that stop, but messaging platforms only show text, so the reply was empty. In a channel, where the bot acts as the workspace's shared account, it names a workspace admin; in a direct message, it points the person to the thread in Dispatch.
- 0be3ef7: Settings → Skills has one Add skill box. It takes a GitHub link to a repo, folder or `SKILL.md` (read through the person's GitHub connection, or GitHub's public download), a ZIP, a Claude `.skill` file, a ChatGPT skill download, a folder, a `SKILL.md`, pasted text, or a description for the agent to write from. It previews each skill with its files and any lines worth a second look, then adds the picked skills for you, or for the whole organization when an admin chooses "Add for everyone". Each skill keeps every text file it came with. The box is served by a new `POST /_agent-native/resources/skills-import` route, and `useSkillImport()` calls it from the client.
- fb8275b: The built-in `open_app` MCP tool now names the app's own id. Its `app` parameter says to leave it out to open this app and gives this app's id, instead of the fixed example `'mail'`. An unknown app id now fails with an error that names this app's id and says to leave `app` out or, where it's offered, call `list_apps`, so a model connected to an app such as `mail-2` can recover instead of stopping.
- 97f51df: Creating an additional organization preserves the caller's current organization unless the caller explicitly activates the new one.
- 9e1bec2: Load action queries in a Desktop pane that is rendering while its window is hidden. Inactive panes stay paused, and background reads carry no user interaction signal.
- 34512ab: Adding a skill from a big GitHub repository no longer times out when the person has a GitHub connection. When a link covers more than 80 files, a public repository is read as one archive download instead of one request per file. When there's no usable archive (a private repository, one over the download cap, or an app without the ZIP reader), it still reads through the connection up to 120 files, and past that asks for a link to one skill's folder. When the connection can't open a repository, the Add skill box says so instead of asking to connect GitHub, and a timed-out import says it took too long, in every language, instead of showing an empty error.
- a7ad303: When a messaging request such as a Slack mention stalls, say in its thread that the agent is trying again, and after a second stall say that it stopped. Before, the request could end with no reply. A retry is also now told what the earlier attempt already did, so it doesn't repeat finished work.
- 6882dc7: Include `incompleteSteps` in the recurring-jobs sweep 500 response so failed app sweep handlers can be identified.
- f198525: A chat without a scope no longer shows or sends context that belongs to another app or page.
- 2ab02e8: Filter confirmed Vector tracking fetch failures from browser error reporting.
- d10145f: The `connection-deleted` workspace-connection lifecycle event now carries the deleted row's `provider`, so a listener can clean up provider credentials whichever path deleted the row.
- Updated dependencies [2bac956]
- Updated dependencies
  - @agent-native/actions@0.1.12
  - @agent-native/agentkit@0.242.0
  - @agent-native/recap-cli@0.5.123

## 0.241.1

### Patch Changes

- dd5a301: Record a failed action's typed error code as `failure_code` on `action_failed`. A code is kept as written when it is up to 64 characters of letters, digits, `_` and `-` in one case, or mixed-case letters without digits (`DOCUMENT_NOT_FOUND`, `stale_revision`, `DeviceNotRegistered`); anything else, including token-shaped strings, is recorded as `other`. Private actions and failures with no code of their own record none.
- 8b2f71f: Add `useLaunchDarklyFlagStatus`, which reports whether a LaunchDarkly flag is still loading or failed to load, so callers can hold off on flag-dependent actions instead of reading a default `false`.
- 644f813: Builder credit usage now returns 409 instead of 502 when Builder answers with a 4xx (other than 429), so the sidebar poll stops paging the 5xx alert.
- Release all public npm packages with a patch version bump.
- dc2167b: Re-read the session after creating, joining, accepting an invitation to, or deleting an organization, so later requests use the newly active organization instead of the previous one.
- Updated dependencies
  - @agent-native/actions@0.1.11
  - @agent-native/agentkit@0.241.1
  - @agent-native/recap-cli@0.5.122

## 0.241.0

### Minor Changes

- ee07bd2: Add `@agent-native/core/cache`, one caching API for the framework and apps. `defineCache({ name, ttlMs, maxEntries })` gives a bounded TTL cache with `get`, `set`, `getOrLoad`, `delete`, and `clear`. It never caches a failed load, and a load that overlaps an invalidation is not cached either. `requestScopedMap()` covers reads repeated within one request. A cache marked `shared: true` stores its entries through the driver set in `defineAppConfig({ cache: { driver } })`, so an app can plug in Redis, Valkey, or another store. Without one, every cache stays in its own process, as before. Core's own TTL and per-request caches now use this API.
- c1d3378: Add GitHub App sign-in (`@agent-native/core/provider-api/github-app`) and branch, commit and pull request writes through the Git data API (`@agent-native/core/provider-api/github-git`).
- 49cb6a1: Add Sign in with ChatGPT (OpenAI OIDC) support via `OPENAI_CLIENT_ID` / `OPENAI_CLIENT_SECRET`, including Better Auth `genericOAuth` OIDC integration, localized sign-in button with `data-oai-siwc-button` attributes, and organization sign-in method reporting.

### Patch Changes

- f495559: Agent discovery reads every connected agent manifest in one database query instead of one list per owner and prefix plus one read per manifest, so agent chat turns spend far fewer round trips on the `resources` table.
- 9318164: Link an existing Builder connection to AN Studio in the background instead of asking the user to connect Builder again.
- 7b3baa8: Turn gates now receive an AbortSignal, so a waiting gate can be cancelled without hanging the composer.
- 4465cdf: Keeps the Anthropic tools list fixed for the whole run: tool-search results load deferred tool schemas through `tool_reference` blocks instead of growing the tools array, so the prompt cache is no longer invalidated by a search.
- f9b2812: Agent chat starts workspace-app discovery once when a run begins and shares it between the system prompt and the context preload, so building the system prompt no longer waits up to 1.3 s on a second directory read after reference prefetch. Analytics references no longer carry an embedding similarity, so the high-similarity override for unranked references is removed.
- a6ee298: Requests the UI sends to an API server on another origin now carry the CSRF marker, so state-changing calls such as reconnecting an MCP server no longer fail the same-origin check.
- e17272c: Keep `agent-native build` from failing with an unexpected EPIPE error when its stdout reader closes while build output is being relayed.
- a6e63e2: Route the agent-chat endpoint through `createChatRunHandler`, the seam a faster run pipeline will replace the current handler behind, request type by request type. Behavior is unchanged.
- edcf7e9: Collaboration routes now answer a transient database failure during access checks with a retryable 503 (`database_unavailable`) instead of an unhandled 500.
- 9ba9819: Apps that copy their comments into the Comments & Review Kit can pass when each reaction was made, so people are listed in the order they reacted. Deleting a copied comment now deletes its reactions too, as deleting one in the kit does.
- 29c10bd: Expose the run, turn, and request headers the chat client reads on cross-origin responses, so a UI served from another origin than its server (for example Netlify in front of Cloud Run) keys live replies by the real run id and stops showing each answer twice.
- 9357270: Add Cursor's official circular light and dark avatars to the MCP integration logo set.
- 48cccb9: The generated action registry that dev servers and tests import now serves each action the way a deploy build does: an entry built from its metadata after a JSON round trip, whose module (already imported) is handed back on first use. Code that only works with eager modules now fails in tests instead of only on deployed apps. `preloadedActionModuleSource` returns the module behind an entry for tests that inspect raw definitions, and pending lazy actions are shared across duplicate copies of core.
- 34a7abf: Style the desktop email sign-in confirmation page. It now reuses the branded, localized email-link landing page instead of an unstyled raw HTML form.
- dd6b083: The first page load keeps at most 4 of the app's own server requests in flight at once, with the page's own reads first, so a fresh serverless deploy wakes a few instances instead of one per request. Background reads (status checks, the runs tray, the model list, credit status and similar) are sent with `priority: "low"`, which `callAction` and `useActionQuery` now accept. The MCP connect identity is shared only while its request is in flight.
- dd6b083: Send one request on first load for the model picker's engine list, the MCP connect identity and the Builder connection status, instead of one per mounted component.
- 9409071: Chat now shows Builder gateway limit messages as written instead of blaming the model provider for rate limiting.
- dd6b083: `AGENT_NATIVE_KEEP_WARM_CONCURRENCY` now works for single-app Netlify deploys too: keep-warm sends that many overlapping health requests each run, so that many server instances stay warm for a page load's burst of requests.
- 511c0ce: Return a conflict response when a queued submission wins a late message ID race.
- 90d8b97: Wait for LaunchDarkly to initialize before evaluating flags, so a cold server no longer reads every flag as off.
- dd6b083: Deploy builds no longer fall back to loading every action at startup without saying so. The build fails when actions can't be loaded at build time, or when the lazy registry was built but nothing in the server imports it; set `AGENT_NATIVE_LAZY_ACTIONS=off` to keep the eager registry on purpose. Actions that import a `?bounded-task` source now load at build time, so those apps get lazy loading too. MCP requests load the action modules only after authentication.
- 159ef6f: Report a `null` local template registry as an invalid registry instead of failing with a TypeError during template scaffolding.
- Release all public npm packages with a patch version bump.
- 9e3e5cd: Keep idle Neon pool connections for four minutes on long-running servers instead of pg-pool's 10-second default, so chats on Cloud Run or Node stop reopening database connections.
- aab0871: Recognize numbered Mailosaur QA accounts in the shared test-identity checks so their events stay out of production analytics and product metrics.
- f394559: Drop `assets/open-asset-picker` from the read-only app views baseline now that the action declares itself as a write.
- a6e63e2: Concurrent org directory reads for the same caller now share one request to Dispatch instead of each sending their own. Dispatch's org app directory also reads workspace apps in place instead of calling its own deployment over HTTP, which cost a second function invocation on every cache miss and sometimes timed out with a 503.
- a6e63e2: Workspace app discovery no longer waits on the org directory once it has an answer: after the 60-second cache lapses, a turn gets the last directory list (up to 5 minutes old) at once while a single background request refreshes it. A refused caller stops getting the old list. Slow run setup and late discovery now log where their time went.
- e5f4ea0: Show plain-language tool approval questions and hide expandable tool arguments while an action is awaiting approval.
- a6e63e2: Caches defined with `shared: true` now default to a Postgres driver on the app's own database (an UNLOGGED `_framework_cache` table; writes delete expired entries in the background, at most once every five minutes per process) when no `cache.driver` is configured.
- a6e63e2: Load a chat turn's prompt resources in three statements instead of about seventeen: one owner snapshot serves the index, instruction and memory reads, and `resourceGetMany` / `resourceGetManySettled` fetch resource bodies in one batched query.
- 5bce311: A messaging request whose first run died before saving anything (a Slack request that stalled, say) now sends the user's question again when the retry job picks it back up. Before, the retry counted as a later chunk and only told the model to continue, so the model had no question and could answer a different one.
- 3e8de9c: Expose the resolved model ID in the replayable agent chat stream and latest run status.
- 6ed3020: Stop ranking tools with Jev before each chat turn's first model call. The turn starts with its curated tools and loads others through `tool-search`, which already ranks with Jev, so a warm turn no longer waits about half a second before the model starts.
- 79a72aa: Status routes and credential lookups run far fewer database queries. Per-request memos for secrets, settings, org memberships, and org roles now survive nested `runWithRequestContext` calls within one request (they used to start empty each time, so `prefetchSecrets` did nothing), and a credential's user, org, workspace, and solo scopes are read in one statement instead of four. Measured warm against the analytics template: `/env-status` 59 → 8 queries, `/voice-providers/status` 39 → 9, `/onboarding/steps` 94 → 31.
- a6e63e2: Add `agent.runPipeline` (`AGENT_RUN_PIPELINE`). Set to `resolved`, a chat turn loads the settings it reads before the model call in one statement and shares one read of the thread, its editor access and its context directives between the steps that check them. Every turn also skips the thread-source update once the source is set, and the access re-read when persisting the user's message.
- a6e63e2: Cut the SQL statements a chat run spends on durability before the model call: a run claim locks continuation order once and binds its initiator in one statement, each persisted event batch is one statement under the fence, the setup diagnostic is written with the run's model, and a streamed event batch advances the run's `last_progress_at` in its own statement instead of a separate fenced write. A running run's periodic abort check reads its status in the same query as its abort state, and `getRunAbortState` now returns that `status`.
- e376052: Use a localized headline for shared Agent-Native sign-in and show release badges only on app-branded sign-in pages.
- a707390: Report stuck and deferred stale-run projections separately from sweep failures, and resolve orphaned tail prompts without expiring projections still waiting for a queued or running turn.
- 9cff999: Keep the optional LaunchDarkly server SDK visible to SSR bundlers so serverless app builds include it when configured.
- 1402ffa: Add an optional app scope for consumers running the shared template inventory tests.
- 4a109a8: Server-written agent messages now follow the language the UI resolved from the browser when the language preference is "system", instead of always using English.
- Updated dependencies [98cab7a]
- Updated dependencies [8a36f2b]
- Updated dependencies [5f4ad36]
- Updated dependencies [8a36f2b]
- Updated dependencies
  - @agent-native/actions@0.1.10
  - @agent-native/agentkit@0.241.0
  - @agent-native/recap-cli@0.5.121

## 0.240.2

### Patch Changes

- a364b69: The chat Builder card offers Connect while an AN Studio link is pending.
- 8381a40: A freshly created chat app passes typecheck again, the chat panel retries a failed model list before showing "Couldn't load models", and fresh installs no longer print a Vite warning about `style-to-js` on first start. The chat page now shows "Couldn't load models" with a retry instead of "Connect agent" when the model list can't be read, and a Builder.io connection made through the pop-up counts as connected. `/_agent-native/builder/status` reads each secret scope once instead of once per key, which cuts its database round trips from 36 to 16. The runtime config notice shows only in dev or to signed-in users, and the public `/ping` probe no longer reports weak secrets. With a custom `getSession`, the built-in login route returns 501 instead of a success that signs no one in. `create` run from npm now says to run `corepack enable` before `pnpm install`.
- Release all public npm packages with a patch version bump.
- b306e46: Use the monochrome Agent-Native mark in shared branding and application sidebars.
- f07263f: `useAgentRouteState` no longer crashes with react-router 8.4 or later. It reads `navigation` and `revalidation` from `UNSAFE_DataRouterNavigationContext` when react-router exports it, and falls back to the data router state context on older versions.
- a364b69: Stop naming a Builder user on AN Studio key calls so the Builder gateway accepts them.
- Updated dependencies
  - @agent-native/actions@0.1.9
  - @agent-native/agentkit@0.240.2
  - @agent-native/recap-cli@0.5.120

## 0.240.1

### Patch Changes

- 3c74129: Report a Builder sign-in that lacks content and project write access as its own Studio link error instead of a setup failure.
- 26dabb9: Link an existing Builder account into an Agent-Native Studio space on the next Builder connect instead of saving OAuth credentials.
- 3c67906: Keep a Builder connect waiting for a pending Studio link instead of finishing on an older Builder connection.
- b70c9f1: Let a member link Agent-Native Studio while personal Builder API keys are restricted.
- 4ff11c6: Send the member's agent-native user id when removing them from a Studio space, and refuse a Studio link for someone who has left the organization, so offboarding can't race a link.
- 828f040: Return Google account sign-in to the desktop app after consent in the system browser.
- 34a6dc7: Sync inline webview themes via `?colorScheme=dark|light` on frame 0 and same-window `agent-native-theme-update` messages without overwriting the user's saved theme preference.
- baf3edf: Bundle the LaunchDarkly server SDK into deployed server functions so flag reads, and the agent engine status that depends on them, stop failing in production.
- f6cf18c: Sign-up now logs why a verification email failed to send (provider, status and response body, with email addresses redacted) and logs the resolved email/password sign-up policy when auth starts, so a sign-up that rolls back over a bad email setup shows its cause in the server logs.
- Release all public npm packages with a patch version bump.
- 53e1566: MCP `tools/list` now marks each tool with `agent-native/declaresApproval`, so clients can tell a tool that declares its approval rule from one that only sets `destructiveHint`.
- 52cc010: Let a restarted Nitro dev worker reopen its PGlite database when the previous worker thread was terminated while holding the lock, instead of looping on "already owned by process".
- 60a1384: Slack replies that stream progress now show the finished answer once instead of twice, and the Cancel button is swapped out when the run ends.
- c7dc7fc: Keep the desktop sign-in form in place while the rest of the page loads.
- 93187b8: Pin minimatch for React Router file-based routes in newly generated standalone apps.
- ba0c098: Keep authorized list results on screen while compatible views load, and let apps delay loading indicators for quick requests.
- 266dc83: Pause automations after uncertain writes, including manual runs and terminal failures or recovery, and block manual and queued runs while preserving the warning until the owner explicitly resumes them. Blocked queued runs are recorded as skipped in run history, even if their instructions were cleared after enqueueing.
- 266dc83: Allow a later web request after a pre-dispatch rejection while keeping dispatched write failures guarded. Warn when the outcome is unknown in completed no-work background automations without exposing unknown provider results.
- Updated dependencies
  - @agent-native/actions@0.1.8
  - @agent-native/agentkit@0.240.1
  - @agent-native/recap-cli@0.5.119

## 0.240.0

### Minor Changes

- 32df8de: `createCollabPlugin` takes `seedUnwritten`, which builds the first state of a document nothing has written yet when an editor reads it, so the editor opens on that state instead of building a seed and sending it back before it can type. Viewers' reads and clients that bring a saved copy of the document never call it. `seedXmlFragmentIfEmpty` takes `onlyIfUnwritten`, which also refuses a document holding any write, even one cleared since or one still waiting on an earlier write. An editor whose early state read fails or can't be read reads again instead of opening read-only.
- 339a394: Dispatch now lists a deployment's apps for people outside the organization that first set them up. Each app's access record belongs to that first organization, so the sharing lookup alone hid every app from everyone else, while the apps themselves let them in. When the sharing lookup denies an app whose record belongs to another organization, Dispatch now decides from the same access rows the app's own check reads, so its app list, and the apps its MCP server reaches, match what each person can open. The first organization's owner and creator aren't shown on those entries, and its switch that turns an app off for itself no longer hides the app from other organizations.

  `checkWorkspaceAppAccessFromRows` (from `@agent-native/core/org`) decides access to a workspace app from the deployment's own app, member and share rows, as `checkWorkspaceAppAccess` does, without asking a hosted directory and without registering or claiming an app.

### Patch Changes

- 49d6f5f: Label every app Alpha except Clips and Design, in app headers, sign-in pages and Dispatch app lists.
- 95e8e27: Sign-in no longer fails when the browser also sends a cookie, such as one shared from a parent domain, whose decoded value holds a character above U+00FF, a NUL, a CR or an LF. That cookie is passed to Better Auth still percent-encoded, and session cookies decode as before.
- 66c08f3: Propagate verified direct loopback context across in-process `get-actions-batch` item dispatches so batched GET actions (such as `get-chatgpt-subscription-status` and `list-model-providers`) retain direct loopback access on `http://127.0.0.1`.
- 01221ae: Replace the Groq models that Groq shut down. Groq's default model is now `openai/gpt-oss-120b`, the models offered are `openai/gpt-oss-120b` and `openai/gpt-oss-20b`, and voice cleanup through Groq uses `openai/gpt-oss-120b` with low reasoning effort so it stays inside its timeout.
- Release all public npm packages with a patch version bump.
- cbf9c0f: Fall back to raw text when HTML extraction fails, search the saved plain-text corpus on text saves, and label fallback files and notices as extracted text, raw HTML, or unavailable links. Markdown mode says when it shows raw HTML, and links and metadata responses keep to those fields when a page parses but has no visible text.
- 9db99da: Fix schema discovery on Windows so the doctor reports database scoping and unscoped query findings.
- Updated dependencies
  - @agent-native/actions@0.1.7
  - @agent-native/agentkit@0.240.0
  - @agent-native/recap-cli@0.5.118

## 0.239.0

### Minor Changes

- 2a3b0ac: AN Studio now gives each user their own Builder key in their organization's Studio space instead of sharing one service account. Adds `getAnStudioKey`, `removeAnStudioMember` and `registerOffboardPrepareHook`, and removes the `anStudioBuilderAccount` setting.
- 07f8a63: `isEmbedCopyDue` and `EMBED_COPY_REFRESH_INTERVAL_MS` (from `@agent-native/core/shared`) say when a page should ask a source app again for a fresh copy of a resource it keeps, such as an Analytics chart: once the copy is an hour old, and at most once an hour, counting asks that left the copy unchanged.
- 415eb9b: Add `get-mod-data` and `set-mod-data` actions for host app mods. Store preferences in an `options` collection and record metadata under a collection such as `app.document`, keyed by the record ID. Values default to private user scope within the active workspace. Organization members can read shared values, and organization admins and owners can write them.

### Patch Changes

- 1acc077: Deploy builds no longer import an action's module for preflight, wrong-method or unauthorized requests to its route. One action module that fails to import no longer fails every agent, MCP and A2A request; that action's own calls fail with the import error. Helpers that fall back when an action's code throws now rethrow when the action has not loaded, instead of answering with a fallback.
- 4dd6229: Make actions a deploy build loads on first use behave like the actions they stand in for. A lazy entry, and any copy of it, now resolves its execution key and schema through the action it loaded, and its manifest carries the input-schema verdict. A clean refusal such as `NoWriteError` or an error thrown before any write no longer reads as an unknown write that blocks every later call of the action in the turn, refused calls are recorded in audit and tracking again, prepared arguments are validated once, and an action whose schema cannot be advertised stays out of tool lists. Preparing or running a call loads a lazy entry's action first (a module that fails to load throws, and a run it stops reads as one that never started), recording a refused call never throws, and a synchronous read of an unloaded entry's identity throws `LazyActionNotLoadedError` instead of treating it as an action with no identity. MCP script-write recovery now loads the action its reconcile or fence needs, and the lazy manifest refuses symbol properties it would drop, on objects and functions alike, so such an action (for example one whose `needsApproval` carries the inline-approval marker) stays eager.
- Release all public npm packages with a patch version bump.
- 6bd3faa: Opening an app from an outside agent no longer reads as if the app were on screen. The result says when the client cannot display apps, how to open the link, and to give the user the link when that fails. The `an` skill now covers reading mail and calendar, picks a panel, a browser tool or a link in the reply by what the host has, finds app actions with `list_app_actions`, and also installs as `/agent-native`. The result offers a browser link when one is available.
- d5fe041: The Twitter/X provider in the provider API catalog calls TwitterAPI.io (`https://api.twitterapi.io`) again, sending `TWITTER_BEARER_TOKEN` in its `X-API-Key` header, since the Analytics data source now saves a TwitterAPI.io API key under that name. Key placeholders for `TWITTER_BEARER_TOKEN` now go only to `https://api.twitterapi.io`, not X's own API.
- cd0d30d: Add workspace app status labels and update Rewind setup guidance for existing Clips Desktop installations.
- 21a0abf: New Builder Code starter apps include the toolkit's Base UI components (`@/components/ui/base-ui`) and an app-owned `app/tokens/tokens.css` for color, type, spacing, radius and shadow, and the starter's frontend-design skill tells the agent to build from them.
- Updated dependencies
  - @agent-native/actions@0.1.6
  - @agent-native/agentkit@0.239.0
  - @agent-native/recap-cli@0.5.117

## 0.238.0

### Minor Changes

- 97fc66d: Add a per-chat Leave out for what goes with each message. `context-leave-out-set` and `context-leave-out-list` (user-only actions, kept in Context X-Ray's directives table) record what a chat leaves out; the agent then sends that chat's later messages without your personal instructions or your memory index and memory preload when they are left out. Apps can honour their own items through `isContextLeftOut` from `@agent-native/core/server`. A new chat starts with nothing left out.
- e3462f8: Apps embedded in a host chat (the Agent-Native desktop pane, or Claude and Codex as an MCP App) now have no chat of their own. `useHostChat()` / `getHostChat()` report the host; the shared sidebar, toggle button, and chat shortcuts render nothing; `PromptComposer` drops its model picker and AI connection gate because the host owns the model; and `sendToAgentChat` sends every prompt to the host with `submitToHostChat`, showing a visible error when the host does not take it.
- 864c2f0: Add an opt-in policy for who may invite organization members. Apps keep owner/admin-only invitations by default; server code can set `access.memberInvitations` to `members` or `org-setting` (members invite until an admin turns on only-admins-can-invite through `PUT /_agent-native/org/invitation-policy`). The invitation route, batch invites, and the `invite-organization-member` action share one org-scoped authorizer; members can never grant admin or app roles, delegated peer-app identities cannot invite as members, a corrupt stored setting fails closed while `/org/me` still reports it so admins can reset it from the new Members toggle, and `OrgInfo.canInviteMembers` carries the resolved permission to `useOrgRole()` and the Members UI.

  Add an optional `onAgentShareHandoff` callback to `ShareButton`, `AgentPanel`, and `AgentSidebar` so an app can receive the Send to menu's agent prompt instead of launching a native app.

- 791f295: Add a `reopen-resource-suggestion` action, and its `useReopenResourceSuggestion` hook, that undoes accepting a suggestion: it puts back the words the accept replaced, makes the suggestion pending again as its next revision and reopens its comment thread. As after an amendment, a later accept or reject must send that new revision as `observedRevision`. It refuses with 409 `suggestion_stale`, changing nothing, when those words have been edited since. Pass the revision you saw accepted as its optional `observedRevision`, and it refuses with 409 `suggestion_not_accepted` when the suggestion has been reopened or accepted again since, as it does for a suggestion that isn't accepted. Adapters opt in by returning the undoing operations from the new `reopenOperations`; core then writes them through `coordinateDecision` and `apply` as an accept, with `reopening` set. A retry of the undone accept's own idempotency key now fails with 409 `suggestion_conflict` instead of reporting the suggestion accepted without writing it.
- 9e48499: Add staged uploads: `stageUpload` in `@agent-native/core/client/staged-upload` sends a file larger than one request body in chunks under the host's request ceiling, and `readStagedUpload` in `@agent-native/core/staged-upload` reads it back by an owner-bound handle that expires after an hour. Server code can store its own output the same way with `stageServerBytes` and hand out a direct storage link with `getStagedUploadReadUrl`. `@agent-native/core/file-upload` now also exports `hydrateOwnedImageUrl` and its result types.

### Patch Changes

- 30e742c: Chat thread links now write `?agentThread=<id>`, exported as `AGENT_THREAD_QUERY_PARAM`. Share links, failure reports and observability links use it. Legacy `?thread=` and `?threadId=` chat links still open their thread, unless the app lists that param in the new `appQueryParams` config: an app that uses `thread` for its own state (a Slack thread, a Mail conversation) sets `appQueryParams: ["thread"]` and keeps its param, without the agent sidebar opening or the param being removed when you switch chats. Chats with `threadUrlSync` keep their configured param and also accept `?agentThread=`.
- 325cb85: Allow mobile users to zoom in on sign-in, password reset, and browser connection pages.
- eccbdcd: With AN Studio on, chat now fails with a clear error instead of falling back to the signed-in user's own Builder key when the service account is missing or disconnected.
- eccbdcd: Add AN Studio support behind the `an-studio` LaunchDarkly flag, off by default. With the flag on, chat and Design's Fusion calls run on one Builder service account (`anStudioBuilderAccount`), and apps get Fusion project, draft-branch, merge, delete and abort helpers. Also adds `registerBeforeAgentTurnGate`, `grantResourceAccess` `actorMinRole`, `creditsBilled` on branch status, pinned-commit `createFusionBranch`, and the toolkit `VARIANTS` export.
- 8c49562: The provider corpus-job and GitHub repository-files actions built by `createProviderCorpusJobAction` and `createGitHubRepoFilesAction` are now `mcpTool: false`: they stay with the app's own agent and are not served to outside agents over MCP.
- 015a56d: Give the question on an approval card the full width and keep its line breaks, so an action can list several items. Leave out the raw action name when the action writes its own question with `approvalLabel`.
- 98823be: Settings has an Approvals page again, in the Agent group (`/settings/approvals`; old `/agent#approvals` links land there). The redesigned Settings had dropped the Agent page's Approvals tab, so the No approvals switch could not be reached. The page now also lists the actions the app's own agent can ask about before running, each with its plain name, what it does, and whether it asks. A switch on each row sets or undoes the same "Always allow" the approval card saves. Actions declared with `allowPersistentApproval: false` show as locked, and their switch stays on. No approvals no longer skips their approval, in the app's agent or over MCP, and the page says which actions it covers. A new `list-tool-approval-policies` action, callable only from the app's own signed-in page, backs the list.
- 10d67c2: Send "Waiting for your approval to run X." before a paused tool's approval card instead of after it, so the note no longer shows up after the reply that follows the approval, live or in the next turn's history. The note starts a new paragraph when the turn has already shown text, and it is sent once when the same tool pauses more than once in one step.
- f753496: Default `apps.agent-native.com` hosts to the `agent-native` house theme family while keeping `labs.agent-native.com` and localhost on the `original` theme family unless overridden.
- 21437af: Add the per-user `ask-before-reversible-writes` setting, off by default. The reversible-write approval rule (`reversibleWriteNeedsApproval`, `createReversibleWriteApprovalPolicy`) now asks only when it is on and no-approvals mode is off, instead of when `no-approvals` was turned on and then off again. The Agent settings Approvals tab gets an "Ask before agents change rows" switch for it, shown only in apps with an action that uses the rule (reported by the agent-chat capabilities route as `x-agent-native-ask-before-row-changes`) or while the setting is on.
- d30a932: Link automation creation cards directly to the accessible automation details.
- d3fcb88: Allow BigQuery workspace connections to request Google read-only scopes explicitly.
- aedd9d6: Context token counting no longer spends seconds of CPU on a tool result with a very long run of text without spaces, such as a 70,000-character string: it now counts such a run in slices, which keeps the work linear. Text without such a run counts exactly as before.
- eccbdcd: `readBuilderBranchFiles` accepts `appPath: "."` to read a repo-root app, with higher size limits, and reports symlinks and oversized files in a `skipped` list instead of failing. The `apps/<id>` behavior is unchanged.
- 00769e3: `BUILDER_GATEWAY_BASE_URL` is now the `agent.builderGatewayBaseUrl` app-config field, and the Builder model list no longer depends on the server credential code. The desktop app's code-agent picker now lists the models the Builder.io gateway serves instead of the bundled list.
- 300ad8c: Add `agent-native builder-import`, which ZIPs an app (leaving out `.env` and git-ignored files) and creates a Builder project from it through Builder's project import. It signs in to Builder in the browser, where the person picks the space, and revokes the sign-in when it's done; a Builder personal access token with `--space` still works where no browser can open. It prints the project link; `--as-is` skips the port to the agent-native starter, and `--dry-run` lists what would be sent.
- 8af2e00: Builder no longer swaps a model id it doesn't list for an older model or the default; it still upgrades a retired id to its newer version, and the gateway rejects an unknown one itself. Model labels show such an id as it will run, and the "Builder fallback" label is removed (Builder no longer falls back): `getModelOptionLabel` and `getBuilderModelOptionLabel` drop their fallback-label argument, and `ResourceEditor` drops its `builderFallbackLabel` prop. Saving a Builder model (the app model default, saved model selections, `set-agent-engine` and `manage-agent-engine set-app-default`) now fails with "doesn't offer" when the gateway's list lacks it, and with "can't be read right now" (503) when that list can't be read, instead of judging it against the bundled list. Saved selections keep their Builder ids while the list can't be read. The `BUILDER_SUPPORTED_MODELS` export is removed: use `engine.supportedModels` for the live list, or `BUILDER_MODEL_CONFIG.supportedModels` for the bundled one.
- d097ade: In a source checkout, the `agent-native` CLI now runs its built output after any successful build. Before, a build that had nothing to recompile, such as one after restoring a build cache onto a fresh checkout, left the built files older than the source, so every command took the slower on-the-fly TypeScript path until a source file changed.
- a1b174e: Permission or read-only filesystem errors while writing Code agent run records, transcripts, or the command allowlist now fail with an error that names the affected directory, includes the original error message, points at `AGENT_NATIVE_CODE_AGENTS_HOME`, and keeps the original error as its cause. The CLI reports these errors as `cli.crash` instead of `cli.scaffold.import_error`.
- 2031cbc: Let final-response guards recover empty turns after tool results and show a single missing-response notice in chat.
- 36f3c53: Add shared conversation and composer parts for AgentKit. Keep guided answers readable after submission, distinguish failed and skipped work, and wrap long structured answers on narrow screens.
- 688da8e: Copy the `undici` version resolved from `@agent-native/core`'s dependencies into the server output for `node`, `node-server`, `koyeb`, and `render_com` builds under a dedicated `@agent-native/core-undici` path, so Core's SSRF protection keeps a compatible undici even when the app traced a different version into `node_modules/undici`. Serverless presets keep the existing external SSR package copy and pruning order.
- 1682692: `@agent-native/core/db` now exports `isTransientDatabaseError`, so an app can tell a database timeout or dropped connection, worth trying again, from a failure that will repeat.
- 20de625: Teach the Design visual-edit skill that `open-visual-edit` takes a `pageId` to place localhost frames on a specific page.
- 91210e2: Resolve the design system dependency when adding Design to a workspace so the generated app can install without a local copy of the package.
- 51dfa57: Desktop identity exchanges now return the session expiry so the desktop identity partition can persist its session cookie for the same lifetime.
- 2f92d73: Let a Desktop code-agent run on the built-in engine connect to the MCP servers Desktop hands it, including its loopback computer bridge, without a signed-in principal.
- 667d870: Let the Agent-Native desktop app run Google connection consent in the system browser and finish it in the app's own session.
- 2a6115e: Add `useChatTitleGenerations` to `@agent-native/core/client/agent-chat`: the chats this page is asking the AI to name, and each generated title for a few seconds after it arrives, so a chat list can show a naming state and the new title before its next refresh. Chat-first Dispatch uses it: a new chat reads "New chat" in the faint color with a soft shimmer, in the sidebar and the chat header, until its title fades in (no shimmer with reduced motion). The chat header shows the chat's title as the sidebar does and gains New chat just before Close chat, which starts a new chat in place and keeps the open app; a chat started beside an app shows that app as its icon from the first message.
- 9e998e5: Show notifications in a Notifications row in the Dispatch sidebar, and archive dismissed notifications through a new `archive-notification` action (also available to the agent) instead of deleting them. `NotificationsBell` now shows its text in the reader's language, which changes its English empty state to "No notifications yet." and its accessible name to "Notifications, N unread", and accepts `variant="sidebar"`, `collapsed` and `side`.
- e3b2378: Chat dispatch now waits for the full 15-second AI readiness probe window before returning an unavailable result, so slow valid status responses can still start the requested prompt.
- 69684d7: Preserve uploaded images when their idempotency receipts expire, and show a reconnect error when an OAuth provider rejects a token exchange.
- a657409: `embedApp()` and `embedRoute()` take `display: "inline"` for one piece of an app, such as a clip's player or one chart. A piece leaves out the `preferredDisplayMode: "fullscreen"` hint, so Claude keeps it in the chat instead of opening its side panel, and a ChatGPT directory host sizes it to its content instead of showing the launcher that fills the pane. `"fullscreen"`, the whole app, stays the default. `EmbedAppDisplay` is exported.
- 6c862d4: When a final-response guard withdraws a draft and retries, the chat now shows a short status explaining why instead of going blank. Guards can set `retryNotice` to a plain one-sentence reason; otherwise the status reads "Rechecking this answer before finishing." The write-receipt check uses "Checking that the changes were saved."
- 156aafa: File storage setup: `FileStorageSetupContent` is the connect-storage prompt without a popover around it, for a toast or any other surface. `FileStorageSetupPopover` renders it when the design system opts into Base UI AgentKit controls, with "Set up storage" (the new `onboarding.fileStorage.setUp` message) before the primary Connect Builder.io button. Every other app keeps the existing popover, button order and copy.
- 3b409d4: Make the copyable external-agent setup prompt available by default in chat and in MCP settings.
- 85badcb: Match connector searches regardless of case and distinguish sign-in and signup mode tabs from their form submit buttons.
- 35b211e: Send GPT-6 Sol and Astra models to the Responses API on a custom OpenAI base URL. Chat Completions rejects function tools for them whether `reasoning_effort` is `none` or unset, so every tool turn failed with HTTP 400 before a tool ran. Other GPT models keep Chat Completions with `reasoning_effort: "none"`.
- 8f23bdc: Ask Google once more for access a first consent left unticked, instead of returning to an app that says the service is not connected.
- 36f3c53: Allow the chat question tool to request a written answer directly with an empty options array so custom titles and names appear in a single text field.
- c85553a: Host chat helpers (`useHostChat`, `getHostChat`, `isEmbeddedInHostChat`, `submitToHostChat`, and the host chat events) now import from `@agent-native/core/client/host-chat` instead of `@agent-native/core/client/agent-chat`.
- 57f0414: Reloading a chat after approving an action no longer drops the reply the agent wrote after the approval. The reply now stays in the thread, after the work it did before asking, and the agent sees it on the next turn.
- 8a8ed63: Keep a saved model choice when a reload's model catalog briefly lacks it, instead of overwriting it with the default.
- 605687b: Deploy builds now load each app action's module on first use instead of at server startup. Action metadata (tool schema, HTTP config, flags) is captured at build time, so listings and route mounting work without loading actions; HTTP action routes load their one action, and agent turns, MCP, and A2A load all actions before running.
- Release all public npm packages with a patch version bump.
- 92d46f0: Preserve and validate credential issue time across first-party deployment-secret delegation, and enforce OAuth write scopes in Dispatch.
- 5f5cc73: MCP OAuth access tokens now last 365 days by default instead of 30, so clients stop hitting a refresh cliff at the first expiry. A revoked OAuth grant is now refused on every request, so the longer lifetime cannot outlive revocation. The token endpoint and refused MCP bearer tokens emit `$mcp_token_grant` and `$mcp_auth_refused` events with reason and client kind.
- 21437af: A script write whose approval rule asks can now opt into `run-script` with `mcpScriptApproval` on `defineAction`. Its calls pause instead of being refused: the server keeps the script's continuation and a batch of the waiting changes, asks the MCP client once with a form that has one approve-or-deny field per change, and resumes the script with the answers. Denied changes never run, an approved change runs only with the exact arguments that were approved, and a script gets at most two approval rounds of up to 25 changes each. Actions without `mcpScriptApproval` behave as before, and no first-party app opts in yet. In an app with script writes on, a script may now start up to 96 calls at once instead of 8; the server still runs 8 at a time and queues the rest.
- 7030ba8: On an OpenAI-compatible base URL (the Chat Completions lane), GPT reasoning models with tools attached now always send `reasoning_effort: "none"`. Before, a request with no chosen effort (or `"none"`) sent no `reasoning_effort` at all, so OpenAI applied the model's default effort and rejected the call with "Function tools with reasoning_effort are not supported".
- 6acd1d8: Chat titles and other temperature-setting calls work on OpenAI reasoning models such as `gpt-6-luna`, which reject `temperature`.
- 22fbd60: Point social sign-in setup to deployment environment variables instead of storing credentials that sign-in cannot read.
- 36f3c53: Use Base UI controls throughout AgentKit chat and the composer. Keep earlier run failures compact and make recovery actions easier to find.
- 5bb9d2d: Preserve cross-origin fetch rejection stacks in the embed auth interceptor so third-party request failures are not attributed to app code.
- 9d557c2: Scheduler lease and health writes are now single upserts, and workspace MCP server loading checks that the Dispatch resource tables exist before querying them. Apps without Dispatch and apps starting several isolates at once no longer fill the Postgres error log with duplicate key and missing relation errors on every start.
- 05fe9f3: Finalize failed execution lease claims without requiring a worker fence, while protecting runs that already have a worker generation.
- 36f3c53: Deliver full written answers for realtime voice requests for code, JSON, and tables in the current chat, with a brief spoken acknowledgment.
- 017d137: Stop repeated Builder gateway timeout continuations after three consecutive attempts and surface a clear timeout failure.
- 953719d: Include Required organization and workspace skill instructions directly in the agent system prompt and identify each injected skill in context x-ray.
- fdaa4e8: Return pending organization invitations only to owners and admins.
- 6ca6d76: Return explicitly authored 4xx refusal messages from `actionErrorMessage()`, including the next free name suggested by `nameTaken()`, while withholding text from framework denials and unexpected server failures.
- 156aafa: Review comment emails honor a per-person `commentNotifications` mode (`all`, `mentions` or `none`) in the shared activity notification preferences, and `@agent-native/core/review` exports the mode list and parser.
- 156aafa: A reviewable resource can opt in to `unreadFromOthers`, which counts a thread as unread for a person until they mark it read, when someone else or an agent has written in it. Their own comments never count. Other resources keep reading only the stored unread flag. Adds a nullable `read_at` column to review thread preferences (`thread-read-at` migration).
- 605687b: Serverless builds put all statically imported server code in one `server-initial` chunk, so a cold instance opens a few files instead of hundreds before answering. Route warmup no longer prefetches `.data` for routes with a `clientLoader`, matching React Router.
- 833a4f9: The Settings docs list Agent › Approvals (`approvals`) in their page tables, in English and every translated locale.
- efac2b4: Use the shared Design System sign-in form, grid backdrop, and loading screen for hosted sign-in, with light and dark palettes and the existing sign-in methods and translations.
- 48133d4: Omit unsupported reasoning-effort parameters from tool requests, and return 503 when private icon storage is unavailable.
- 0685a1f: Resolve `use-sync-external-store` to the ESM shim during server rendering too, so Base UI stores no longer load a second React copy and crash production SSR.
- 0fe6442: Fix a React hydration mismatch on the MCP app widget first-paint script in workspace runtimes by embedding a fixed resolver source instead of `Function.prototype.toString()`, so server and client bundles render identical script text.
- 5912421: Retry lease renewals after a hung heartbeat attempt while bounding unsettled renewal requests per run.
- a367a63: `buildStreamingFrameDocument` accepts app-owned `headMarkup` for the streaming preview frame's head, so an app can add its own size-reporting bridge.
- 1ae12c3: App tests can import the generated action registry: the shared Vitest config now writes `.generated/actions-registry.ts` for apps with an `actions/` folder before tests run, as dev, build and `agent-native typecheck` already do.
- f62e6bf: Workspace dev no longer piles up readiness probes on a slow-starting app: requests waiting for a cold app share its one probe and stop waiting when their client disconnects, and each probe attempt may take up to `WORKSPACE_PROXY_PROBE_TIMEOUT_MS` (default 10 seconds) instead of one second.
- 605687b: Requires zod ^4.6.7, which builds schemas about 2.5x faster at server startup. Provider tool schemas still send tuples open (zod 4.6 closes them with `items: false` and `maxItems`), and action input errors still name the field that failed inside a union, which zod 4.6 otherwise reports as "Invalid input". `flattenUnionIssues` is exported from `@agent-native/core/action` for apps that report zod issues themselves.
- Updated dependencies [36f3c53]
- Updated dependencies
- Updated dependencies [76b2b6b]
  - @agent-native/agentkit@0.238.0
  - @agent-native/actions@0.1.5
  - @agent-native/recap-cli@0.5.116

## 0.237.2

### Patch Changes

- 533f6ed: Read the Builder LLM gateway's live `/discover` model list at runtime (1h TTL cache, falling back to the bundled catalog when unreachable) so newly launched gateway models appear in the Builder model picker and work without a core release.
- c003319: The Builder.io model picker now offers the models the Builder gateway serves: GPT-6.2 Sol and Gemini 4 Hydrogen, Neon, Argon and Carbon. It no longer lists ids the gateway had retired and silently rerouted (Gemini 3.1 Pro ran Gemini 4 Argon, Gemini 3.8 Flash ran Gemini 4 Hydrogen, GPT-6.1 Sol, GPT-6 Sol, GPT-5.6 Terra and GPT-5.1 Codex Mini); saved selections of those ids move to the model the gateway was already running. Bring-your-own-key pickers add GPT-6.2 Sol and GPT-6.2 Astra (OpenAI and OpenRouter), Claude Fable 5.2 (Anthropic and OpenRouter) and Gemini 4 (OpenRouter).

  Usage cost estimates now use the providers' rates for Gemini 4, GPT-6.2 Sol and Astra, GPT-6.1 Terra, GPT-6 Luna and Claude Fable 5.2, instead of the catch-all rate.

- Release all public npm packages with a patch version bump.
- 2452408: Workspace app links now resolve correctly on every deploy shape. The registry `url` is always the app's own address (never a Dispatch page), and one resolver (`@agent-native/core/shared/workspace-links`) builds app, MCP and Dispatch links from it. On a hosted workspace, Settings › Apps › Browse apps and the org switcher open the right page instead of `/dispatch/apps/dispatch/apps`, and org switcher app links open the app directly.
- Updated dependencies [7e18934]
- Updated dependencies
  - @agent-native/actions@0.1.4
  - @agent-native/agentkit@0.237.2
  - @agent-native/recap-cli@0.5.115

## 0.237.1

### Patch Changes

- c8cc164: Share scoped action query descriptors between mounted reads and prefetches. Resolve affected resource types from successful action mutations for targeted cache refreshes.
- b3da817: Find the closing head and body tags of large HTML documents roughly twice as fast, with identical results.
- Release all public npm packages with a patch version bump.
- 7ec3179: Replace the backtracking JWT regex in `redactSecretsInText` with a linear scanner so repeated `eyJ-` inputs stay O(n).
- Updated dependencies
  - @agent-native/actions@0.1.3
  - @agent-native/agentkit@0.237.1
  - @agent-native/recap-cli@0.5.114

## 0.237.0

### Minor Changes

- 2583c3a: Add current Gemini 4 models to the direct Google model picker and require the compatible Google AI SDK 3.x provider version.

### Patch Changes

- b2684e1: An app's automation event gate (`setAutomationEventGate`) now also receives the queued event's `eventName` and `payload`, so it can decide from the event itself, such as which record or collection it names. Gates that read only `automationId`, `orgId` and `eventOwner` keep working.
- 42d4504: Preserve gateway request IDs and detail messages on streamed invalid-request errors, and retain message-based attachment classification when provider messages are masked.
- 496f077: Retry the Builder upload gateway's signed-URL and finish calls on a 500 as well as a 502, 503 or 504, so a brief Builder server error no longer fails a recording on the first attempt.
- 79faf9a: Drop Clips' `save-browser-transcript` from the list of older MCP tools still marked destructive, since Clips no longer serves it over MCP.
- c770674: Send browser analytics events with a cookieless keepalive `fetch` (`credentials: "omit"`) instead of `navigator.sendBeacon`, so visitors' session cookies no longer reach the analytics service and signed-in visitors' events stop failing the CSRF check. Events still deliver while the page hides or unloads. Keepalive analytics bodies share the page's 64 KiB keepalive budget with action calls and application state writes, behind actions; a payload that does not fit goes without keepalive. Browsers without keepalive `fetch` fall back to `sendBeacon`.
- 8fc9b6b: Add `registerCsrfExemptPath` so an app can exempt one exact `/api/*` path from the CSRF check, for routes that authenticate on the request itself, such as public analytics ingestion. Requests to an exempt path reach the handler with no cookies; a runtime that cannot remove them answers 403.
- b2684e1: `currentActionAutomation()` from `@agent-native/core/action` returns the automation run the current action call belongs to, or undefined outside one. It reads the outermost call, so code deep inside a run, including an MCP-managed automation's calls whose caller is `"mcp"`, can tell that it was started by an automation.
- 69e2298: Let Design's Interact mode use Select and Capture on localhost apps connected through `design connect`.
- 6ad3f7a: Remove breakpoint authoring from the design inspector. `DesignSelectionProperties` no longer renders a Responsive rule section, `DesignLayerGeometry` drops its `responsive` field, `DesignPropertyInspector` drops the `responsive` section slot, and the design system drops the `responsive-rule` part and `--inspector-rule-width`. Core's Design action lists drop the retired breakpoint actions.
- 839a2ee: Allow generated HTML markup to target an existing closing tag while preserving fragments that lack that tag.
- 28f803a: Expose the query client factory through a focused client entry point so apps do not need to load the full hooks barrel for startup.
- 7d14c2a: Reduce the work needed to insert generated markup into large HTML documents.
- Release all public npm packages with a patch version bump.
- 75904e1: Block attributes written as multi-line template literals keep their indentation. remark-mdx drops up to two leading spaces from every line after the first inside a JSX expression, so code samples in `<CodeTabs>` and `<TabsBlock>` lost their nesting; the new `restoreMdxExpressionSource(tree, source)` in `@agent-native/core/blocks/server` reads those lines back from the source, and the docs site, Content and Plan now call it after parsing.
- 91eea85: Add GPT-6 Sol and GPT-6.1 Terra to the model picker and provider catalogs.
- 82fa8bb: `readBoundedResponseBytes` now throws an exported `RemoteArtifactTooLargeError` when a remote response is over the byte limit, so callers can tell "too large" from a failed read without matching on the message.
- 4465d33: Core's search index ranks a title the query completes just below an exact match: "task prio" puts "Task Priorities" above "Task Priorities board", whichever is newer. Exact title matches are now tier 6 in `matchTier`, completions 5, and the lower tiers keep their numbers. The shared command menu keeps the selected row in view as results change, and moves the highlight to the first result when results reorder without changing how many there are, unless the person has moved the selection themselves.
- f5f7949: Preserve already-settled interrupted action outcomes before releasing the run lease when their fenced persistence completes in time.
- 25d183c: Avoid allocating a UTF-8 copy of action requests that are already too large for implicit browser keepalive.
- 28528c9: A Slack bot token that comes from the server's environment, on a deployment that isn't a trusted self-hosted one, now counts as shared. When Slack rejects a shared token, the Slack status no longer counts it as this workspace's: the channel isn't configured unless a managed Slack workspace is connected, `details.botTokenShared` is set, and the error says the server's token was rejected and how to connect instead. Dispatch's Messaging page then shows the ordinary unfinished setup ("Not configured", "Finish setup to connect") instead of "Token rejected" and advice to reinstall an app the workspace never installed, and the legacy token row shows the token as not set. The note points to Add to Slack, since a hosted deployment verifies inbound Slack messages with its owner's credentials. The panel also rereads the channel status after a managed Slack workspace is tested or disconnected, so it no longer shows "Connected" for a workspace it just disconnected. "Connected" now needs the channel both enabled and configured, so a channel enabled for the whole deployment without credentials that work here no longer shows "Connected" or "Messages are flowing".
- Updated dependencies [a28474e]
- Updated dependencies
  - @agent-native/actions@0.1.2
  - @agent-native/agentkit@0.237.0
  - @agent-native/recap-cli@0.5.113

## 0.236.0

### Minor Changes

- 378cc07: A worker whose lease ran out can no longer overwrite the work of the worker that took over. `@agent-native/core/db` adds leases over a table the app owns (`lease_key`, `holder`, `expires_at` in epoch milliseconds), so no migration is needed:
  - `claimLease`, `renewLease`, `releaseLease`, `isLeaseHeld` and `holdsLease`.
  - `leaseHeld(lease)`, a condition to put in a write's own WHERE. It is true only while the lease is still held by this token and hasn't expired, and it locks the lease row, so a takeover waits for that write to finish.
  - `writeUnderLease(lease, write)`, which runs one such write and throws `LeaseLostError` (`code: "lease_lost"`, checked with `isLeaseLost`) when the write changed nothing because the lease ran out. An empty result while the lease is still held means the write's own conditions didn't match.

  `compareAndSetAppState` and `appStateCompareAndSet` take an optional `lease`: the write applies only while the lease is held, and throws `LeaseLostError` when it changed nothing because the lease ran out.

  Clips' thumbnail worker and track finalize write under their leases, including the application state they keep. A renew only shows nobody has taken over yet, so their storage deletes are fenced by state instead: a track finalize first marks the upload's session as discarded under its lease, and no finalize keeps a marked upload. Thumbnail and manifest files at a URL storage can hand out again (Builder and other shared providers) are left in storage; only uploads private to the run (`s3`, `clips-hosted`) are deleted when a write fails or a thumbnail is replaced. A hosted track's bytes are charged in the same transaction that marks its session counted. A thumbnail run renews its lease before it uploads. A run that lost its lease returns `skipped-lease`, which the post-finalize worker neither retries nor counts toward giving up. A thumbnail failure is recorded only while no other run holds the recording and its thumbnail status is still what the failing run read. A track finalize whose lease ran out answers its existing 409, or the finalized recording when the finalize that took over finished it.

- ffa5724: Connect one Google account once for Mail, Calendar, and Drive. A personal Gmail, Google Calendar, or Google Drive connect now asks for the other Google services in the same consent and records a connection for every service the account's token holds, so a second sign-in is no longer needed. Gated by the on-by-default `google-suite-connect` lab; the provider OAuth start also accepts an explicit `suite` list. Adds the read-only `list-google-accounts` action, which reports each account's per-service state without returning tokens.
- 6c84762: Add the opt-in "Connect to your agent" UX flow (`connect-to-your-agent` feature flag + Core Lab toggle), public app-aware `/mcp/connect/llms.txt` instructions endpoint covering desktop side-browser, CLI, and ChatGPT/Claude Web MCP App side-view modes, and one-click prompt copy surfaces under full-page prompt composers, in the empty chat sidebar, and in the chat header overflow menu.
- a1af52d: Finish connecting Google once. Mail's and Calendar's own Google sign-in now records a connection for every Google service the account's token holds, so connecting in either app makes both ready, and Calendar's connect flow asks for Gmail in the same consent. Adds the `GoogleServicesCard` toolkit component, which shows each Google service as ready or needing access with an incremental request for the missing one, and the idempotent `sync-google-connections` action that records accounts connected before this change. All behind the `google-suite-connect` lab.
- 4ed2641: Add server-only prompt skill limits with maxEntries (1–500, including supporting files when enabled) and maxDescriptionChars (1–1000), preserving the defaults of 40 entries and 180 description characters.

### Patch Changes

- 9506dbd: Share recursive action file scanning (`@agent-native/actions/files`) and gateway stringified-argument coercion (`@agent-native/actions/contract`) between `@agent-native/actions` and `@agent-native/core`, fix real reactivity in Vue 3 and Svelte 5 action bindings, improve `init` next-step hints, and expand cross-framework test coverage.
- 7fb3c47: Add standalone `@agent-native/actions` package and share its portable action contract (`@agent-native/actions/contract`) with `@agent-native/core`.
- 5b4dafb: Speed up client-side route navigation by preloading route JS and CSS modules aggressively without blocking initial render: emit low-priority `modulepreload` links immediately on non-WebKit browsers (keeping WebKit's unused-preload hold), warm near-viewport links (`300px` margin), warm on `pointerdown` and `[data-an-prefetch-href]`, trickle-warm interactive manifest routes during browser idle, export `warmRoute`, and enable viewport warmup by default for workspace child apps with strict basename scoping.
- 4916392: Reloading a page while the agent is replying no longer leaves the saved part of the reply as a second copy above the full reply, and the reply no longer reappears starting mid-sentence. The "Connect AI to chat" notice is no longer hidden behind the attached Connect AI card.
- ef3cfe6: Let Mail, Calendar, and Brain list IDs from a scoped Dispatch Google grant through server-side actions.
- c874ba0: Ensure Dispatch's "Open in new tab" always opens the standalone app URL (never Dispatch's `/apps/<id>` iframe host), add "Open in new tab" to the sidebar app context menu, and auto-detect iframes and embedded desktop/chat browsers (Electron, T3 Code, ChatGPT/Codex, Claude Desktop, Cursor, Windsurf, Tauri) so opening an app navigates directly to the standalone app at its root URL instead of loading inside Dispatch's iframe.
- 876f962: Add `createDragGesture` / `useDragGesture` to `@agent-native/core/client/drag-gesture` and `@agent-native/core/client/use-drag-gesture`: a zero-render, rAF-coalesced finger-tracking drag primitive for mobile WebViews with axis locking, iOS edge-back guarding, velocity flick commit, rubber banding, once-per-crossing threshold callbacks, and ghost-click suppression.
- ac6021e: Allow `Access-Control-Request-Headers: authorization` preflights from verified MCP embed origins (`claudemcpcontent.com` and `web-sandbox.oaiusercontent.com`), and refine the Connect-to-your-agent copied prompt and `llms.txt` copy so Claude Web and ChatGPT Web open the app directly without triggering prompt-injection confirmation pauses.
- 8df34ec: Route authenticated MCP embed sessions targeting `/` directly to the app's configured home path (e.g. `/home`) so transplanted Claude Web embeds do not load the public sign-in page and trigger a `window.location.replace` blocked by `frame-src blob: data:`, and omit `Authorization` / `X-Agent-Native-Embed-Target` headers on static `/assets/*` fetches so CDN-served JS/CSS bundles do not fail CORS preflights.
- 44df68a: Google Calendar connections no longer ask for the calendar list scope. Google hasn't verified that scope for Builder's sign-in app, so asking for it made Google refuse new Google Calendar connections with `Error 401: disabled_client`. Calendar colors changed in an app stay in that app until the scope is verified and requested again.
- dd0b659: Stop a tab re-reading its own agent chat context writes. Persisting the context now names the tab as the writer, so the sync echo is ignored instead of triggering a read-back on every edit.
- 21d839a: Keep the Desktop app's chat sidebar open or closed state in sync across every app, so a closed sidebar stays closed after relaunch.
- Release all public npm packages with a patch version bump.
- 30026a8: Voice transcript cleanup with OpenAI works again: the cleanup model refuses `temperature: 0`, so every OpenAI cleanup failed with a 400. It now sends `reasoning_effort: "none"` instead, which answers in about a second. Groq keeps `temperature: 0`.
- 5a4163d: Update parse5 to 8.1.1 and entities to 9.0.0 so parse5's `entities/decode` import resolves.
- 7b3b58c: Promoting a trace to an eval dataset no longer fails on Postgres with "could not determine data type of parameter".
- 040332c: Stop the react-i18next "pass in an i18next instance" warning when first-paint chrome calls `useT()` before the i18n provider mounts, and render the runtime configuration notice and environment badge inside the app's locale.
- 8cda728: Encode the 10% subtraction rule and native UX parity bar in synced `frontend-design` template skills.
- d92bb25: Slack's channel status now asks Slack whether the saved bot token still works. It asks at most once every five minutes per token, or 30 seconds after a check that couldn't reach Slack. When Slack refuses the token (`invalid_auth`, `token_revoked`, `token_expired` or `account_inactive`), the status reports the token as rejected with Slack's reason. Dispatch's Messaging page then shows "Token rejected" with what to do, instead of "Connected" and "Messages are flowing". When a managed Slack workspace is connected, its status stands and only the legacy token row shows "Rejected".
- b1e9f0e: Add the T3 Code agents Lab: with it on, Settings › Model has a T3 Code row under ChatGPT plan access that signs in to a person's own T3 Code through T3 Connect, shows the computer, access level and agents, and disconnects. New actions `get-t3-code-status`, `check-t3-code-address`, `disconnect-t3-code` and `search-t3-code-threads` back the row and let an app list that person's T3 threads.
- bc41fc8: Classify Telegram webhook setup failures with appropriate status semantics: 422 for client/validation rejections, 429 for provider rate limits, and 424 (Failed Dependency) for upstream provider outages (5xx), request timeouts (408), non-JSON upstream responses, or network failures. Forward `upstreamStatus` and rate-limit `retryAfterSeconds` hints across both HTTP routes and action error details, setting the `Retry-After` header on 429 responses. Also validate that `TELEGRAM_WEBHOOK_SECRET` matches allowed characters (`^[A-Za-z0-9_-]{1,256}$`) when saving credentials and registering webhooks.
- 8dcf062: Allow custom OpenAI-compatible endpoints that resolve to CGNAT addresses in trusted self-hosted runtimes, keeping SSRF validation elsewhere.
- 88b36c0: Let the Windows launch of npm and pnpm shims accept a path that contains `%NAME%`. `shimSpawnTarget` now passes such an argument in a private environment variable instead of refusing it, and every caller adds that variable to the environment it spawns with.
- Updated dependencies [9506dbd]
- Updated dependencies [7fb3c47]
- Updated dependencies
  - @agent-native/actions@0.1.1
  - @agent-native/agentkit@0.236.0
  - @agent-native/recap-cli@0.5.112

## 0.235.1

### Patch Changes

- ccbd078: Run a cross-app A2A call that carries no workspace claim in the workspace the person sees in the receiving app (saved choice, else first membership), so a person in several workspaces no longer gets "no LLM provider is connected" from a peer whose provider is configured. The missing-provider message now deep links to the peer's LLM settings.
- b0dbd8b: Allow scoping Core MCP catalog contract tests to changed template slugs via `CATALOG_CONTRACT_APPS`.
- 67fbc39: Fix authenticated dynamic imports with comments before literal paths, preserve local resource URLs with spaces, and avoid adding preview tokens to escaped, control-bearing, or entity-encoded external URLs. Anchor runtime preview authentication to the bridge origin when the document base changes, and avoid credentialing ambiguous resource URLs.
- 6c648b3: Sync updated `storing-data`, `portability`, `review-prs`, and `review-latest-feedback` (including 1–5 QA report value grading) skills into bundled templates.
- Release all public npm packages with a patch version bump.
- c1b7403: Let agents change an organization member's role and cancel a pending invitation through approval-gated actions that share the Settings route logic, and include invitation ids in `list-organization-members`.
- d70dc40: Switch workspace and `agent-native typecheck` CLI typechecking to native `tsgo` when available, falling back to `tsc`.
- b29387a: The Twitter/X provider in the provider API catalog now calls the official X API (`https://api.x.com/2`) with `TWITTER_BEARER_TOKEN` as a Bearer token, matching the X Bearer token the Analytics data source asks for, instead of sending that token to twitterapi.io.
- c34a832: Keep a saved language choice after a hard refresh: the pre-hydration locale script now prefers the stored explicit preference over the locale guessed from Accept-Language when the server did not supply one.
- d74c9e8: `@agent-native/core/client/session-replay-privacy` now exports session replay's default block, ignore and mask selectors, so a recorder outside session replay can hide the same parts of a page.
- c5ea04e: When an agent run stops with work unfinished after exhausting its continuations, end the thread with a message naming the completed and failed tools and what was not done, instead of a bare error banner.
- 52757ad: Upgrade Vitest and `@vitest/*` packages to `5.1.2` and align workspace packages onto the pnpm catalog.
- Updated dependencies
- Updated dependencies [d70dc40]
  - @agent-native/agentkit@0.235.1
  - @agent-native/recap-cli@0.5.111

## 0.235.0

### Minor Changes

- 415f03e: A created file and an upload with the same name no longer become two files. Uploads used to store `/notes.md` while "Create file" stored `notes.md`, so the Resources panel listed two files named notes.md.
  - Uploads, "Create file", and renames now store the name without a leading "/". An upload whose path is only slashes is refused with a 400.
  - `notes.md` and `/notes.md` (with any number of leading slashes) count as one name when a name is claimed: creating a file only if the name is free, finding the next free name for an upload or a new skill, renaming or moving a file, and restoring a deleted file. In an organization, a shared file from before organizations that it can see counts too. If any spelling of the name is already stored, the claim is refused, returns the file already there, or moves on to the next free name. An upload resent with the same content returns the file already holding it under either spelling.
  - `POST /_agent-native/resources` takes `uniquePath: true`. It always creates a new file, at the next free name if the name is taken, even when the file already there is empty. A `uniquePath` create whose path is only slashes is refused with a 400. The Resources panel and the resource settings "Create file" now send it, so creating a file never replaces one. Without `uniquePath`, a create still replaces the file at that exact path. `useCreateResource` throws the server's message, `errorCode` and `details`.
  - The MCP `resources` read tool accepts a path with a leading "/" and finds the file under either spelling, trying the one asked for first. Skills are the exception: a skill read matches the exact path, so a skill's manifest and its files always come from one stored folder, and a skill path with a leading "/" is refused, as before.

  Known limits. Nothing changes files already stored as `/notes.md`. Ordinary reads, writes and deletes by path still match the stored path exactly, as before: `notes.md` doesn't reach a file stored as `/notes.md`. A name already stored in both spellings stays two files. When a shared file from before organizations is first saved in an organization that already has the other spelling of its name, the save is refused. Automations, default files seeded for a new user, and the compatibility moves of older files still claim a name by its exact path, as before; none of them writes a path with a leading "/". Two claims of different spellings of one name at the same moment can both succeed, because the database's unique key is on the stored path, not the name.

### Patch Changes

- 0a08ec4: Add `publicAgent.directWrite` so an app can let a sibling app call one named, owner-scoped write action directly over A2A as the verified signed-in user. Direct A2A calls stay read-only otherwise; the opt-in requires `readOnly: false` and `requiresAuth: true`, is refused for consequential actions and actions that need approval, and keeps the action off the agent card. Such a write runs only for a caller verified as the user; organization credentials, including ones that assert a member, are refused.
- 4ce600d: A2A requires `A2A_SECRET` outside local development. Without a configured secret, the A2A JSON-RPC endpoint and its async task processor accept unauthenticated calls only from the same machine and return 401 to other hosts, including a development server on a public preview URL. The Agent Teams, background chat-run, sandbox execution, integration task and A2A continuation processors apply the same local-only check to unsigned dispatches. Without a secret, a self-dispatch whose target is not a loopback URL now fails before it is sent, so background work fails visibly instead of being refused by its processor. Async `message/send` returns that error instead of a task that never starts. With a secret configured, a call without a valid token from another host is now refused in development as well as production. Set `A2A_SECRET` on any app that receives A2A calls from another host.
- a3032a6: The `an` skill that `skills add an` installs now names the jobs it covers (decks, docs, designs, email, calendar events, forms, dashboards and screen recordings), so hosts load it from a plain request. It picks the app from the request using what `list_apps` returns and says why an app may be missing from that list, tells a new user that one connector authorization covers every app and that each app signs in on its own, with Continue with Agent-Native where its sign-in page offers it, and names the one reconnect step per host for a dropped connection instead of a reinstall.
- e2b0256: Log an error at startup when `AUTH_DISABLED` is set on a production or hosted server, or on a dev server published on a public preview URL. The Vite dev server now binds to `127.0.0.1` by default while `AUTH_DISABLED` is on, unless the app sets `server.host`. Every reader of `AUTH_DISABLED` now accepts the same values (`1` or `true`), and the docs describe it as local development on loopback only.
- 4c03a31: Don't issue MCP or connect credentials to the `AUTH_DISABLED` dev identity outside local development. MCP OAuth consent, connect token minting and device approval now refuse the `dev@local.test` session unless the request comes from this machine over loopback, and MCP and connect credentials owned by that identity are accepted only on loopback requests.
- 9a8fff4: Builder.io "Create and activate" now reports why account creation failed. Timeouts, an unreachable Builder host, a rejected signature (401/403), rate limiting, invalid account details, Builder server errors, and malformed responses each return their own typed code and message instead of the generic "Couldn't create your Builder.io account" for every failure.
- 581bf53: Chat history lists now drop a thread's project or resource scope when a refetch reports it unscoped, so a chat moved out of a project reappears in the general list without a reload.
- f0dadea: An app-skill manifest's ChatGPT listing may now leave out `chatgpt.review.iframeJustification` when the app's directory listing serves no widget.
- 8c8475a: The composable-mini-apps skill now names the three ways an app saves to Content as the signed-in person (a page, a page in a Collection, and a row added or updated by key), with what to send and the receipt Content's reply ends with for each.
- 3cf91b8: Resolve an app's `aliases` before the framework's own, so an app can point one `@/` module, such as `@/design-system`, at another file for a build.
- dbbbd2d: Let signed-in members on a hosted deploy connect GitHub through the deploy's `GITHUB_INTEGRATION_CLIENT_ID` and `GITHUB_INTEGRATION_CLIENT_SECRET`, and resolve each workspace OAuth client ID and secret as a pair so a connect flow never mixes two apps' keys.
- 890321f: Refuse to mint an organization service token for the local development identity (`dev@local.test`, the `AUTH_DISABLED` session) unless the request comes from this machine over localhost. With no request, such as a background run, the identity alone is refused.
- 5a5160b: Document that saving or pushing a Content page into a file already in a local folder keeps the file's own frontmatter and Markdown.
- Release all public npm packages with a patch version bump.
- fbb491e: A peer app's "no LLM provider" failure no longer sends the reader to a settings path that may not exist in that app. The message points to the peer's own origin and its connect prompt instead. Delegated A2A runs now resolve the engine with the verified caller's email and org, like interactive chat.
- 4827e48: The Comments & Review Kit exports `setReviewCommentReaction`, so an app whose own actions write the kit's comments can take reactions under its own locks.
- 4827e48: Comments & Review Kit: a registration can set `email.send(comment)` to send a new comment's emails itself, with the app's own recipients and settings. What it returns is the comment's `notified`; returning `null` means the app sends them after the write answers. A keyed comment calls it once, so a retried or duplicate write never sends its emails again. `listReviewCommentReactors(ids)` names who reacted with what on each comment. A keyed write saves its comment as `reviewCommentIdForClientOperation(clientOperationId)`, and resending the key with anything else changed now throws `ReviewCommentSubmissionConflictError` (409 `submission_conflict`) instead of a plain error. `moveMirroredReviewAnchors(resource, moves)` moves comments' anchors when an app changes the resource under them, inside the app's transaction and without its write hook. `listReviewThreadParticipantEmails` is exported. Clips now reads and writes its comments through the kit.
- 4827e48: Comments & Review Kit: `deleteOrphanedMirroredReplies(resource, ids)` deletes the comments among `ids` whose thread's first comment the kit has deleted or never held, and returns their IDs. An app's startup copy passes the comments only the kit holds, so a reply written through the kit's own actions in a thread the app deleted only in its own table goes, as it would have had the delete gone through the kit. Plan and Clips copy their comments into the kit once more, in a release after every server writes both stores, and delete such replies as they copy.
- e792a5e: Route every local development identity credential check through one gate in `server/local-dev-identity.ts`, shared by route handlers and actions.
- Updated dependencies
  - @agent-native/agentkit@0.235.0
  - @agent-native/recap-cli@0.5.110

## 0.234.0

### Minor Changes

- bf2d0b4: Generalize the MCP Skills extension (`io.modelcontextprotocol/skills`, SEP-2640) so any app can opt in via `mcp.skills` to serve reviewed, exported skills and optional `references/...` files alongside `ui://` MCP App resources with unified caller identity, org, OAuth scope, and revocation checks.
- f7de4d5: Actions can live in subfolders of `actions/`; the name is the relative path joined with `-` (`billing/create-invoice.ts` is `billing-create-invoice`), and two files resolving to one name fail boot. `tool-search` returns exactly the tools named when a query is only known action names, and its description no longer pushes `includeSchemas`. Saved automations now apply the app's `resolveActionSurface`, so excluded tools are neither discoverable nor callable from them (`details.automation` is set and `details.event` is undefined for those runs).

### Patch Changes

- 4a34f01: The `an` skill now describes when a live app view helps, carries the user's selection into follow-ups, updates the same view after a change and reads back what was saved. Dispatch's MCP server serves the skill through the MCP Skills extension, so hosts that support Skills over MCP get it with the connector.
- 33e0e8c: Persist a run's terminal reason atomically with its terminal status so a successor lease cannot leave the completed run without a reason.
- 7210d1c: Tag existing trigger and scheduled-job chat threads with the app that ran them (from automation run history) so they stop appearing in every app's chat history. Threads whose run history names no app, or more than one, stay untagged.
- 1c54a03: A Builder.io sign-in no longer needs re-authorizing after a temporary failure to refresh its access token during a chat turn. Only a refresh Builder rejects outright (a revoked or invalid grant) asks the user to sign in again; a network or server error is retried on the next request.
- f3976d7: Starting an app branch for an email Builder does not recognize now retries with the connected account's user id whatever status Builder answers with. When there is no account to fall back to, the failure says the email is not a member of the connected Builder space instead of calling it temporary.
- e466d90: Keep a chat alive when it reconnects after its run moved on: the client and event stream now skip events from a run other than the subscribed one, and reconnecting from a sequence the server already pruned resumes from the earliest retained event instead of failing with `run_stream_failed`.
- feadc42: An app pane in ChatGPT now tells the host it is ready as soon as ChatGPT's bridge is read, instead of after a five second wait for the host handshake, so the pane stays open. The open-app tool description now asks the model to open the pane for show, open, draft, chart, calendar, and dashboard requests.
- 2573f75: Make agent run limits configurable: `toolLimits.maxSameErrorAcrossArguments`, `maxIdenticalErrors` and `maxFailureStreak` for the repeated-error stops, `historyLimits` (`maxToolCalls`, `maxBytes`, `maxValueBytes`) on the chat runtime for follow-up history, and `agent.hostedRunSoftTimeoutCeilingMs` / `agent.maxAutoContinuesPerTurn` for hosted run chunks. Defaults are unchanged.
- 135e0a3: Workspace guidance now lists Content among the hosted first-party apps and tells app agents to save pages or Collection rows by asking Content to do it as the signed-in person over A2A, never by asking for a Content token or keeping one in an environment variable.
- 1419c5a: Retry transient `lock_timeout` DDL failures with bounded backoff, fail loudly when a table with a framework table's name lacks its required columns, add `notified_at` to app-owned shares tables at release (plus `sharesTableMigrationSql` for app migrations), and add `configurePgliteExtensions` for registering PGlite extensions.
- 14b0089: Stop losing the first dev database cleanup request after a dev server restart. A new Nitro worker now reports when its database close and resume listeners are ready, and the Vite plugin waits for that before sending a request, so an `.env` restart no longer waits out a 5 s timeout or logs that cleanup is "still waiting for active PGlite operations". A worker that never reports ready still fails after the same three bounded attempts, with an error that says it never became ready.
- fa3a0fd: Refine local dev server defaults:
  - The dev action discovery file now lives under `~/.agent-native/dev-servers/`, and Vite no longer serves files under `.agent-native/`.
  - Local request detection also considers the `Host` and forwarding headers.
  - In Builder cloud dev containers, local development conveniences are off by default; set `AGENT_NATIVE_ALLOW_BUILDER_PREVIEW_LOCAL_DEV=1` to enable them.

- fe85161: Inline `open_app` embeds in claude.ai and Claude Desktop now load. When the host sandbox blocks the transplanted document's `<base>` element, link, script and image URLs resolve against the app origin instead of the sandbox origin.
- Release all public npm packages with a patch version bump.
- 7f630e8: Rewrite Dispatch and core cross-app MCP tool descriptions as neutral, factual capability descriptions so hosts like ChatGPT do not flag prescriptive cross-tool instructions as suspicious.
- e023573: Workspace invitations no longer report the email as sent when it was not. `emailSent` is true only when the email transport accepted the message; a suppressed send, or a deployment with no email delivery configured, now returns `emailSent: false` with an `emailError`, so the invite form says the invitation was saved instead of claiming it was emailed. `sendOrgInvitationEmail` now returns the transport result.
- d1f5fae: Add `postgres` to the Analytics panel capture source list so PostgreSQL-backed dashboard panels can be captured.
- 309bd05: Keep an active background chat run running when a duplicate processor request fails before entering the agent handler.
- d114e46: Preserve fixed framework termination reasons in private run history while continuing to omit private error content and metadata.
- 8b8f1a3: `spawnTask` can now be called from app server code with no chat waiting on it. `parentSend`, `systemPrompt` and `actions` are optional, `scope` sets the task thread's scope so an app can keep it out of chat history, `allowedActionNames` limits which actions the sub-agent may call (it's required when `parentSend` is omitted, and inside a run with its own allowlist only names in that allowlist are kept), and `quiet` keeps the task out of the runs tray, the background task list and completion notifications.
- 0315ffa: Show readable chat errors for HTTP-prefixed service failures and announce the failed state to assistive technology.
- 124141d: Show a localized uncertain-write warning in live chat and saved history while retaining technical details for diagnosis.
- e11a707: Fence application state during session verification and isolate initial action batches by scope and read type.
- 559944d: Keep lazy store initialization on the active transaction and support reconciling federated membership before a consistent snapshot read.
- 343d243: Fix email change in multi-app workspaces: Dispatch's identity policies now ship in core, so any app sharing the database can rekey. Workspace apps no longer answer 503 `org-domain-missing` for an org without an allowed domain; the registry token names the org by id instead. Add `setupDispatch({ hostedCatalog: false })` to hide Builder-hosted apps from Dispatch lists.
- 2a4c4f5: Keep startup application state writes ordered as the initial session resolves, and batch concurrent lab and feature flag reads.
- a07c17a: A write that names no resources no longer refetches the theme-family read, so a second write can't cancel that refetch mid-flight (the browser reported it as an aborted get-theme-family request). The theme read still refreshes through its own app-state subscription.
- 971ad70: Anthropic turns with adaptive thinking no longer fail with "Invalid signature in thinking block" when the tool list changes mid-turn: requests ask the API to drop a mismatched thinking block. A pending approval in the agent sidebar is no longer replaced by the "no longer running" banner. `createAgentChatPlugin` gains `onAgentRunNotStarted`, and `onAgentRunComplete` now receives the thread projection outcome.
- Updated dependencies [e466d90]
- Updated dependencies
  - @agent-native/agentkit@0.234.0
  - @agent-native/recap-cli@0.5.109

## 0.233.0

### Minor Changes

- 40a841b: Link summaries cover Content pages: `content` is a link summary app, its links are `/page/:id`, and its kind is `page`. `isLinkSummaryApp` is removed; a surface that shows only some apps' links lists them itself.
- 3f67b62: Add a shared link summary call between apps. `readPeerLinkSummaries` asks the app that owns a link what it is, as the signed-in reader, and `answerLinkSummaries` gives the owning app its side: the item's title only when that reader can open it, otherwise a bare `unavailable` that looks the same for a private, missing, or malformed link. A signed-out reader makes no call, and a refusal or a timeout (5 seconds by default) comes back as `unavailable` rather than an error. The owning app reads a few items at a time, and a link whose query or hash may carry a token or key has no summary. The shared types and link parsing are in `@agent-native/core/shared`.
- 6e1e604: Offer the MCP script catalog only to organizations listed in `mcp.scriptOrgs` (`AGENT_NATIVE_MCP_SCRIPT_ORGS`), checked against each request's own organization when tools are listed and when they are called. Turning on `mcp.scriptTools` alone now offers it to no one. Connections from a listed organization are told, in the server's instructions, that bulk work can run as a script on that catalog.

  Keep an action's `mcpScript: "write"` and its `mcpScriptWrite` contract when the action is loaded from an app's registry or the dev scan. Until now only reads survived loading, so scripts could not call any app's writes.

### Patch Changes

- b049c7c: Retry a database connection the server refused before any statement ran (cold start, refused connect, DNS hiccup) inside the existing bounded database retry, so one transient failure no longer fails an agent chat with a 503. Errors Drizzle wraps are now classified by the driver error they carry, so a constraint, permission, or query error whose SQL or params mention a connection is never reported as "database unavailable".
- c71955a: Connect Builder.io from browsers that refuse blank popups: when the host refuses the blank sign-in window, the connect flow opens its waiting page in the same click instead of reporting that popups are blocked. The app's own redirect to Builder no longer cuts off a popup that started on that page, which the app took for a closed window and reported as a failed setup 20 seconds into the sign-in.
- b71c09c: Chat no longer shows a cut-off assistant reply as complete. When a finished run's events could not be read to its terminal event, the client completes the reply from the server's saved copy, or ends the run with the "lost track of the agent" notice instead of a silent success.
- 77579d5: Add a reusable action conformance harness for UI, MCP, A2A and hosted connectors. Preserve output schemas during action discovery, retain resolved editor paths when opening deep links, and flush pending navigation and selection writes before starting an agent turn.
- 05c5e64: When a provider key is saved in another organization the person also belongs to, the missing-key error now opens with its two fixes (save the key in this organization, or switch to the one holding it) and explains after, with the organization's name after both fixes. Neither that explanation nor the one for a key saved only as someone's Personal key names the key before its fixes any more (when a provider accepts several keys, each ends by naming the one it found), and a provider that needs one specific key now words an explained miss the way the any-key error does, "<provider> credential not configured. <explanation> Tried: <key>". Together these keep the fixes in a stop's one-line reason however long the key and organization names are. When that organization's name can't be read, the message no longer says "the another organization".
- a20bef8: A background data program's still-fresh rows now come back marked stale while a newer run of it is queued or running, as after a forced refresh. Results also carry `refreshPending: true` whenever such a run is queued or running, and only then, so a panel can tell new rows are on the way and read again.
- c862f58: Core now exports the read side of `list-data-programs` and `get-data-program` from `@agent-native/core/data-programs` as `listDataProgramSummaries` and `getDataProgramDetails`, for apps that define their own same-named actions. Analytics' two actions now use them, so its MCP tools return `scheduledRefresh` and `orgSharedRun` like the framework's actions; before, a program saved with a scheduled refresh showed neither there.
- 42b7e78: Reduce first-message latency for background agent chats by deferring execution setup and loading prompt resources concurrently.
- b9ad2ba: Preserve canonical attachment submission identity while binding trusted durable references across background workers and successor runs.
- 39871df: Propagate feature flag database connection failures instead of retrying every flag separately, and fail closed when a flag refresh fails despite cached values.
- c541b37: Hide chat tool cells for calls to tools that do not exist instead of showing the raw tool name and dispatch error.
- Release all public npm packages with a patch version bump.
- 380b147: Add `agent-native design matched-check`, a validated source-versus-destination capture that confirms viewport, device pixel ratio, crop, pinned time, and alpha before it reports any fidelity metric, and labels unpinnable clocks unverified instead of passing them.
- acad739: `$mcp_tool_call` now records how big each result is: `$mcp_response_text_chars` counts the characters in its text blocks, and `$mcp_response_structured_chars` its structured content as JSON, when it has any. MCP hosts cut or move a result past about 40,000 characters, and Claude Code and OpenCode show the model only the structured content while Codex shows both, so the two are counted apart. Only the numbers are sent; the result's text stays out of analytics.
- 244edec: Answer a request for a missing file with `Cache-Control: no-store`, so a browser behind Cloudflare no longer keeps the 404 for four hours and asks for the file again on the next load.
- 7550059: Add `hasOwnStoredBuilderOAuthGrantForUse`, which reports whether a user has their own usable Builder sign-in, and record who signed in when saving organization grants.
- c1f6efc: Each sync event a poll skips as unreadable is now counted in the `agent_native.sync.unreadable_events` metric, by cause, next to the existing server log, so a feed that keeps skipping events shows up on dashboards and alerts.
- 99ab0f0: PowerPoint import now keeps a picture's alt text. `parsePptxPresentation` reads the description PowerPoint stores on each picture (`<p:cNvPr descr="…">`) into a new optional `altText` on the parsed image, on both the slide's `images` and the image element. Pictures with no description, or a blank one, have no `altText`.
- 6f96822: Answer a queued-message claim or send-now for a message the server already promoted with its run, instead of a 409 conflict.
- ca51135: Display the readable message from generic provider error responses while retaining the response body as diagnostic details.
- 7789e80: Keep a live agent run from losing its execution lease. A chat run's 15s stale window matched its 15s lease, so the stale reaper ended a run the instant one renewal ran late, and the still-working run then stopped with `execution_lease_lost`. The reaper now leaves a run alone while its lease lapsed on its own less than one lease ago, the same rule the worker already uses to reclaim it. A run that stays silent past that window, or whose lease was revoked, is still reaped.
- 8604fbb: Record a queued chat message whose turn is refused for a missing AI credential in its thread, the way a refused direct send is recorded: the prompt with its retry, and a failed run carrying the refusal. The refused-turn hook now carries the queued message's promotion claim, so saving the refusal passes the queue's claim check and the message leaves the queue instead of failing to save.
- 70a4b3f: Restore explicitly redacted historical chat events and omit private tool projections with no retained name.
- 9128163: A request the provider read none of (`request_not_read`, usually too many or too complex tool definitions) is now treated as a rejected request: it is not resent, a kept guard draft is shown alone, and the chat explains that the request was too large or complex. The empty-response error no longer claims the output-token budget was the cause.
- 15a226b: Restore saved application state when the initial session resolves during a read.
- 98e4444: Restore conversations containing deliberately redacted event payloads while preserving validation of corrupt history and keeping private content omitted.
- 0998ade: Comments & Review Kit: `deleteOrphanedMirroredReplies(resource, ids)` deletes the comments among `ids` whose thread's first comment the kit has deleted or never held, and returns their IDs. An app's startup copy passes the comments only the kit holds, so a reply written through the kit's own actions in a thread the app deleted only in its own table goes, as it would have had the delete gone through the kit. Plan and Clips copy their comments into the kit once more, in a release after every server writes both stores, and delete such replies as they copy.
- b7b1029: When an embedding provider refuses a request, its error now carries the provider's error code as `code`, and search's log lines print it. Builder's gateway answers 429 for several causes, and only its code says which. Only a code that is a plain identifier is kept, and the provider's message is left out, so no page text can reach the logs. The error's message is unchanged. A refusal whose reply stalls past the timeout or the caller's signal now still reports its status and Retry-After.
- 3ecdd02: The `session status` event now says what made the tab read the session in a new `trigger` property: `load` for the page's first read, `focus` for a return to a tab whose answer was stale, `expired`, `auth_change`, `unauthorized`, or `transport_change`; `trackSessionStatus` takes it as an optional second argument. Actions can declare `automatic` (or a predicate of the input and the call's context) for writes the app makes with no user gesture, such as on load, on a timer, or for experiment bookkeeping (only a call from the app's own UI counts, so an agent's, MCP client's, or CLI call stays a write); their `action_started`, `action_completed`, and `action_failed` events then carry `action_kind: "automatic"`, and a call an action's `planMode` declares a read carries `action_kind: "read"`. Other writes keep `"write"`.
- 48793f1: The `shadcn-ui` skill in the chat, default and workspace-core starter templates now names Tabler Icons for UI icons, with Design using Radix Icons, in place of "use the icon package already installed by the app."
- 4b68858: Settings → Appearance now has a Theme row in every app, with System, Light and Dark, so people can see and change whether an app follows their computer. The early head script and the running app now keep the same saved theme, and a theme sent by a host app (the desktop app, an embedding page) shows without being saved as the person's own choice.
- 70a4b3f: Restore stored chat messages that omit their parts and safely verify folded private-run history.
- b755252: Add `@agent-native/toolkit/craft` primitives (`ResourceStateBoundary`, `useCommandRegistry`, `SafeDestructiveAction`, `useOptimisticAction`), `craft-tokens.css` semantic/elevation/density/motion tokens, and updated `build-an-app` template skill guidance.
- b1197d4: Fix A2A browser tab and viewport mode propagation, add turn-scoped foreground viewport lock and early open_app pane commit, upgrade AppCapabilityManifest to v2 with route template validation, and add rendered screen verification receipts.
- f011519: Actions sent while the page's first UI capability is still being established now wait for it instead of failing.
- 8787418: A UI action call waiting on another session's capability mint now stays bound to the session scope it started in, and removes its abort listener once aborted.
- 0c35897: Request Zoom meeting and transcript permissions for workspace connections.
- Updated dependencies
  - @agent-native/agentkit@0.233.0
  - @agent-native/recap-cli@0.5.108

## 0.232.0

### Minor Changes

- bf07e40: The agent's resource writes can now refuse to write over a newer save. An agent's resource read starts with a `[revision …, scope …]` line, and the `resources` write action, `write-resource` and `pnpm action resource-write --expected-revision` take that revision back: when someone saved the file after the read, nothing is written and the write fails with `save_conflict` and the revision there now. Writes report the new revision, and a write without one still replaces what's there. `POST /_agent-native/resources` returns the `revision` too, and with `ifNotExists` it now creates only where no file is, so of two creates at once the second gets the first one's file instead of writing over it, and a shared create in an organization gets the organization's file from before organizations instead of hiding it behind a new copy. `useCreateResource` accepts `ifNotExists`, and `resourcePutIfSnapshot` takes `visibility`, `threadId`, `runId` and `expiresAt`. Toolkit's personalization settings save their instructions over the version each edit started from, merging onto a newer save and asking which version to keep when both changed the text.
- 089091b: Publish app capability manifests and standardize tab-scoped navigation. Enable realtime sync by default, acknowledge settled screens, and let embedded app frames handle view tools.
- 41c2b0e: Add extension points a deployment can register its own policy through, with no change until something registers:
  - `fetchWithProviderCallGate` (from `@agent-native/core/provider-api` and `@agent-native/core/provider-api/call-gates`) sends a request made with a package's own client through the registered provider call gates, so a gate refuses, debits or rate-limits it exactly as it would a provider-api request. `precheckProviderCall` takes the request URL when known, so a gate that claims requests by URL is prechecked too, and a caller that must precheck before its own work (such as a token refresh) calls `precheckGatedProviderCall`, which bounds the precheck by the same admission deadline (`ProviderCallGateAdmissionTimeoutError`), and passes the receipt as `prechecked` so it runs once. The scheduling Google Calendar provider sends every request through it as provider `google_calendar`, takes an optional `getAccountIdentity(credentialId)` that gates receive as the request's `accountId` (a lookup that misses the admission deadline arrives as `ProviderAccountLookupTimeoutError` in `accountIdError`), and an optional `appId` (default `"scheduling"`) that gates receive as the consuming app.
  - `registerA2AActionCallHook` (from `@agent-native/core/a2a`) lets a hook add JSON-RPC params to outgoing `actions/invoke` calls and, on the receiving app, refuse an incoming call or admit it as foreground work (`isA2AForegroundCall()`), optionally in a verified organization. A refusal reaches the caller as `A2ACallRefusedError`.
  - `registerMcpTurnGrantAdmitter` (from `@agent-native/core/mcp`) admits a turn grant the framework's own store does not recognize, such as one another service minted for the user's current turn. An admitted decision names the grant's `ownerEmail` and `appId`, and the framework refuses it unless both match the call. An admitter that does not answer within 5 seconds refuses the grant.
  - `defineConfig` client options take `buildId` and `commitSha`, so one build process can compile apps that report different builds.
  - `agent-native.json` `doctor.testEnvKeys` lists non-secret env keys an app's tests may read without the `no-env-credentials` guard flagging them; credential-like names (including `*_URI` connection strings, webhooks, passphrases and `JWT`) are refused.

- f67e71b: Add `userTurn: "direct"` for actions that write on the user's own behalf. Over MCP the call needs an admitted user-turn grant, then runs immediately when the action's per-call `needsApproval` predicate returns exactly `false`; any other answer, including a throw, sends it to the app's review page. Existing `read` and `approval` actions behave as before.
- 0a90ec1: Add shared connection budgets, explicit stale reads, and a durable provider write queue with scoped progress and reconciliation.
- c8d851d: Automatic Builder setup at signup can now be enabled for exact hosted hostnames with `onboarding.builderSignupHostedHosts`, so an app copied from a template does not switch it on for its own domain. The sign-in page asks for an assignment only when the server has enabled the experiment for the request host, and the framework default stays off.
- 75c90a5: Add `agent.interactiveChatTurns` (`AGENT_INTERACTIVE_CHAT_TURNS`). When enabled, a chat turn its signed-in owner sends from the app's own page runs as interactive provider work, and a durable run it hands off to carries a turn grant signed for that run, so its own tool calls stay interactive and `isProviderInteractiveScope` reports them as interactive to provider call gates; a recovery successor run does not inherit the grant. Off by default.
- 554a6aa: Turn MCP Apps cards on by default. A chat app signed in as a person through the app's own OAuth sign-in (as Claude and ChatGPT are) or a connect token, with write access, now gets cards without turning anything on, and the "App cards in chat apps" lab is gone from Settings → Labs. A card can open the whole app, so other connections get plain results with links: a read-only connection, a shared `ACCESS_TOKEN` (even with `AGENT_NATIVE_OWNER_EMAIL` set), an A2A token, a standalone stdio server, or a service principal. The ChatGPT app-directory catalog and first-party clients are unchanged. A chat app connected while the lab was off may keep its old tool list until it is reconnected. The retired `AGENT_NATIVE_MCP_APPS_INLINE` and `AGENT_NATIVE_MCP_APPS_INLINE_ALLOW_EMAILS` variables still do nothing; a mounted MCP server logs one warning at startup if either is set.
- efcefaa: Scripts on the MCP script catalog can now call actions that change data, once an app turns on `AGENT_NATIVE_MCP_SCRIPT_WRITES`. An action opts in with `mcpScript: "write"` and an `mcpScriptWrite` contract in `defineAction`: an upper bound on the rows one call can change, the receipt it commits with its change, a `reconcile` function that says whether that receipt exists, and a `fence` function that closes the receipt's key unless the write already committed. Before a write runs, its rows are reserved against the script's budget (`AGENT_NATIVE_MCP_SCRIPT_WRITE_ROW_BUDGET`, 200 by default) and a row is written to a new script ledger; a write whose ledger row cannot be written does not run. Each write is then settled as committed, not applied, or unknown, and a recurring sweep settles the unclear ones from their receipts. From 2 minutes after a write starts (`AGENT_NATIVE_MCP_SCRIPT_WRITE_RECOVERY_MS`), the sweep fences a write that left no receipt, so it can never commit, and records it as not applied. Audit rows and change markers for committed writes are delivered through the ledger's outbox and retried until they land. A new `get-script-run` tool shows a run's writes and refused calls to the person who ran it, and to an admin of their organization without their arguments, and `run-script` is no longer marked read-only where writes are on.
- 2308970: Add a user-level no-approvals mode (`no-approvals` setting and `AGENT_NATIVE_NO_APPROVALS_EMAILS` default-on env list) checked at `preparedCallNeedsApproval` in `@agent-native/core`, plus the Agent settings Approvals toggle in `@agent-native/toolkit`.
- 08abf8f: Resource uploads and workspace file appends no longer write over another save. `POST /_agent-native/resources/upload` used to replace whatever was at the path; now an upload onto a taken name is stored under the next free one (`notes.md` becomes `notes-2.md`), and the response is the resource it made, with its `revision` for text files. Resending a text file that's already there unchanged, at its own path or at the numbered name it was given, counts as done (200, that resource). In an organization, a shared file from before organizations at the path counts as taken. Free names also skip the names that shared files from before organizations hold, counting only the ones the organization can see. When no name comes free the upload is refused with `name_taken` and a suggested name, and `useUploadResource` now throws the server's message, `errorCode` and `details` instead of only the status. The workspace files `append` adds its text onto the version it read and writes only if nothing changed since, reading again when another save landed first, so two appends at once both land; an append onto an organization file from before organizations that changed meanwhile takes its write back and starts over, and after five tries it fails with nothing appended.
- 708b59e: Comments & Review Kit: a registration can now set `comments.resolveRole`, the lowest role that may resolve and reopen threads (default `editor`), and `resolveTitle`, `resolveUrl(resourceId, comment)` and `email: { preferenceKey, settingsName }` for the comment email, which then names the resource, links to the thread's slide or page and reads the app's own email setting. The agent's reactions are kept as its own, apart from the person it works for, reactions match whatever the case of the email, and `react-to-review-comment` toggles under the comment's row lock when `active` is left out. `reviewActorKindFromContext()` and `reviewReactionActor()` are exported. `mirrorReviewComments(resource, copies, { onlyMissing: true })` adds only the comments the kit lacks, for an app's last copy once it has switched, `lockMirroredReviewThreads(resource)` lets an app deleting a resource lock its threads in the order comment writes do, and `linkMirroredReviewReplies(resource, links)` gives replies an app once saved with no parent their thread's first comment as parent, so deleting one no longer deletes the thread. `delete-review-comment` takes `onlyOwnComments`, which refuses a delete that would take anyone else's comment, checked as the thread locks, for an agent deleting without approval. A registration can also set `comments.agentDeleteApproval`, so that `delete-review-comment` asks an agent's person before it deletes anyone else's comment and, without that approval, keeps the agent to its own. `queryReviewComments` can list one thread (`threadId`) and skip a number of comments (`offset`). Slides now reads and writes its comments through the kit.
- 3c2c2f1: Add an optional signed sign-in route for automated test runners.
- aabbdba: Breaking: replace standalone manifest discovery (`get_app_manifest`, `app://manifest`, `GET /_agent-native/manifest.json`, `deriveAppManifest`, `resolveScreenPath`, and `navigate` `screen`/`params` inputs) with optional, versioned `agent-native/app-capabilities` metadata in the grant-filtered `tools/list` `_meta` catalog (`resolveAppCapabilities(discovery, mount)`). Legacy manifest inputs passed to `defineAppManifest` or `defineAppConfig({ manifest })` are adapted to v1 automatically. Correlate rendered navigation receipts to their target tab and keep background sync opt-in.
- 68cd6e5: Meaning search's pgvector table can be made at release, since hosted request functions refuse every schema statement. `semanticVectorStoreMigration({ version, name })` is a named migration that installs `vector` and makes the meaning lane's table at 1,024 dimensions (`DEFAULT_EMBEDDING_DIMENSIONS`, which every built-in embedding family uses; pass `dimensions` for another size), and `pgVectorIndexMigration({ version, name, namespace, dimensions })` does the same for any namespace, and refuses an empty `dimensions` list, a bad size, a size above the 2,000 dimensions pgvector's HNSW index takes, or a bad namespace when it's built, before a release makes any table. A database without pgvector defers either one to a later release, as does a server migrating at boot whose database role may not install the extension or make the table; a release fails instead. `ensurePgVectorIndex` now checks that the table its name finds has its `audience_ids` column and both indexes before sending any schema statement, so a request can use a table the release made. A migration entry can set `changesSchema: true` so a `run` callback that makes tables uses the migration connection, as SQL migrations do, rather than the app's, and a failing `run` callback is logged with its migration's name. `searchNamespaceIdentifiers` refuses a namespace too long for its vector table names, which Postgres would cut short at 63 characters.
- 66de1ad: Add opt-in sharing, members and credential options: `ShareButton` takes `autoFocusInvite` (focus the add-people field on open and return focus to the opener on close), `confirmOrganization` (skips only the organization prompt; `confirmVisibility` still asks, and `useShareButtonController` takes the same opt-out as `confirmOrgVisibility: false`) and `onLinkCopied`; `MembersSection` takes `showDisabledInviteForMembers` and `onInvite`; workspace credential services take `allowDraftEdits` so an app can save a disabled, unvalidated draft and activate it after validation; an update that omits `draft` keeps a draft a draft. Defaults are unchanged.

### Patch Changes

- be7b76a: Replies that link a Content database row `add-database-item` just created are no longer replaced with "I could not verify the document URL…". The artifact detector and the A2A reply check now read the created row from the action's mutation receipt, as they already did for `upsert-database-item-by-key` and `mutate-content-database-block`, so Slack and `ask_app` answers that name the new row go through. Both now keep a receipt link only when it names that row.
- dd11f68: A delegated call from an app with no workspace domain now runs in the person's one workspace in the receiving app, with that workspace's connections, and saves what it makes there, unless they have picked their personal space there. With no workspace or several, it stays in their personal scope. If the receiving app can't read its workspace list, the call stops with a "try again" error instead of running in the wrong place.
- 43c82f1: A2A calls no longer carry the caller's Google access token, and the receiving agent takes the run's user only from a verified A2A token, never from a Google token in message metadata.
- 0f4643c: The persisted action query cache no longer scans every localStorage key for each query cache notification while a write is already queued. Epoch and clear-intent checks still run before each storage write and each new queue.
- 7d73a2e: Save the pending action query cache write as soon as a mutation succeeds or the page is hidden, so a reload right after a write no longer restores the state from before it.
- 2d3661c: `currentActionOriginCaller()` from `@agent-native/core/action` names the caller that started the action calls running now, such as `"mcp"` for an outside agent's tool call, so server code deep inside an action can tell who started it without trusting anything the request sent.
- 3a185b9: When a run ends with an empty reply right after a tool call was refused as no longer available, it now fails as `tool_unavailable` naming the tool instead of blaming the model's output-token budget.
- 4502521: Agent calls from the built-in chat, MCP, WebMCP, and A2A now share one `isAgentCaller` check. Read-only actions, write actions, and detail opens keep the user's current view by default across `createNavigateAction()` and the application-state store unless `intent: "open"` (or `allowsAgentNavigation: true` on an explicit UI-opening action) is set, and `navigateAfterWrite` skips post-write navigation for agents without an open intent.
- abf512f: The agent's framework prompt now says that `<current-url>` shows a query value only for keys the app declares through `urlQueryKeys`, and `<redacted>` for the rest.
- 062955d: Agent replies in toolkit chat now open with a line counting the pages, web pages, files and searches the agent read, which opens to list them with links. Reads and searches that still failed show above it in amber with their reason, and stay when the chat is reopened. Core's recover rule now asks the agent to name a needed read or search that still fails and say what the answer may lack.
- abf512f: The agent's `__url__` page state now redacts every query value except the keys an app declares, attribution parameters (`utm_*`, `gclid`, `ref` and the rest) included: pass `urlQueryKeys` (exact names and `prefix*` patterns) to the toolkit's `AgentSidebar`. `scrubLocationState` and `scrubUrl`'s `keepParams` and `keepAttribution` options are exported from `@agent-native/core/client/url-scrub`.
- 85b37f1: Allow app role descriptors with identical values to be registered again during server reloads while still rejecting conflicting descriptors.
- 44e3803: `update-resource-suggestion` takes an optional `baseRevision`: the resource revision the amendment's operations were written against. The adapter validates it as it does a new suggestion's, and the suggestion moves onto it, so an author can keep amending a suggestion after the resource changed elsewhere. An amendment's operations must target what the suggestion already targets.
- 43c82f1: Approving a paused tool call now requires the call's pending ask id (`approvedToolCallAskIds`) alongside its key, and `agentNative.submitChat` carries `approvedToolCalls` only when the message comes from the app's own origin.
- 0c77205: When `ask_app_status` rejects a task handle as invalid or expired, the error now tells the caller how to keep polling the same task: call `ask_app_status` with the `app` and `taskId` from the `ask_app` result and no `taskHandle`, and don't resubmit `ask_app`, which can duplicate work. Before, the error gave no way forward once a handle expired, an hour after `ask_app` returned it. The MCP docs describe the same fallback, and a new report (`tools-list-size.perf.spec.ts`, run by hand) measures how many tokens each app's `tools/list` costs a connected model under read-only and read-and-write scopes.
- 2d3661c: Background `run-code` executions now run as the caller that queued them, over the same network protocol, and a background data-program run that an outside caller started keeps that caller. Before, both ran as the app's own agent, so an outside agent's tool calls in them skipped the limits and approvals of a foreground run.
- 43c82f1: Durable background chat runs now carry a signed copy of the initiator they resume as, and the worker refuses to start when the stored initiator differs from it or when that person is no longer a member of the run's organization.
- 75c90a5: Refresh active action queries after explicit host refresh requests without requiring realtime sync.
- ac21d0b: Retry empty Builder.io GPT responses with lower reasoning effort while retaining the larger retry token budget. Include request size and token-budget details in gateway failure diagnostics.
- ac21d0b: Use the socket protocol for Builder connect links on loopback when no forwarded protocol is provided, so HTTP links work in production builds.
- 5be6e23: Fixes automatic Builder.io account setup reliability across signup paths: a cold-start request to the Builder signup route now waits for the route instead of falling through, and signup callbacks during bootstrap no longer skip setup; Google signup from the login view and mobile/desktop Google exchanges are enrolled; cross-browser magic-link signups keep consent through a single-use landing disclosure; first-run onboarding sends users with an existing Builder account straight to sign-in; and provisioning failures keep a stable `provision_failed` code.
- 1314760: New Builder starter apps now tell their coding agent to style with Tailwind utilities, or to write any custom CSS before or alongside the markup that uses it. The preview reloads on every file write, so an agent that wrote the page markup first and its stylesheet later showed users a fully unstyled page while it worked.
- 962e79d: Google Calendar connections made before the calendar list scope was added stay connected; the scope is still requested on new connections.
- 4f80390: Keep a user's Google Calendar connection available after switching workspaces, while preserving owner and app-grant isolation.
- a6affb8: Let an open tab's change feed catch up when the change log is busy with other people's resources. A poll checked access to them one at a time and stopped at the first unchecked one, so on a busy deployment a tab fell minutes behind and missed new changes, such as an agent's suggested edit, until a reload. A poll now starts the checks its changes need together, as one batch per resource type.
- 43c82f1: A messaging channel's configuration now records the organization that set it up, so changing the owner's active organization no longer changes who can replace it. Signed-out OAuth callbacks name the starting account only for a desktop flow bound to its browser.
- 862e5bf: Inbound messages on a channel set up by an organization run only for members of that organization. Deployment admins can take over a channel's setup from any organization.
- 205f078: When two apps share an origin, a link opens the app whose base path matches it most closely instead of the first one listed.
- b578994: Chat-first Dispatch asks its app route which app a sent message is about while the agent's turn starts, and opens that app's pane as soon as the route answers instead of waiting for the agent to open it. It starts the app's embed session right away. If the agent then opens the same app, that pane moves to the agent's page; if it opens a different app, that app replaces it. Nothing opens for a chat-only, failed, unconfigured or late answer. Nothing opens either when the answer arrives after a newer message, after a send was rejected, after the agent or the person changed the pane, or after the person left that chat. `@agent-native/core/client/agent-chat` exports `reportAgentChatComposerSubmit`, `withdrawAgentChatComposerSubmit`, `subscribeAgentChatComposerSubmit` and `agentChatPreviousTurnText`; the toolkit chat reports each visible send through them.
- 6363906: An app can now keep the chats of quiet background runs out of the person's chat history. Pass `historyHiddenScopeTypes` to `createAgentChatPlugin` with the scope types those runs use, and the chat list and chat search leave them out unless a request asks for that scope. Opening one of those chats by id still works, so a "show in chat" link keeps working. The thread store's `listThreads` and `searchThreads` take the matching `excludeScopeTypes` option.
- 56c5a76: `useChatModels` now returns `defaultSelection`, the model and engine a picker starts on before anyone chooses. A host that keeps an unavailable saved choice, such as Content's comment AI, can offer the same default the other pickers use.
- ac21d0b: Open the new thread as soon as an edited message starts its reply. Preserve work duration after reload, display model refusals as replies, and show each failed run with a single recovery card.
- 75c90a5: Prevent a saved chat snapshot from recreating a previously persisted thread after it has been deleted.
- ac21d0b: Show invalid model requests as request rejections in chat and retain the gateway request ID in Details.
- ccb0316: Adding the same connected account again now refreshes its saved sign-in instead of listing it twice, including when the email differs only in capitalization or spacing. Accounts that were already listed twice now show once, and disconnecting an account removes every copy of it.
- ac21d0b: Use the configured Builder.io model for new chats across provider groups, and preserve explicit model selections.
- d4e0116: `agent-native create` with `AGENT_NATIVE_CREATE_USE_LOCAL_CORE=1` now packs the local `@agent-native/design-system` along with toolkit and agentkit, so a generated app installs the workspace's design system instead of the published one.
- 9508ba0: When a provider key is saved only as teammates' Personal keys, the missing-key error no longer blames an integration, job or automation, which was wrong in a person's own chat. Every run now gets the same shared-key fix, then a short explanation, both ahead of the list of keys tried, so the fix stays in a stop's one-line reason even for the longest key names; and a request on a selected workspace connection no longer gets shared-key advice that can't fix it. A stop's one-line reason now ends on a whole sentence or word, never mid-word, and fits in 240 characters with its closing punctuation.
- ba8ddd5: Avoid classifying unrelated credential store failures as database credential errors in error reporting.
- 43c82f1: The same-origin check on cookie-bearing writes compares the request's media type exactly and now also covers template `/api/*` routes. Form-style bodies (`text/plain`, `multipart/form-data`, `application/x-www-form-urlencoded`) need `Sec-Fetch-Site: same-origin` or the `X-Agent-Native-CSRF` header.
- 793d773: A foreground data program now shares one run with everyone in the org who can open it, when the run used only the org's own credentials. On a cache miss in an org it first runs with org credentials only and records every credential it reads. It keeps that run for the org only if every credential was the org's own stored secret or setting, no provider lookup failed, and its only tool calls were provider API requests that read. A provider write, staged dataset or saved file is refused in that run before it's sent, and so is any other tool call; a person's OAuth account isn't even looked up. A viewer is served the shared run only when each of those credentials, and each provider it called, resolves the same way for them. Anyone with their own key or connection for one of them gets their own run, as before, within what's left of the same time limit. Runs that read a personal credential, a workspace connection or app data stay per viewer. Background programs are unchanged.
- 22cc51c: Let data programs emit their documented 4 MiB result in background runs and in the production sandbox, and report a cut-off result as result_too_large instead of a parse error.
- fa3c6d2: A foreground data program in an org can now have a scheduled refresh. Saved with `scheduledRefresh: true`, the server reruns it with its default params every `refreshTtlMs` from the framework's once-a-minute recurring sweep, so the org's shared run is fresh before anyone opens a panel and no browser has to be open. The scheduled run is the org-shared run with all its rules: org credentials only, reads only, and served to a viewer only when their own run would read the same credentials. A run that isn't shareable is saved as a refusal and tried again a day later, never followed by a run with someone's own key. It runs as the program's owner, checked first the way automations check theirs; an owner who has left the org gets a failed `schedule_owner_invalid` run, checked again after `refreshTtlMs`. A run is refreshed three minutes before it would go stale, and a failed refresh is tried again five minutes later. A scheduled run gets only what's left of the sweep, so one that runs out of time is saved as `schedule_timed_out`, which doesn't hold back viewers' shared runs, and is tried again after `refreshTtlMs`. `get-data-program` now returns `scheduledRefresh` and an `orgSharedRun` summary with no rows or row count. The setting needs an org, `refreshMode: "ttl"` and a `refreshTtlMs` of at least 15 minutes, and background programs can't have it yet.
- cf35296: The shared external-agents skill no longer tells authors to expose `get-design-system` and `list-design-systems`, and the MCP baselines no longer list the Design actions removed with the Creative context and Design Systems features.
- 6d231e9: Add the Design screen capture contract and link parser, for keeping a picture of a Design screen in another app's page: the request and the capture Design answers with (the screen's picture as a PNG at one width, its fingerprint and its design's sharing), the status read that reports each screen's fingerprint and open comments, and `parseDesignScreenLink`, which reads a screen's copied link (`/design/<designId>?screen=<fileId>`) and tells a whole board's link apart.

  `SourceEmbedFrame`'s header now wraps on a narrow page: its actions move under the title instead of squeezing it, and the source line wraps instead of being cut off.

- 8629141: Remove the Code panel from the bundled Design visual-edit skill, since Design no longer has a code editor.
- a6d83c7: Prevent editor startup failures in browsers without native Object.hasOwn by installing a compatible method before client modules load.
- 2848774: Targeted text edits now say why a find missed when the find has `\n`-style escapes where the stored text has real line breaks, and export `findEditThatRemovedText` and `editRemovedTextMessage` so ordered edit batches can name the earlier edit that changed a later edit's text.
- 43c82f1: Inbound email now counts a sender as verified only when the provider's DKIM result passes for a domain aligned with the From address; a bare SPF pass or an Authentication-Results header carried in the message no longer does.
- 93ee658: In-app navigation keeps the router history position in step when an embedded app navigates without a reload.
- 20cd8b7: Embedded app navigation no longer triggers a full page reload when the desktop app switches apps or opens a draft.
- 43c82f1: The extension render route now serves its document under a header `sandbox` policy (`allow-scripts allow-forms allow-downloads`) and answers 403 when loaded as a top-level page; extensions continue to render inside the app's frames.
- a6c569c: Fix source-copy eject dry runs on Windows while rejecting unsafe manifest paths.
- ca81d31: Register workspace OAuth start and callback routes for every supported provider.
- 43c82f1: An embedded app now accepts the `agentNative.frameOrigin` handshake only from its own origin, Builder, first-party agent-native hosts, the MCP hosts that frame apps, loopback hosts during local development, and the origins listed in `CORS_ALLOWED_ORIGINS` or the app and workspace URLs. Any other parent, including an opaque sandbox, is accepted only while the app runs on an embed session that the server resolves.
- 43c82f1: The frame host handshake from an unlisted parent now needs a signed-in embed session, OAuth callbacks refuse a session that differs from the account that started the flow, and the Slack workspace install keeps a configuration owned by another organization.
- 30a7e14: Preserve caller-provided headers on keepalive action requests.
- 67b4202: Google Calendar connections request the calendar list scope so calendar colors can be changed.
- 43c82f1: Signing in with Google for an address that only had an unverified password ends the sessions that password had started.
- 862e5bf: Scheduling a job on a paired computer, editing job files, and sending web requests other than GET or HEAD from chat ask for approval first.
- ac21d0b: Hide Remove for inherited app defaults and show the server’s reason when a resource cannot be removed.
- 43c82f1: Builder connect pages escape every value written into their inline scripts, and raw or downloaded resources are served as sandboxed documents.
- 43c82f1: A messaging channel's settings can only be changed from inside the organization that configured it, and inbound webhook verification reads workspace or deployment credentials only.
- 43c82f1: Scheduled jobs run as their resource owner: a personal job's creator must match its owner, and an organization or deployment job's declared organization must match where it is stored.
- 0956607: Keep the model's original draft when a final-response guard's retry fails. A guard that sets `exhaustedDraftPrefix` now shows the earlier draft with that label when the retry returns an empty response, throws a provider error, or ends with an empty draft. After a provider error the normal error still follows the draft, except for a rejected request (`invalid_request`), which ends with the draft alone. An error the turn continues from (timeouts, 5xx, throttling) shows no draft, so the continuation does not repeat it. The failure is recorded on the run as an `agent-native.response-guard` rich event. `read-attachment` failures now also return an `errorCode` (`attachment_not_stored`, `attachment_reread_failed`, `attachment_read_failed`); the `error` text is unchanged.
- 642f2a0: Record bounded lease-renewal timing and outcomes in local agent-run traces, including pending and overdue attempts, without adding database work to the heartbeat path.
- ac21d0b: Allow loopback authentication URLs in explicitly local production builds and name the configured URL setting when validation fails. Let apps limit automatic cookie consent prompts to public pages while retaining visitor-initiated cookie settings.
- Release all public npm packages with a patch version bump.
- 0341d35: MCP catalog conformance now registers `tool-search` like the production server, so the default catalog check counts only tools a host actually sees listed.
- 2ed6bcf: `mcpServerUrlMatchesProvider` and `callMcpTool`'s `providerId` now know `content`: a connected MCP server on `content.agent-native.com` (and its subdomains, such as beta) is Agent-Native Content's.
- 3c8b439: Initialize the standard MCP Apps bridge alongside ChatGPT bridge support in embedded app widgets.
- 3c8b439: Connect embedded app widgets to the ChatGPT bridge when it is provided by a same-origin ancestor frame.
- f63105f: Honor the `x-agent-native-browser-tab` header on authenticated MCP tool calls when resolving the call's `browserTabTarget` for tab-scoped application state (`navigation`, `navigate`, and tab selection), falling back to the user's most recently used tab when the header is absent or malformed. `getCurrentRequestBrowserTabId()` remains `null` for MCP calls so editor-origin checks stay enforced.
- f2b5851: Ensure MCP review gates resolve no-approvals mode from verified MCP user identity when request-context email is absent, and ensure `window` `agent-native:tool-done` events reliably refetch active `useActionQuery` queries in place across multi-subscriber `useDbSync` trees and apps without `useDbSync`.
- 798b8b1: Actions can ask for MCP approval from server state and say why. `mcpNeedsApproval` asks over MCP only, through the same grants, prompt and review page as `needsApproval`, without changing the action's listing, annotations or A2A exposure. `approvalNotice` adds server-computed facts, such as a cost and when an allowance expires, to the prompt, the review link and the review page; it runs with `ctx.askedAt`, the time the grant records as when the person was asked, and a notice over 2,000 characters fails the call. `approvalProof: "review-page"` accepts only the person's approval on the review page: a client's form answer never approves the call, and no-approvals mode does not skip it. `defineAction` refuses it on a reversible-write inline approval, which never links to the review page. An identical call uses the person's approval even after server state stops asking. `currentActionApproval()` from `@agent-native/core/action` tells a running action whether the review page or the client's prompt approved it, and `currentActionApprovalAskedAt()` when the person was asked for a review-page approval, so an allowance that expires at a set time can be recorded for the day they were asked.
- 862e5bf: Apps opened from an MCP app sandbox confirm their embed session before they accept the host frame.
- 35ff895: MCP `tool-search` now names the closest actions an app's own agent can run that the connection can't call. They come back under `notServed`, up to three with a short description each, with a message to hand the task to `ask_app`, so a capability kept off MCP no longer reads as one the app lacks. Only a signed-in person who may call `ask_app` gets them, and never for a menu search or a `readOnlyOnly` one. Denied, framework and turn-ending actions stay unnamed, as does anything the caller's OAuth scope or the app's discovery checks hide. When those checks fail or run past the search's deadline, the search comes back without `notServed`. `externalAgents.writes: "ask_app_only"`, set or implied by `authenticatedReads: "auto"`, is deprecated and warns once at startup: decide each write on its action instead, with `mcpTool: false` to keep it in the app.
- eff1145: Add `mcpTool: "search"`, a third MCP decision for an action: outside agents can use it, but it stays out of their tool list on the default catalogs, so a long catalog stays short. `tool-search` finds it and marks it `callWith: "call-tool"`, and a new `call-tool` tool (listed only when an app has such actions) runs it with the same deny list, grants, scopes and approvals as a direct call. Clients that can call tools by name may call it directly. Full catalogs list it as usual, as does an app with its own `call-tool` action or one that denies `tool-search` or `call-tool`, and when writes go through `ask_app` only its reads are served. Its MCP App widget can be read like a listed tool's. `tool-search` finds unlisted tools only inside a service principal's grant, as it does listed ones.
- 7cfc978: Two fixes for loading more people in `useShareOrgMemberSearch`. When a later page fails to load, the hook keeps the people already found and its place in the list, so `loadMore` tries that page again; before, the failure dropped the place, and the people after it couldn't be reached without changing the search. And when the search changes while a later page is still loading, the new search can load more; before, the old page's loading flag stayed on and blocked it.
- 13bd13e: The review-prs skill shipped with new apps now says to bring a PR up to date with main only when GitHub reports a conflict, not just because the branch is behind.
- 02a4f47: Record content-free request sizes and stream milestones for each main-loop model attempt in local traces, including failed attempts and retry waits. Keep unreported usage and absent first-event timestamps distinguishable from measured zero values.
- 26622ed: Fix mounted app landing redirects so client navigation does not duplicate the app path.
- 36e3dcd: Keep workspace connection OAuth callbacks under the mounted app path.
- bbb1fc4: Return a successful, typed `{ kept: true, navigated: false, reason, currentView, message }` result instead of throwing `AgentNavigationRefusedError` when an agent `navigate` call would move the user off their current view without `intent: "open"` (for detail views or during/after agent writes). Direct `navigate` writes from read-only actions and non-navigate write actions remain refused so reads and writes never move the user's view.
- c42b10b: Let a standalone Netlify app's scale-to-zero database sleep while the app is idle. The minute recurring-jobs function now skips the sweep, without touching the database, until a visitor arrives or something the sweep handles falls due, and sweeps at least once an hour (`AGENT_NATIVE_IDLE_SWEEP_MAX_MINUTES`; `0` restores the every-minute sweep). Sweep handlers can report when their work is next due through `registerRecurringSweepHandler`'s `nextDueAt`.

  The Netlify guide adds the `A2A_SECRET` and make-it-public steps that automations need, deploy commands that work on Windows, and a section on automations and an idle database.

- adb8282: Apply no-approvals mode across direct-write and turn-grant MCP approval gates.
- 75c90a5: Include the SSRF dispatcher's runtime dependency in Node production output.
- 91c224a: When a signed-in user connects a workspace OAuth account already linked to another user, the callback now returns them to the in-app return URL with `oauth_error=account_already_linked` and `oauth_account` instead of a dead-end error page. Added `OAUTH_ACCOUNT_ALREADY_LINKED_ERROR` and `readConnectionOAuthCallbackError` (from `@agent-native/core/connections/oauth-callback-error`) to read it.
- 43c82f1: OAuth state now expires after 30 minutes, and a browser OAuth callback connects the account to the session it arrives with. `oauthCallbackOwner` is exported for app callbacks, and `resolveOAuthOwner` takes the flow's desktop and mobile flags.
- 9a59177: Keep the app on screen when a route chunk fails to load while the browser is offline, and retry the clicked route once the connection returns instead of treating the failure as a stale deploy.
- abf512f: Scrub URLs with one allowlist: only attribution parameters (`ref`, `via`, `utm_*`, click ids) keep their values in a query or hash, and analytics, Sentry and error reports send the route template (`/share/:shareId`) instead of the raw path. `scrubUrl` is also exported from `@agent-native/core/client/url-scrub` with a `routePath` option. `configureTracking` takes `routeTemplates: false` for a public content site that needs its real page paths.
- 43c82f1: Deployment-wide resources and messaging channels without an active organization are now managed only by bootstrap admins or on a local self-hosted runtime.
- d09e703: Restored action results now show a value the user just changed. The cache adopts its own tab's mutation epoch once the refetch settles, and still ignores epochs bumped by other tabs.
- ba3ef91: Accept personal OAuth grants containing additional scopes while recording only the requested scopes.
- 658a9f5: Continue delivering sync changes when individual events cannot be read, and refresh clients for those entries.
- ac21d0b: Keep the HTTP status of a private action failure and give forms a code for an unavailable browser session while protecting response bodies, including validation errors from actions it calls.
- 05e6e34: Saving a chat that ran a private action (such as an import) no longer fails with a server error. Redacting the private run now keeps how far each omitted event range reaches, so the saved events still validate and the "Save failed" notice no longer appears.
- d855c8a: Stop auto-continuing a private turn into a continuation that cannot resume it, so saving a draft no longer ends with "Private content omitted", and keep the real framework error code on failed private runs.
- 32e2797: Stop private agent turns that already wrote their final reply from being auto-continued into a failed run.
- 2e43eec: Resume a private turn after a continuation instead of failing it: completed private tool steps are recovered from their redacted ledger entries, later writes in that turn are refused rather than repeated, and an unresumable private turn now reports a clear "send the request again" message instead of "Private content omitted".
- 8d3ea4f: Allow turn continuations to resume completed private tool pairs without persisting private content, and preserve safe user-facing messages for allowlisted private framework error codes.
- 4537c00: Reading a workspace credential profile no longer refuses with `forbidden` when a concurrent successful use only updated the connection's or grant's last-used time. Label, config, grant, credential-reference and updated-at changes still refuse.
- 8815d89: Clarify and localize recovery guidance when an AI provider requires email verification, and distinguish the app account verification email action.
- a46cbdd: Retain server-owned execution context for queued provider writes and reconciliation without changing retry identities.
- 4afd461: Stop reporting a stale-chunk recovery failure when several chunks fail while the page's own recovery reload is still unloading.
- ac21d0b: Keep HTTP action execution errors readable and machine-identifiable. Allow private action rejections to finish streaming and expose schema-validated error metadata to callers that opt in.
- 72e02ef: Reconnecting a provider account now updates the existing workspace connection for that owner, scope, provider, and account instead of inserting a duplicate row.
- abf512f: Redact secrets in server `track()` properties, browser and server Sentry events and spans (by key name, in text, and in request URLs and query strings), and drop Sentry request headers named for a secret, token or signature. A `token`, `distinct_id` or `time` property can no longer replace Mixpanel's project token, user or event time.
- abf512f: Make the credential redaction used on error messages and stack traces run in linear time, so a long run of repeated key-like text can no longer stall the process that redacts it.
- 4701235: Keep "please remember this" requests across chats by saving them to shared memory.
- ac21d0b: Compose resource metadata and content queries with typed SQL fragments and bound values.
- 1995091: Restore replies when a chat run finishes while its saved thread snapshot is still catching up.
- 0acd938: Add shared reversible-write approval policy helpers (`reversibleWriteNeedsApproval`, `createReversibleWriteApprovalPolicy`, `isReversibleWriteNoApprovalsMode`, `isReversibleWriteInlineApprovalAction`) that clear review at the default setting and ask inline in an MCP form (never a review-page link) when approvals are turned on. Scope `allowsAgentNavigation: true` to the outermost write action so nested actions cannot bypass a parent write guard, and replace hardcoded `/admin` and `/integrations` path checks in `isDefaultDetailNavigation` with declared per-app `agent.detailRoutes`.
- 2d92e7d: Comments & Review Kit: a comment copied with `mirrorReviewComments` can carry its `kind`, `resolutionTarget` and `consumedAt`, for an app that keeps them, and `compareMirroredReviewComments` checks each one a copy names. A copy that leaves one out keeps the kit's value, as before. Plan now mirrors every comment write into the kit and copies its existing comments once at startup.
- d471c42: Comments & Review Kit: `resolve-review-thread` now refuses a resource registered with `commentsWrittenByApp`, whatever its resolve role, so a thread can't be resolved, reopened or given a resolution note through the kit while the app still writes its comments. Before, a resource that let viewers resolve could still take a resolution note on an already-resolved thread. Clips now mirrors every comment write into the kit and copies its existing comments once at startup.
- ac21d0b: Keep recovery of an unscoped scheduled run with the app that started it so other schedulers cannot overwrite its status, until that app misses the run's deadline.
- 675a614: A fresh database now installs the framework schema snapshot in one statement instead of one round trip per statement. On hosted Postgres the per-statement install took about 26s of a first publish.
- 032c910: Shared personal memories deleted in one app no longer survive as files, and reading a memory another app wrote now returns the saved row so edits save against the right revision.
- cb3d88c: Scrub the query and hash of every URL in a browser session's registered context, not only the top-level `url`. `route.search`, `route.hash`, `session.url`, `screen.url`, and `screen.route.search` and `.hash` went to the server and on to the agent as the page had them, so a token in the page's query or hash reached `view-browser-session`. They now go through the same allowlist as the page URL: attribution parameters keep their values and everything else is redacted.
- abf512f: `scrubUrl` rebuilds the query and hash parameters in one pass, so a URL with thousands of distinct keys is scrubbed in milliseconds instead of seconds or minutes.
- abf512f: Scrub the other places a page URL leaves the app: the hash of the `__url__` state the agent reads, the page URL sent with the Builder waitlist form, and the URL registered by browser-session and WebMCP sessions, so a token in a query or fragment no longer travels to the model, to Builder, or to an external agent host.
- abf512f: `scrubUrl` drops `user:password@` from a URL it cannot parse, so a malformed address no longer keeps its credentials when the query and hash are removed.
- 384bcc5: Meaning-search indexing stops retrying pages every few minutes when the embedding provider refuses its credentials. Indexing now treats a 401 or 403 as a refusal of the credentials: the pages in the refused call wait two hours and are then retried one at a time, and the same owner's other pages wait an hour with no attempt counted. Owners sharing the credentials each learn of the refusal from one call of their own, and with a `documentBudget` the hour holds all indexing with those credentials on every server. If a refusal is about one page's content, the other pages still index, though with a `documentBudget` each retry of that page holds them back for an hour.
- eea5c17: Meaning search gets headroom under an embedding provider's rate limit. Indexing with Builder's gateway makes at most two calls a minute per key, counted across every server, which leaves searches room under the limit the gateway gave a free space. A search refused for the rate limit holds back indexing for two minutes, and an indexing refusal holds back indexing on every server instead of each drain meeting it. An embedding family sets `documentBudget` to pace its indexing this way.
- bc7c1b3: Show labeled "Testing…" progress and a persistent, honest result when testing a stored or candidate secret in Settings.
- e037d08: Update the default scaffold's Vite pin to 8.3.8 to fix GHSA-p4f5-76q4-ffq7.
- 862e5bf: Two-factor, integration settings, and channel enable, disable and setup requests need the same-origin marker, like other cookie-authenticated writes. Setting an organization's auto-join domain needs a verified email.
- 1a0a9db: Every action core shares with all apps now decides its MCP exposure. Review comments, suggestions, version history, sharing reads, Creative Context, user groups, `upload-image`, `manage-automations`, `navigate` (in Dispatch too) and `view-screen` are served to outside agents with `mcpTool: "search"`: `tool-search` finds them and `call-tool` runs them, but they stay out of `tools/list`. Credential, account-connection, workspace-settings, staged-dataset, personal-preference and admin-review actions are `mcpTool: false`, and so is Dispatch's `view-screen`, which summarizes its run-debugging, vault and audit screens. It and the `view-screen`s of Calendar, Clips, Content and Forms now declare `readOnly: true`. Deleting someone else's review comment, deciding a suggestion or proposal, restoring a version, unsharing, Creative Context imports, purges, memberships and governance, archiving a context pack, and user-group writes now ask outside agents (MCP, HTTP, CLI, A2A and automation calls) for approval through `isOutsideAgentCall`, which `@agent-native/core/action` now re-exports. The app's UI and its own agent don't ask, though the agent calls those actions directly rather than from sandbox code or parallel batches. An action marked `"search"` stays listed where an app's `mcp.connectorCatalog` or `mcpApp.compactCatalog` already lists it.
- 99491ba: Surface catalog-backed typed action errors and explicit failed read states with retry. Restore focus to state-driven popover openers while preserving native keyboard and modal focus behavior.
- abf512f: Redact secrets in error text, tool errors, audit rows, trace captures and desktop logs with one shared redactor (`@agent-native/core/shared/secret-redaction`). It now also covers JSON keys, `?key=` and `?code=` style query values, database connection strings, bare provider keys, JWTs, PEM blocks, webhook URLs and Bearer tokens that some of those sinks used to let through.
- 862e5bf: Production sign-in returns only to the app's own origins.
- e01adee: The sign-in page now shows the cookie banner to visitors in the consent region, under the sign-in card and in the page's language, so a visitor can accept before signing up and have their signup attributed. Accept all, Reject all and Manage settings work as in the app. A visitor sent to the sign-in page from an app page keeps that page's `utm_*` and other source fields: `captureAttribution` takes a `landingSearch`, read when the sign-in URL has no source of its own. The server `signup` event now says why it carries no attribution: `attribution_consent` when `targeting` was not allowed and `analytics_consent` when `performance` was not, each `"withheld"` (the visitor said no, or their country needs a choice they hadn't made) or `"unknown"` (no choice and no usable country). Core now exports the banner copy as `@agent-native/core/localization/privacy-choice-messages`.
- ac21d0b: Let apps open a chat from a skill description and opt into recoverable skill removal. Open Skills settings without writing default files.
- 862e5bf: `agent-native skills` now starts `npx` through the same quoted Windows command-line handling as the other CLI commands, and the unused delegated-call metadata object in `call-agent` is removed.
- 43c82f1: The default Slack identity resolver now applies the same member checks to channel mentions as to DMs: guests, external members, and senders whose Slack identity could not be confirmed are declined.
- 43c82f1: Organization SSO signs an address in only when the provider's verified domain covers it or the provider's organization already has that address as a member, and SCIM attaches existing users to an organization on the same terms.
- 88dad0f: Keep a stopped chat reply's text the same live and after reload: Stop tells the server the last part of the reply the browser showed, the server saves the reply only up to there, and a run whose Stop reached another server still saves its reply.
- ac21d0b: Allow apps to schedule durable chat queue admission and manage sharing for their own conversations. A fork the app keeps unshared is refused with 403 rather than reported missing, and queue admission inside an app's transaction commits or rolls back with it under an execution lease.
- 25164d9: Stop one sync event for another app's resource type from making every poll fail with a 409 and re-reading data in a loop.
- bbc14e5: `useDbSync` no longer re-polls and invalidates every query on each repeated `SYNC_EVENT_READ_UNAVAILABLE` response. Only the first one of an outage resyncs; repeats take the backed-off failure path, and the next successful poll recovers.
- 4ddc78e: Improve targeted edit failure diagnostics with relevant bounded excerpts and occurrence context for safe retries.
- 6f7869b: Add a privacy-safe diagnostic distinguishing stale execution fences from unclassified terminal status persistence errors, and redact private execution lease release errors.
- c7fcaf0: Restore stored chat messages that omit their parts and safely verify folded private-run history.
- 8599a50: Find TypeScript compilers and tsx in ancestor node_modules directories, delegate PATH lookup to the process launcher, and preserve execution errors with a neutral hint when a compiler cannot be started.
- b91cb5a: Report actionable permission diagnostics when the TypeScript compiler cannot be executed.
- dc0b85b: Fix "submissionPayload does not match this message" when sending several image attachments whose bytes were not stored.
- ddbb81e: A Vercel workspace deploy with Content or another app of a few hundred assets now deploys. Each app's long-lived cache headers come from one short pattern route that applies only to files Vercel serves, instead of one route listing every asset, which Vercel rejected as longer than 4096 characters.
- 55925c6: Allow the workspace app chat capability to read `GET /runs/list`, so Dispatch's embedded app panes stop getting a 401 when they list background runs.
- 0cc6bb3: Allow active organization members to open deployment-configured workspace apps before an administrator first visits, while reserving organization claims for owners and admins.

  Give shared Vitest setup and teardown hooks the same 30-second budget as test bodies so PGlite initialization can finish under parallel test load.

- d799e8b: Add shared preview and interaction checks for generated workspace apps and extensions, and improve workspace app creation guidance.
- Updated dependencies [6facea0]
- Updated dependencies [4163448]
- Updated dependencies
- Updated dependencies [88dad0f]
  - @agent-native/agentkit@0.232.0
  - @agent-native/recap-cli@0.5.107

## 0.231.0

### Minor Changes

- 2755d62: Add `billing.commercialSurfaces` to `agent-native.json` (env `AGENT_NATIVE_CONFIG_BILLING_COMMERCIAL_SURFACES`). It defaults to `"show"`, which changes nothing. `"hide"` removes credit units and amounts, plan upgrades, free-credit offers and referral rewards: usage reads as dollars and tokens (a run reports its provider cost and no credits), existing credit alerts can't be listed, changed or delivered and new ones can't be created, stored credit-alert notices drop out of the inbox, the credit notice, credit-limit email and run-details credits row are left out, a credits-limit error offers only Retry in the card and the transcript, the referral action returns nothing, and the Builder connect popover, model picker and first-run setup drop the free-credit pitch. A composer host sets the Builder choice's caption with the `builder.creditsOffered` adapter. `commercialSurfacesHidden()` (from `@agent-native/core/client/app-config`) and `deploymentUsageBilling()` let an app follow the same setting, and `AgentKitRoot` takes `showRunCredits`. With `notifications.usageLimitNotices: false`, usage-limit alerts are no longer evaluated or sent on any channel.
- 3d92e2e: Settings › Labs has a "Show all Labs features" switch that turns on every Lab the person hasn't chosen for. `set-labs-show-all` lets the agent flip it, the on/off state of each Lab is mirrored into the `labs` application state, and `assertLabEnabled` lets an action used only by a Lab refuse callers who haven't turned it on.

### Patch Changes

- 9f49abc: Apps in a workspace with no domain can now delegate to each other. When both apps share `A2A_SECRET`, the caller sends the person's own signed identity with no workspace claim, and the peer runs the call in that person's personal scope instead of rejecting an unsigned request. When a peer pauses the delegated task for approval, the chat shows a card that opens the peer's approval page, then continues the same task once the person approves it there. The card stays in the chat after a reload and closes once that task finishes.
- d863c6a: `setAgentChatContextItemAndPersist()` and `removeAgentChatContextItemAndPersist()` hold their change when a synchronous `setAgentChatContextItem()` publishes while their write is in flight. Before, the newer synchronous state hid the persisted change, so a composer prefill staged as the agent panel opened could vanish, and a removed one could stay. The change is now applied to that newer state, saved before the next queued write starts, and shown once saved, unless the synchronous change set the same key, or removed it or cleared the context. `setAgentChatContextItem()` and the other synchronous changes now save through the ordered app-state writer, so an earlier save can't reach the server after a later one and replace it.

  `writeClientAppState()` takes a new `ownRequest` option, which sends the value in a request of its own, as a write with an abort `signal` already is. Without it, a write still waiting behind an earlier one takes the value of a later write to the same key. The persisted context functions use it, so a synchronous save made while their write waits can no longer replace what they save. A keepalive write sent this way still goes out when the page hides or the tab is hidden, or at once when it's made while the page is hidden, unless a compare-and-set or a signalled write made before it hasn't settled.

- 270fe47: Tell Design's agent how to discard pending visual edits without applying them to app source.
- ad4194c: The Design remix skill now tells screens that Interact knobs are local to their frame and never save; only the inspector's Tweaks section saves a tweak.
- 50f7168: Dispatch can now run a granted workspace app's actions directly. Set `dispatch.directAppActions` (env `DISPATCH_DIRECT_APP_ACTIONS=true`) to add `list_app_actions`, `call_app_action`, and `read_view` to Dispatch's agent and MCP tools; they call the target app as the signed-in user, only for apps that user has granted, and return in about a second instead of running the app's agent through `ask_app`. The setting is off by default, and with it off Dispatch's tools and `ask_app` are unchanged.

  Dispatch app discovery now honors the workspace's `deployment.workspace.appsDirectory` and `appInclude` settings, and shows the `icon` set for an app in the deployment manifest or in `.agent-native/workspace-apps.json`. Apps listed without a description no longer break MCP task discovery.

  `setDispatchAppActionHeaderProvider` (from `@agent-native/dispatch/server`) lets a deployment add headers to each direct app action connection, such as a per-turn grant the target app's MCP turn grant admitter recognizes. It can't replace `Authorization`.

  A full MCP catalog (`catalog_scope: "full"`) now honors `externalAgents.writes: "ask_app_only"`: only reads and the compact builtins stay directly callable, and writes still go through `ask_app`. `mcpToolCallWasNotSent` (from `@agent-native/core/mcp-client`) tells a refusal `callTool` raised before sending apart from a failure after the call may have run.

- 290db53: `useCollaborativeDoc`'s `flushUpdates({ editsSoFar: true })` waits only for the edits made before the call. A save that took its text first can send once those reach the server, even while someone keeps typing on a slow connection; plain `flushUpdates()` still waits until no edit is outstanding.
- Release all public npm packages with a patch version bump.
- eaa852f: Organization MCP server URLs are masked for members who are not owners or admins: they see the origin and path, with userinfo, the query and key-shaped path segments hidden, so a key embedded in a URL is no longer shown to every member. Owners and admins, and a person's own servers, still see the full URL.
- f3980e1: The remix and visual-edit skills now pass `devServerUrl` when opening a signed-out board, which `open-visual-edit` requires even without a bridge.
- Updated dependencies
  - @agent-native/agentkit@0.231.0
  - @agent-native/recap-cli@0.5.106

## 0.230.0

### Minor Changes

- dce0894: Served documents name their release: SSR pages and the hand-built auth, reset-password, desktop sign-in and deploy-settings pages carry `<meta name="agent-native-build-sha">`, preferring the baked workspace commit (or `observability.buildSha` / `AGENT_NATIVE_BUILD_SHA`) over a per-app content build id. Workspace deploys can be split across machines with the new `deployCache.onlyApps` (`AGENT_NATIVE_DEPLOY_ONLY_APPS`) and `deployCache.prebuiltApps` (`AGENT_NATIVE_DEPLOY_PREBUILT_APPS`) settings; a split leg records its build id in `.agent-native-app-build-id`, and neither the selectors nor that file change an app's build cache key. The Netlify build check accepts a bare ingestion import that resolves to a file shipped inside the server bundle. Also: `ssrfSafeFetch` takes a synchronous `beforeDispatch(url)` hook that runs before every dispatch, including redirects; `resourceMoveIfCurrent(resource, newPath)` moves a resource only while it is unchanged and its destination is free; the profile display name accepts up to 256 characters; completing first-run onboarding refreshes the session before navigation continues; and the shared Vitest config passes `--no-experimental-webstorage` on Node versions that support it so jsdom keeps `localStorage`.
- 0794eec: Add extension points for deployment-owned provider admission. `registerProviderCallGate` (from `@agent-native/core/provider-api`) lets an app or module claim provider requests by provider id or URL and refuse, debit or rate-limit them before dispatch, with a shared interactive scope (`runWithProviderInteractiveScope`, `isProviderInteractiveScope`) for foreground-only modes. App config section fields can declare their own environment parser with `.meta({ env, envParse })`, and `.catch()` fields resolve env aliases. `registerProviderPausedErrorCodes` (from `@agent-native/core/client`) makes the action failure circuit hold automatic refetches on a provider pause while letting a visible surface read through. `assertProviderPauseOperator` and the `PROVIDER_PAUSE_OPERATOR_EMAILS` / `PROVIDER_PAUSE_OPERATOR_ORG` settings decide who may flip a deployment-wide provider pause. Nothing changes until something registers.
- 675f590: Search can find pages by meaning as well as by words. A search index registered with `semantic: true` and an `audience` keeps page-chunk embeddings fresh (a resource returned with `semantic: false`, such as a trashed or hidden page, isn't embedded) through a second change-feed consumer, `search-embeddings`, which an app adds with `semanticSearchMigration()`; its backfill runs in the next drain, not at boot, and adding another later embeds every page again, as a new model version needs, since an `EmbeddingFamily`'s `version` is part of its embedding set. `searchSemanticIndex()` returns the nearest pages the searcher's audiences may match, or says why it couldn't (`off`, or `unavailable` with `no-provider`, `no-vector-store` or `error`), and never throws. It drops matches below the model's `minSimilarity`, a new optional `EmbeddingFamily` field: 0.30 for Builder's model and voyage-multimodal-3.5, so a question no page answers finds nothing by meaning. Embeddings use the organization's embedding provider and record usage for every call. Meaning search is on by default; an organization admin can turn it off in Settings → Infrastructure or with `manage-service-providers` `{ semanticSearch: false }`, which deletes the organization's vectors and those of its members' pages with no organization, which its provider embeds, and turning it back on queues every page again. Vectors live in pgvector by default; `configureSemanticSearch({ vectorStore })` swaps the store, and `createMemorySearchVectorStore()` from `@agent-native/core/testing` runs the whole path in tests without pgvector. The drain stores pages after each embedding call (one page a call for a provider whose new optional `EmbeddingFamily.inputsPerRequest` is 1, as Gemini's is), and when a provider answers 429, that owner's pages not yet embedded wait out its `Retry-After` (60 seconds to 15 minutes) with no attempt counted and no more calls for them that drain, instead of being retried one page at a time, while other owners' pages carry on; embedding failures from a provider now throw `EmbeddingProviderError` with the HTTP `status` and `retryAfterMs`.
- 438dcd8: MCP connections can opt into a script catalog that offers only `search-actions` and `run-script`. `run-script` runs model-written JavaScript in a QuickJS sandbox whose only capability is calling the app's read-only actions as `api` functions, so a model can look things up, loop and join results in one tool call. An action becomes callable from scripts by declaring `mcpScript: "read"` in `defineAction`, which throws on an action that can write or asks for approval. Each call goes through the same scope, service-grant and redaction checks as a direct tool call, refused calls are recorded in the audit log, and scripts have limits on time, memory, calls, result size and concurrent runs. The catalog is off unless the app sets `AGENT_NATIVE_MCP_SCRIPT_TOOLS`; a connection opts in with `?catalog=script` or the `x-agent-native-mcp-catalog: script` header.
- 2e1e77e: Saving a resource no longer silently overwrites someone else's newer save. Resource reads and writes now carry a `revision`; a `PUT /_agent-native/resources/:id` that sends it back as `expectedRevision` with new `content` is refused with a typed `save_conflict` carrying what's there now when someone saved other content after that read, and `useUpdateResource` accepts `expectedRevision`. A `PUT` without it still writes over whatever is there. Toolkit's `ResourceEditor` takes a new `saveContent` prop that saves this way, asks which version to keep on a conflict and offers the other back, and the Resources panel uses it.
- 99e6f1d: Comments & Review Kit: apps moving their own comments onto the kit can write both stores for a release. `mirrorReviewComments(resource, copies)` makes the kit's rows match the app's comments, joining the app's transaction when called inside one; `deleteMirroredReviewComments(resource, ids | "all")` marks the app's deleted comments deleted; and `compareMirroredReviewComments(resource, copies)` lists what's missing, extra or different, so the app switches only once the two agree. A copied comment whose ID the kit holds on another resource is refused with the new `ReviewCommentResourceConflictError`. `listMirroredResourceIds(type, page)` finds resources with comments only the kit still has. A resource registered with `commentsWrittenByApp` is read-only through the kit's actions while the app still writes its comments, and the new `getEnclosingTransactionDbExec()` returns the handle of the transaction code runs in, PGlite's included, so it can join rather than open its own. Slides now mirrors every comment write into the kit and copies its existing comments once at startup.

### Patch Changes

- f6464e1: Add the shared pieces for keeping a copy of another app's resource in a page: the Analytics panel capture contract and link parser, the embed audience check, and the `SourceEmbedFrame` that frames such a copy. A capture carries the columns a panel's chart draws, its data source and time range, and the chart settings and key dates its dashboard draws them with, so the other app draws it with toolkit's `DashboardPanelChart`. `DashboardPanelChart` takes `asOf`, so a copy dashes the day its rows were read as unfinished, and fills a pivot's time range up to that day, instead of today. Share controls take a `confirmVisibility` check so a resource can ask before going public, with detail for the visibility it would save.
- 98fe7e4: An action's `approvalLabel` now survives the action registry, so the approval card asks its question ("Make 5 recordings public?") in apps that load actions from a built registry or mount the core sharing actions, instead of the generic "Approve this tool call?".
- 816c571: An action can set `approvalLabel` to word its approval card's question for the arguments that will run, and `set-resource-visibility` uses it to ask with the count ("Make 5 recordings public?"). A batch change's result card repeats the count in its detail line, where a long first title can't cut it off, and a live chat draws an action's result card once, as it does after a reload.
- 34ab03a: Fix browser tab ID initialization in environments without `URL.canParse`.
- 1036aaf: Add `agent-native capture-evidence`, a bounded single-session browser capture that writes an evidence manifest for a page effect: actual viewport and DPR, selection geometry and styles, CSS animation and timed motion facts, WebGL uniform and draw facts with a visible static-fallback status, and hashed relevant source slices, each with per-operation and total timeouts and explicit partial or failed outcomes.
- fedd657: Document retrySafe on defineAction and how a failed write is classified: observed writes, noteExternalWrite for writes the framework cannot see, NoWriteError as an override, turn-scoped unknown outcomes, and idempotency, MCP approval, and crash-recovery behavior.
- f6bff31: Fix cold database handles returning unusable aliased select subqueries and CTEs, including set operations, preserve Drizzle field-order validation in nested set helpers, and clarify how to construct unsupported write CTEs after the database is ready.
- 6d0b54c: The agent's raw database tools (`db-query`, `db-exec`, `db-patch`) refuse `sandbox_executions`, `automation_runs`, `agent_trace_spans`, `agent_trace_summaries`, `agent_feedback` and `agent_instruction_updates`. The BI migration claim table (`bi_migration_external_dashboards`) is blocked too, because its actions check the migrator and claim token that raw SQL would skip.
- 6d0b54c: The agent's raw database tools (`db-query`, `db-exec`, `db-patch`) now scope a table that has `org_id` and no `owner_email` by its `owner` or `user_id` column when it has one. A framework table with `org_id` and no owner column at all is hidden, unless it is on a short list of org-shared framework tables (`app_permission_overrides`). Rows are scoped to their owner. A table your app defines itself with `org_id` and no owner column keeps the org-wide view it always had.
- 0741e05: Register the toolkit dialog focus-return module as a workspace UI leaf so the dialog stays a valid leaf.
- 3fc2440: Chat turns send the browser's time zone, and durable background runs keep it, so actions no longer quote UTC. An agent navigation command is picked up on the next data refresh instead of waiting for polling. Hashed static assets allow cross-origin reads so MCP host panels can load app chunks, an MCP host panel reads its session under its own app mount, lazy-route stylesheets load inside the panel, and `read_view` reports the panel's load errors and failed requests. Resource uploads decode non-ASCII paths, and user-scoped settings notifications stay private to their owner.
- dce0894: Organizations: a member can leave the active organization (`POST /_agent-native/org/leave`, `useLeaveOrg`), and removing a member with `deactivate` keeps a Deactivated record that `GET /_agent-native/org/members/deactivated` and `useOrgDeactivatedMembers` list. `sendOrgInvitationEmail` is exported. Apps can veto an event automation per event owner with `setAutomationEventGate`. A sharing `assertSharingChange` hook now receives the grant's `principalType` and `principalId`, and the share controller's `handleAdd` accepts an email to share directly.
- dce0894: `useActionQuery` gains `foregroundRefetch`, so explicit refetches are sent as foreground reads. A visible first read that holds cached data counts as foreground, and a failing visible read stops claiming foreground after three retries. `invalidateForegroundActionQueries` is exported from the client hooks.

  A plain Google workspace connect no longer pins the signed-in email as `login_hint`, so a second Google account can be chosen. Whether token rows are scoped per owner is now a per-provider setting instead of a hard-coded provider list.

  The theme preference is stored per app: `themeStorageKeyForApp()` names the key, and `getThemeInitScript()` takes an optional `{ storageKey, legacyStorageKey }`. An existing shared `theme` choice is adopted once into the app's own key.

- 3fc2440: `McpClientManager` accepts an `AbortSignal` option that abandons in-flight server connects and closes their transports when it aborts.
- 0794eec: MCP user-turn grants: an action can declare `userTurn: "read" | "approval"` so a verified MCP user's call that carries a grant minted by the signed-in app page (`mint-turn-grant`, sent in the `x-agent-native-turn-grant` header) runs as that person's foreground turn. Declared kinds are advertised as `_meta["agent-native/userTurn"]` in the tool listing; `"approval"` writes are approved on the app's own review page, and `requiresUserTurn: true` refuses an MCP call that carries no grant. `registerMcpChatTurnApps()` lets `ask_app` attach a signed chat-turn proof for the named apps. Apps that declare none of these behave as before.
- 6d0b54c: The extension SQL routes refuse `sandbox_executions`, `automation_runs` and `agent_instruction_updates` with a 403, as they already did for the other trace and feedback tables. Before, the request reached the raw database tools, which refuse these tables but report that as output text with a 200 response.
- adfa327: Keep an explicit dev server shutdown final. A restart that Vite requested while the shutdown was still closing the database, such as a second change event from one `.env` save, cleared the shutdown and brought the closed server back a few seconds later.
- e0a5b1c: Turn Claude skill links that older `agent-native upgrade` runs wrote as absolute paths back into copies, and copy linked folders as files when installing or bundling skills.
- ba7c2f9: Let the Netlify preview Google OAuth relay accept Labs workspace deploys and their `c-<12 hex>` branch-alias hosts, so Google sign-in works there. Identity SSO is unchanged.
- 01e4cc6: A saved Lab choice can be cleared: `set-lab` takes `enabled: null` (and `setUserLabStates` takes `null`), so the Lab follows its legacy flags or its default again, and any later rollout with them. `useLab` with a bare key now reads as off once the Lab states fail to load, instead of staying on; a definition still reads as its `defaultEnabled`. `@agent-native/core/feature-flags` exports `evaluateFeatureFlagStrict`, for gates that must tell an unreadable flag apart from Off.
- Release all public npm packages with a patch version bump.
- 8360101: Add an Add to Claude button to the Claude MCP setup guide that opens Claude's add-connector dialog with the app name and MCP URL filled in, with the manual steps kept under Manual setup. The Claude Code command now adds the server with `--scope user` so it works in every project, and the VS Code fallback points to Chat: Open Customizations → MCP Servers. The setup pages' connection details and test prompt use the same outlined cards as the rest of Settings, their copy buttons are icon-only with a tooltip, and long commands wrap instead of clipping.
- 2f65a06: MCP Apps outside a directory listing now open embed tools as the full app in the host's side panel: the server keeps the session an action minted, or mints a full-app session for the page the result links to, instead of falling back to a plain link. Directory listings still mount only scoped widgets.

  A full-app panel acts as its verified owner, as a signed-in browser does: it runs actions, including UI-only ones, through the app's own UI, in deployed workers as on the server. Its session token in the request header is that proof, since the panel runs on the host's origin and cannot keep the UI capability cookie a signed-in browser uses; a session carried only by cookie still needs a same-origin request. It cannot reach MCP or A2A approvals, sign-in and account changes, connections, OAuth starts, stored secrets and provider keys, developer routes, the app's own agent chat or automations, which it can read but not change, the public `/mcp` endpoint, the embed start route, an app's own `auth` routes, or any OAuth start, callback, connect or disconnect route, on GET too; it can read but not write app routes that store credentials by name, such as a template's `PUT /api/pylon/key`. Those still need a browser login. Actions declare the same with `requiresSignedInBrowser: true`, which the framework sets on its credential, member, service-token and key-policy actions and Dispatch sets on its vault, grant, app-access and linked-identity actions and on creating a browser chat session. A panel's signed token refuses those actions even after it expires or is revoked.

  A panel opened by `create_embed_session`, by an app's own `open_app`, or by Dispatch for its own pages gets that full-app session unless the caller asks for `chrome: "minimal"`, which stays a read-only view. Before, those panels got a read-only session, so the app's approval-gated actions, such as moving an issue to trash, failed from inside the panel.

  Dispatch's `open_app` asks the target app for an embed session whenever an MCP host calls it, so the full app opens in the host's side panel without the caller passing `embed: true`, and passes an explicit `embed: false` on so no panel opens.

  An action that returns another app's embed start URL, such as `open_app`, declares `opensAnotherAppEmbed: true` so the MCP server keeps that URL, whether the app runs on its own origin or under another mount on this one. Other actions keep only a session this app minted for the caller.

  When `open_app` cannot get a session from the target app, its result says why in `embedUnavailable` instead of looking like a plain link, and it waits at most 15 seconds for the target before answering with the link, stopping the target request when it gives up.

  In a workspace that shares one sign-in across apps, a page open in an MCP host's side panel reads its session under its own app mount, which the panel session covers, instead of the shared origin route, so the panel no longer reports that it couldn't reach the server.

  `read_view` reports load errors and failed requests from the app open beside the chat in `errors`, including whether a failed request carried the panel session (or a different one) and the server's reason for refusing it, so a blank or stuck panel says why instead of returning empty text.

  Hashed build assets are served with `Access-Control-Allow-Origin: *`, so an app opened in an MCP host's side panel can load its code from the host's sandbox instead of rendering blank.

  A full-app panel's reads that carry its session in the URL, as the app's own requests do, now count as the panel's own, so it can get the UI capability its approval-gated actions need. Only a session cookie still needs same-origin proof.

  `open_app` given only an app id opens that app's home page instead of refusing the call for a missing view or path.

  An app open in an MCP host's panel no longer sends its first-touch attribution to the server, which refused that cookieless request and reported it as a failed request in `read_view`.

- 39d9a53: The scaffolded actions skill now tells agents that an action its app's agent can call needs an MCP decision: `mcpTool: true` serves it to outside agents, and `mcpTool: false` keeps it in the app, with a comment saying why.
- 2e8e783: Personal automations now reach models through the organization's Builder.io connection when their creator has none of their own, instead of failing with `missing_credentials`. The org's sign-in comes first, then its key pair. It is the last resort: the creator's own sign-in (even one that needs reconnecting), their own key pair, and the deployment's credits pair still come first. Only model calls use it; the run's other Builder calls, and lookups that ask for no organization, stay personal.
- 2e8e783: Personal automations now run on the organization's AI provider key when their creator has no key of their own, as the creator's chat does, instead of failing with `missing_credentials`. The org key is the last resort: a personal key, a pre-org key, the deployment's key and the vault key still come first. The run stays personal for everything else, and "Restrict personal API keys" now applies to personal automations as it does to chat. Builder.io credentials are unchanged. When the org's key pays for a run, its usage is saved with the org, so owners and admins see it in workspace usage and the creator still sees it in their own.
- d7645b9: Tighten the durable change feed's owner and public matching, and keep a newer access check registered when an older one settles.
- f53f27f: A shareable resource type can name resources that go public with it and leave public with it, such as a page's sub-pages (`publicFollowers`, which returns the ones that are public or the ones that aren't, as asked). `set-resource-visibility` changes them in the same all-or-nothing call, up to 500 in one call, checks again after its writes for one created meanwhile, and reports `followersChanged`. A widget ticket, pinned to one resource, can take them back from public but not carry them public or give the organization more than view access to them; `list-resource-shares` returns `publicFollowers` to managers, with `publicFollowersMore` past 500, and `ShareButton` shows it through `publicFollowersLabel`.
- 485f84a: Open remix boards in minimal UI by default and return their Apply handoff in inline agent hosts.
- 485f84a: The remix skill now finishes every remix on a Design board: the original, the remix, and a row of small "How it works" explainer frames whose knobs are the same Design tweaks as the remix, so turning one updates both. Each explainer is an exploded view of one step of the remix screen: its real layers as thin planes pulled apart in depth (dashed outlines for clip and empty layers, labels beside each plane, the composited result in front), with an explode toggle, hover highlight, drag tilt, a small paper-style panel of the step's real knobs and at most one handwritten note, its readout and motion read from those shared knobs; each part a knob drives is its own selectable layer that shows just that knob. The board is annotated on the canvas in an editorial style: paper regions with hairlines, section titles with serif-italic indices, margin notes and thin connectors. Saying no Design, headless, or just the code keeps the image-based repo finish.
- aa71167: The remix skill opens Design in the host's browser when no Design connector is connected, and asks for a Design sign-in before giving up on the remix board.
- 485f84a: Tell Remix frames to show their in-figure controls only in Interact or standalone mode.
- d1de438: A visual-edit design capability can now build its own board (create, update and rename screens, update design data, apply tweaks) and nothing else, from one explicit, tested allowlist. A shareable resource registration can declare `capabilityAccessRole`, the role a request's scoped capability grants on that resource whatever its visibility, so a capability can edit a private resource without making it public. `clearEmbedAuthToken()` from `@agent-native/core/client/host` drops a tab's embed credential once the tab signs in to an account. The remix and visual-edit skills build a remix board signed out and ask for sign-in only to share or save it.
- 8743f5d: The remix skill opens its board as soon as the behavior spec exists, builds the explainer frames in parallel subagents, and moves extra verification to a background pass, so a remix shows on the canvas within minutes.
- aa71167: Remix explainer frames never animate knob values on their own: every frame follows the shared tweaks, and a value changes only when the user changes it.
- 428b8b9: Route generic review agent comments through host chat with their thread context.
- Updated dependencies [dce0894]
- Updated dependencies
  - @agent-native/agentkit@0.230.0
  - @agent-native/recap-cli@0.5.105

## 0.229.0

### Minor Changes

- 9af0433: Add `defineAppConfigSection(key, schema)` so an app can register its own typed server config section. Its fields resolve like the framework's (declared default, `.meta({ env })` aliases, then `defineAppConfig()`), and `getAppConfig()[key]` or the returned `read()` reads it. Declare the section's type by augmenting `AppConfigSections`. Keys that collide with framework sections and env aliases another field already reads are refused at registration.
- 62bbf91: Two files created under one name at the same moment no longer collide. Core adds `nextFreeName` in `@agent-native/core/free-name`, which gives `name.html`, then `name-2.html`, `name-3.html` and so on, and `nameTaken` in `@agent-native/core/free-name/server`, one typed `name_taken` refusal that carries a free name to use instead. Design uses them first: copies made at once each save under their own name, a rename onto a taken name says so and suggests a free one, and older files that already share a name are given free names so Design's unique filename index can hold.
- f152dfe: Framework reliability improvements: agent runs, run recovery and tool approvals report failures instead of settling as empty successes; actions, the action query cache and session hooks handle cold starts, retries and mounted base paths; sign-in, organization context and workspace connections resolve the right org and credential; provider API calls are metered per app and operation; deploy builds bundle the installed optional ingestion parsers; and MCP `tool-search` can recommend tools for a short task summary.
- dd24195: Add `agent-native netlify-deploy`, which zips workspace functions deterministically with the installed Netlify CLI's bundler and runs `netlify deploy` in the same command, so unchanged functions keep their digest and are not re-uploaded. It fails with a `manifest-expired` line instead of silently deploying unstable ZIPs.
- e79c1ae: Comments & Review Kit: the comment box formats. Select text for a bar with bold, italic, strikethrough, code and links, use their shortcuts, or type Markdown as you go, including lists, quotes and code blocks. The box saves Markdown that shows the way it looked, opens a saved comment the way it shows, and reads pasted text as Markdown. `@agent-native/core/review/markdown` converts between a comment's Markdown and the box's document, and `findCommentMentions` in `@agent-native/core/review/plain-text` finds a comment's mentions the way the renderer chips them. Cmd/Ctrl+K in the box opens its link field even in apps whose command menu takes the shortcut from editable text: the command menu now leaves it to any field inside `data-command-menu-shortcut="own"`. The box shows its placeholder again once a comment is sent.
- a6ccc79: Comments & Review Kit: the comment box keeps drafts and takes images. `useReviewCommentDraft()` keeps a box's unsent text, mentions and images in the browser per thread, reply or edit, so a reload doesn't lose them. Give `ReviewCommentComposer` `images` and `onImagesChange` and it uploads pasted, dropped or picked images, up to five, and sends a comment that's only an image; a paste with text in it still pastes as text. Give the box the draft's `target` as `imageTarget`, so an image still uploading when the box moves to another draft isn't added to it. `create-review-comment` and `reply-review-comment` take an empty body when the comment keeps an image, and refuse one with neither as `empty_comment`. `update-review-comment` takes `attachments` to change an author's images, checked as a new comment's are; sent without `expectedRevision`, an image edit is refused as `revision_conflict` if the comment changes before it saves.
- 88c2e4b: Include email verification status on signup analytics and record completed email verification.
- 453ecb4: Workspace deploys now cache each app's build. An app whose source, built workspace-package outputs, lockfile, Node major, preset and build environment are unchanged restores its previous build output and function bundle instead of rebuilding. Cache problems always rebuild with a typed miss reason, never ship a partial restore, and `AGENT_NATIVE_DEPLOY_CACHE_VERIFY` rebuilds a sample of cached apps and fails on any output difference. Turn it off with `AGENT_NATIVE_DEPLOY_CACHE=false`.

### Patch Changes

- e04e57c: Give hand-written action queries the read rules `useActionQuery` applies. `useActionQueryCanFetch` says whether a read may start: never while the app's API is off, and, while the browser's saved results are still being tied to the signed-in user, only for a query already fetching or holding data. `runActionQueryRead` runs one read so a 401, 403 or 404 drops the rows it showed and the saved copy, and a success joins the saved results only for the binding active when it began. `useActionQuery` now uses both.
- cdf52f4: Report unexpected late action failures separately from late outcome persistence errors, while avoiding false reports for expected action rejections.
- a4a4f9e: Background tasks started with `agent-teams` now finish in Chat's task list once the agent reads their result, keep their name and description after a reload, and no longer repeat as separate status cards. The answers summary after guided questions is given once. An `@`-mentioned agent's reply shows as one message in its step instead of one row per streamed piece.
- fd79105: Expose `assertIdentityColumnsRegistered(db)` from `@agent-native/core/org` so apps can test their migrated schema against the same identity policies used for email changes and offboarding.
- aa0f567: Preserve allowlisted provider classifications in no-detail Builder gateway error diagnostics without capturing unknown provider codes.
- 4ec7533: The npm README now includes the CLI telemetry notice and the section on private action results. Both had been added to a generated copy of the README that publishing overwrote, so they never appeared on npm.
- 4a2b64d: Add `measureCpuMs` at `@agent-native/core/testing/cpu-time`: the CPU milliseconds the current thread spends running a function, for tests that need a performance budget. Unlike `Date.now()` or `performance.now()`, it does not count time a loaded machine spends on other work, so a correct run does not fail its budget on a busy CI runner.
- dfe5aa0: Return a typed 409 instead of a 500 when the organization changes during a Builder credit check, and send explicit personal scope from the shared notice.
- 31c3b35: Export `declaredLinkOrigin` from `@agent-native/core/server`, so an app can build an absolute link only on an origin it trusts. A request keeps its own origin only when the app declares it; otherwise the link uses the app's declared origin, so a forwarded host can't send it elsewhere.
- b2d106b: Workspace deploy build cache ignores per-run GitHub Actions environment variables, so CI runs can reuse cached app builds.
- 5d8c5a6: Let the workspace deploy build cache hit across commits for apps whose inputs did not change. When a workspace sets `AGENT_NATIVE_BUILD_ID` to a full commit SHA and the cache is on, each app is built with a build id derived from its own cache key instead, so an unchanged app restores byte-identical output. The commit is still stamped on Netlify responses as `x-agent-native-build-sha`, next to a new `x-agent-native-app-build-id` header that carries the app's baked id. The deploy writes the expected ids to `.netlify/agent-native-served-builds.json`, and `@agent-native/core/deploy/served-build` exports `checkServedAppBuild` to verify a live response against them. Any other `AGENT_NATIVE_BUILD_ID` value is baked and keyed as before. The client commit-SHA define still records the commit each app was built at, and every Netlify response carries `x-agent-native-app-build-id`, including deploys that name no full commit.
- 232c492: Workspace deploy build cache names the environment variable that changed when an app misses.
- 6e21c72: Workspace deploy build cache ignores the per-run GitHub artifact and systemd process variables, so a restored CI cache can hit.
- 2a5ad45: Workspace deploy build cache ignores login-shell and terminal session variables (such as `MANPATH`, `INFOPATH`, `LESS*`, `TMUX*`, `XDG_RUNTIME_DIR`, and `__CF*`) and Markdown files at the workspace root, so a deploy loop started from different shells, or a docs-only commit, reuses cached app builds.
- 3420968: Let `toDesktopOpenUrl` target the nightly desktop scheme and export `DESKTOP_DEEP_LINK_PROTOCOLS`.
- 3420968: Support Design visual-edit launch destinations, safe local reference copies, and shared live-preview tunnel mappings with snapshot fallbacks.
- 3420968: Export `isNonPublicHostname` from `@agent-native/core/shared/public-host` so browser-loaded URLs share one private-network hostname check.
- d9515da: Scope settings change events to their owner.
- Release all public npm packages with a patch version bump.
- fd05133: Open embedded apps in Claude's side panel, give MCP hosts `read_view` and `navigate_view` tools on the open app view, and answer the RFC 9728 path-inserted OAuth metadata URL for apps mounted under a base path.
- 59a97ba: Use a valid MCP caller location timezone for relative dates, with a UTC fallback.
- 65eafd8: Let the MCP endpoint trust the local owner hint when an app runs under `agent-native dev`. The dev server serves the app from a worker behind the Vite proxy, so the request's `Host` port never matched the worker's own socket port and every local MCP call with `x-agent-native-owner-email` got a 401. The port check is now skipped for MCP requests when `NODE_ENV` is `development`; every other check (literal `127.0.0.1` Host, loopback peer and socket, no forwarded headers, same-origin) still applies, and production builds are unchanged.
- 9af0433: Add the `notifications.usageLimitNotices` server config (env `AGENT_NATIVE_NOTIFICATIONS_USAGE_LIMIT_NOTICES`, default `true`). When `false`, usage-limit alerts are left out of the notifications inbox, its unread count, and bulk archiving.
- 9cbe92b: `open_app` now embeds another workspace app mounted on the MCP server's origin, such as Mail opened from Dispatch, instead of returning a link. The caller signs a short, single-use handoff with the workspace `A2A_SECRET`, and the target app's embed start route exchanges it for its own embed ticket. Apps on another origin, or a workspace without `A2A_SECRET`, still get a link.
- 7e17b65: Correct the documented redirect order for `/_agent-native/open` links in the `external-agents` skill and the external agents docs: a template's `resolveOpenPath` is tried before the `/<view>` fallback.
- 9af0433: Add personal integration grants. `beginUserIntegrationGrant`, `completeUserIntegrationGrant`, `getUserIntegrationGrant`, `resolveUserIntegrationGrant` and `revokeUserIntegrationGrant` store one user's own provider authorization in the new `integration_user_grants` table, keyed to the signed-in account and active organization. The token bundle lives only in the encrypted vault, each new authorization starts a new generation so a stale callback cannot overwrite a newer one, and another user's grant reads as absent. Identity re-keying now covers the table's owner column.
- d6b72f4: An open tab no longer falls behind when the change feed fills with other accounts' events. When a poll comes back at its 1,000-row limit with more changes waiting, the tab reads the next page at once instead of waiting its usual interval, for up to 20 more pages in a row while it's visible, and those pages no longer count as idle ones that slow its polling down. A collaborative document's own poll reads a backlog the same way.
- cd02f94: Preserve upstream HTTP status when a provider error response cannot be saved as text.
- 58b52d0: Provider API requests accept WebDAV `PROPFIND` and `REPORT` methods. A runtime created with `unsafeRequestPolicy: "single-attempt"` sends each non-GET/HEAD request at most once (no quota retries, no unsafe pagination) and advertises this as `requestCapabilities.singleAttemptUnsafeRequests`. Google service-account tokens honor the request's abort signal and timeout, never cache a cancelled exchange, and are bound to the selected workspace connection: an explicit `connectionId` whose credential is missing or revoked fails instead of falling back to another credential. Every provider request is now recorded in the per-app provider call census.
- 3420968: Proxy reference-copy subresources through the SSRF-safe design bridge.
- 79bc394: Refresh AI readiness after automatic Builder account setup succeeds.
- 5e5c149: Add the exported `remix` Design skill, so `npx @agent-native/core skills add remix` installs it with the hosted Design connector.
- 3069c20: Return a retryable service-unavailable status when a Builder OAuth refresh fails temporarily during readiness checks.
- c7d628a: Keep `drizzle-orm` in one server chunk on Netlify, Vercel, Node and Amplify builds. Split across chunks that import each other in a cycle, its query builders crashed some apps at module load with "Class extends value undefined is not a constructor or null".
- 9af0433: Add a user-only Slack install. `/_agent-native/integrations/slack/oauth/install?mode=user` requests read-only Slack user scopes with no bot scope, and the callback stores the returned user token as a personal integration grant instead of a bot installation. It is off by default: set `integrations.slackInternalTeamIds` (env `SLACK_INTERNAL_TEAM_IDS`) to the workspaces allowed to use it, or turn on `integrations.slackUserInstallBootstrap` (env `SLACK_USER_INSTALL_BOOTSTRAP`) for the first install while the workspace id is still unknown. The bot install path is unchanged.
- 9af0433: Production client bundles no longer carry the Vite dev-server recovery script. `getThemeInitScript()` now gates it on a static `import.meta.env?.DEV` read that the bundler folds away, so apps stop shipping it to every visitor. Pages a dev server renders still inline it, and server rendering where core loads unbundled still works.
- 5e5c149: Support repo-only remix workflows and specify clean-room implementation with exact behavior.
- cd02f94: Reject binary responses when saving web-request and provider responses to text workspace files, allow empty provider responses, and preserve safe rate-limit details in save errors.
- 77bf28a: The CLI starts npm and pnpm through a shell on Windows, where they are `.cmd` shims that Node will not start directly. `agent-native add` can inspect a package that isn't installed yet (it failed with `spawnSync npm ENOENT`), `add --apply` and `eject --apply` can run the install, and `agent-native create` from a local framework checkout (`AGENT_NATIVE_CREATE_USE_LOCAL_CORE=1`) can pack local packages again (it failed with `spawnSync npm.cmd EINVAL`).
- 7b2d487: Netlify workspace deploys now honor `AGENT_NATIVE_ENABLE_KEEP_WARM`: they emit one scheduled function that keeps every app's server function warm, and `AGENT_NATIVE_KEEP_WARM_CONCURRENCY` sets how many instances each app keeps warm, so opening a quiet app no longer cold-starts every request of its first page load.
- Updated dependencies [f152dfe]
- Updated dependencies
  - @agent-native/agentkit@0.229.0
  - @agent-native/recap-cli@0.5.104

## 0.228.2

### Patch Changes

- 209a53c: Retry the Builder upload gateway's start and finish calls on a 502, 503 or 504 with bounded backoff, and report their failures as a typed `BuilderGatewayError` that carries the step, attempts and a trace id instead of a whole HTML error page.
- d2e71a8: Fail the email-change request when the confirmation email cannot be sent, instead of answering success.
- Release all public npm packages with a patch version bump.
- 77f6fe8: The Dispatch Vault now stores its keys only in `app_secrets` and no longer reads or writes `vault_secrets`. `app_secrets` gains nullable `label`, `provider` and `created_by` columns, and a key's id is its `app_secrets` row id. The Vault page lists the organization's keys (or your own solo workspace's), a key created or edited in the Vault is marked with `created_by`, and a rename moves the stored ciphertext with the row. `vault_grants` gains a nullable `credential_key`, which core's manual-mode check now reads instead of joining `vault_secrets`; grants from before this release grant nothing until `credential_key` is backfilled. The table stays in existing databases, untouched, until it is dropped. The new `guard:no-vault-secrets-table` fails when source reads or writes it.
- Updated dependencies
  - @agent-native/agentkit@0.228.2
  - @agent-native/recap-cli@0.5.103

## 0.228.1

### Patch Changes

- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.228.1
  - @agent-native/recap-cli@0.5.102

## 0.228.0

### Minor Changes

- 8656de2: `ask-question` takes up to four questions at once in `questions`, shown one at a time and answered together in one message; `question` and `options` still ask one. Its guidance now asks for each option as one line that says what the agent would do, with shared context in the question. A Slack thread lists every question of a multi-question ask.
- 8175f2d: Feature flag changes now say which rule they change. A flag can have a rule for every organization and an organization's own rule, which replaces it; `set-feature-flag` takes `scope: "org" | "global"`, only emails on the app's feature flag admin list can change the rule for every organization (from inside any organization), and `list-feature-flags` reports both rules, which one is in effect, and any rule that couldn't be read. A stored rule that can't be read now evaluates off everywhere, including when it is an organization's own rule over a global rule that is on, and `evaluateFeatureFlagStrict` throws on it. Enabling a flag for yourself adds to the rule in effect: it fails with a 409 on a rule that can't be read, and on an organization that follows the global rule, instead of starting that organization's own rule; turning a flag off or replacing its rules writes the whole rule either way. A rule the caller can't change is listed as `withheld`, with its mode, percentage, and how many emails and organizations it targets, but not which (`FeatureFlagRuleSummary`). The flag editor names where a change applies, shows when an organization's own rule overrides the rule for all organizations, and disables "Enable for me" where the server would refuse it. Breaking for TypeScript consumers: `FeatureFlagMetadata.rules` is now optional, absent when the rule in effect couldn't be read or is withheld, and `FeatureFlagStoredRule` has a new `withheld` state.
- 60a7b14: Add server-only `agent.promptSkills.includeSupportingFiles` (default `true`) to control generated supporting-file listings in the shared system-prompt loader without changing authored skill text or reference read access. Refill resource-backed skill listings in bounded batches so excluded and duplicate candidates do not consume available slots, with an inspection-limit notice when candidates remain uninspected.
- b84ba17: Comments & Review Kit: each comment now records the surface it sits on, a typed and versioned anchor, and a revision that refuses stale edits. Apps can set who may comment and where an unmentioned thread goes, run a hook inside every comment write, link comments to IDs in other systems, and page comment lists past 500.
- 78738f3: People can switch skills on or off for themselves, and organization admins can choose how each shared skill starts for people. Every skill in Settings → Skills has a switch that changes only the agent of the person who flips it. Admins mark each organization or Dispatch skill Recommended (on until someone switches it off, the default), Optional (off until someone switches it on) or Required (on for everyone, with a confirmation first). A Required skill wins over a same-named skill of anyone's own: their version is kept but unused, in the prompt and in explicit references. Admins see how many people switched each skill and how many keep their own version, never who. Switching or marking a Dispatch skill changes this app only. Nothing changes until someone acts. The new actions are `get-skill-choices`, `set-skill-switch`, `set-skill-mark` and `get-skill-choice-counts`; the client hook is `useSkillChoices` from `@agent-native/core/client/resources/use-skill-choices`.

### Patch Changes

- 993b03f: Allow an action invocation to declare completed work so a clean empty model final does not repeat it.
- ade88da: An app can now draw the agent chat inside its own panel, and the Share button can show as plain text.
- b8a2878: Run a new automation on the scheduler's next tick. When the scheduler last found no automations, it stopped looking for up to five minutes, and creating one on another server instance didn't end that wait.
- b078cde: Send Builder gateway tools for GPT models with `strict: false`, so the model can leave optional action arguments out instead of filling each one.
- d471558: Allow callers to cancel signed S3 requests while retaining existing storage safety checks and timeouts.
- bcedcd7: Stop the recurring-job sweep from failing forever on a reaped run whose thread has no messages.
- 2a944bc: `pnpm action`, `agent-native agent` and SQL queries through the dev server now act in the same org the app uses for the signed-in user (their active org, else their first membership) when `AGENT_ORG_ID` is not set. Before, they ran with no org and saw only the user's personal rows, so the agent reported empty lists for rows the UI showed. An explicit `AGENT_ORG_ID` still wins, and a command the agent runs for a personal request stays personal (`AGENT_ORG_SCOPE=personal`).
- 356f01b: Allow apps to configure the percentage of new signup visitors offered automatic Builder setup.
- c6a683e: Keep a conditional automation's event queued when its credential check hits a passing failure, and save the condition check's model usage under the automation.
- 0242915: Prompt boxes can attach a Content page as a reference: `content` is a composer source, and reads go to the Content app. App-relative links a peer app returns now resolve against that app's URL. `composerWebsiteUrlSchema` is exported from `@agent-native/core/shared`.
- 93d563d: Point the docs AGENTS.md reading table at the `.mdx` doc files that exist.
- 62a11a7: Data programs: the read that finalizes a background run serves its rows instead of queueing another run, a failed background run answers reads with its failure until its refresh window lapses instead of running the program again on each read, `get-data-program` reports the newest finished run (and the newest successful one when that run failed) instead of an empty queued row, and a program that throws reports its own message under a new `program_error` code instead of `emit_missing`.
- 8656de2: A chat keeps its delegations after a reload: the saved AgentKit history now stores delegated agents, their interactions, their activities (with the agent they belong to and a bounded text summary, never the raw snapshot) and their tasks, so a reloaded chat shows the same Subagent steps.
- fdc453e: Record browser-translation fingerprints on the first removeChild/insertBefore NotFoundError of a page load to help diagnose DOM-mutation crashes.
- 1e3f234: Guard saved MCP and automation credentials at their approved request origins, and restore canonical provider key destinations.
- 5df9bf2: Local and self-hosted databases that core 0.210 to 0.220 booted now get the `agent_harness_sessions` columns `approval_resolution_id` and `expiry_cleanup_id` on their next boot. Before, the harness recovery sweeps logged `column "approval_resolution_id" does not exist` every 20 seconds and every harness session save failed, because those columns came only from release-only legacy migrations and a baseline these databases had already recorded.
- 5ad4cb1: Server analytics sends on serverless now outlive the response: a send started when an event is tracked is handed to the host's `waitUntil`, and the end-of-request flush waits for every send still under way.
- bb5924c: Stop Vite from serving inline identity maps for prebundled dependencies, launch production builds without a shell on Windows, preserve provider token-budget errors, and report the credential keys used by `decide()`.
- d95423d: On an invite-only workspace, someone without an invitation who opens a magic link now sees a page saying the workspace is invite-only, with a link back to sign in, instead of a raw JSON error. A magic link started from the desktop app tells the app the same thing instead of leaving it waiting.
- Release all public npm packages with a patch version bump.
- 04ea3a8: MCP tool calls by a signed-in user now read and write tab-scoped app state (navigation, navigate commands, selection) for the tab of the app they used last, instead of account-wide rows no tab keeps current. When no tab was used in the last 12 hours, navigation reads come back empty and the tool result says so. Apps with their own navigation sync can record tab use with `useBrowserTabUse`.
- 1e3f234: Preserve replayable MCP request bodies through redirects and OAuth refresh without limiting normal request size.
- 1db1e6e: Record which MCP client made a review suggestion. A suggestion now keeps whether it came over MCP, from another app's agent or from the app's own agent, and the connect host its client named, such as Claude Code or Codex. The host comes from the client's `clientInfo` name, or else its User-Agent, and is only a label: the client's own claim, never used to grant access.
- 7750ead: Make `/_agent-native/open` links focus what they point to again. The route wrote its `navigate` command to the account-wide row, which no tab has read since tabs got their own rows, so a Calendar link opened on today's week instead of the event's. The route now picks the new tab's ID, writes `navigate:<tabId>`, and passes the ID on the redirect for the page to adopt.
- c141e72: The actions skill in new apps now tells agents that a call must mean the same with padded `null`, `[]` and `false` fields as without them, so an optional switch acts only when `true`. The `emptyListsEraseNothing` option's docs say the same for empty lists.
- 6d10a7d: `/_agent-native/ping?configuration=1` now reports environment variables an app declares under `runtime.environment.required` when they are missing, as the docs say it does. A deployed server has no `agent-native.config.ts` to read, so the build now embeds the declared names in the server bundle, the same way it embeds the hosted harness setting. A dev server reads them from the app's config. The probe still never takes variable names from the request.
- 90992b0: Report a queued "Run now" as running while its worker's claim lease is live. The read path measured liveness from the queue insertion time, so a run claimed after waiting past the 15-minute ceiling looked interrupted while it was starting; dispatch-pending rows now measure from `claimed_at`, matching the claim lease the scheduler already uses.
- 0fe0d51: `getSession` and `getOrgContext` can now reject when session or organization membership lookup fails, instead of resolving to no session or Personal scope. Code that calls them, including template and app server code, should let the error reach the HTTP layer (retryable outages become 503 with `Retry-After`) rather than catching it as a missing session or Personal workspace.

  Reject unavailable organization scope instead of treating failed membership reads as Personal access during credential resolution, MCP identity setup, or background task creation. Generic credential reads also reject non-transient membership failures before returning a stored Personal credential whose organization priority could not be checked. Preserve the narrow first-boot missing-membership-table exception for action dispatch.

  Keep revoked or mismatched delegated organization access a definitive authorization refusal, including MCP authentication and credential lookup wrappers. Resolve generic credentials' organization scope before provider policy checks and report failed policy or role reads as credential-store unavailability with the original cause.

  Keep failed non-transient credential lookups distinct from missing credentials in the secret and secret-pair wrappers, preserving the original failure. Propagate unavailable membership reads through event-based organization resolution and session backfill for ordinary and delegated requests instead of returning Personal scope. Keep authorization error classification independent of sharing database initialization.

  Keep the engine catalog available when current-engine discovery cannot read a provider credential, reporting an unavailable current selection with its error alongside per-provider diagnostics. Runtime engine detection and definitive authorization refusals still reject.

  Record a scoped failed background automation attempt when creator-membership or organization-admin alert lookup is unreadable. Preserve the typed failure and original cause, stop before credential or agent execution, and keep a proven former creator's same-organization admin fallback.

  Preserve session membership failures through core HTTP consumers, distinguishing retryable outages from permanent lookup errors, keeping missing sessions and definitive delegated access refusals distinct. Key-save route wrappers preserve those HTTP failures instead of replacing them with a generic server error. Framework route errors preserve retry and authentication metadata only for the corresponding declared statuses, and redact unclassified server failures. Keep recipient lookup failures fatal when recording their failed automation history also fails, preserving both causes while retaining execution during history-only outages.

  Fail closed at the shared integration organization lookup boundary when membership cannot be read, returning typed failures before config mutations or scope-dependent operations. Preserve definitive authorization refusals and healthy Personal, owner, admin, and member policy.

  Expose known credential-store unavailability through framework HTTP routes as 503 with its typed code and retry headers, preserving the original cause while keeping unexpected errors redacted and Forbidden responses distinct.

  Reject unavailable integration organization contexts before admin operations, including ordinary-session and delegated transient membership failures. Distinguish credential-store availability failures from permanent or unexpected lookup failures: availability failures carry the retryable availability code and retry headers; permanent failures preserve their cause behind a safe nonretryable lookup error. Definitive authorization refusals remain Forbidden.

  Keep secret scope selection and mutation gates closed when membership is unreadable, including cached unavailable contexts. Preserve transient-vs-permanent session, integration, MCP identity, and automation-recipient lookup failures. Saved credential decryption failures remain nonretryable and retain their cause; unclassified error responses cannot forward cookies, framing headers, or private diagnostics.

  Do not provision a default workspace when its creation-claim, invitation, or matching-domain checks fail. Retain the original failure in cached organization context so protected consumers can distinguish retryable outages from permanent failures.

  Keep recipient lookup diagnostics out of persisted automation history and returned error messages. Preserve the original server-side cause, failure code, retry classification, and failed-run record, including simultaneous history-write failures.

  Return organization roles only after membership verification; unreadable membership or default-workspace preparation rejects with its classified cause instead of returning cached authority or Personal scope. Pending invitations and matching domains remain normal no-organization outcomes. A lost creation claim waits for the winning request's workspace and then rejects as retryable, and a failed closed-organization bootstrap rejects instead of returning Personal scope. Redact declared server-error messages unless an explicit safe error type supplies public text, while retaining HTTP status, safe error codes, retry headers, and private server-side causes.

  Preserve session and organization lookup failures through MCP OAuth and workspace-provider OAuth start and callback paths instead of reporting missing authentication, invalid OAuth state, or denied organization access. Keep the MCP callback flow cookie until organization resolution succeeds so a temporary lookup failure does not discard the in-progress authorization flow.

  Propagate verified organization lookup failures through realtime tokens, extensions and slots, collaboration, voice configuration and transcription, credential status, agent-loop settings, and Builder connection authorization. Do not restore stale session organization claims after a verified Personal result, and refuse integration and secret requests whose organization scope is forbidden instead of treating them as Personal. First-party MCP tokens without an organization claim retain Personal scope regardless of their token scope.

  Preserve embedded-host organization authority from the server callback that authenticated the selected session in that request. Bind scope to the normalized identity and organization, validate organization roles, preserve explicit Personal selection, and keep delegated membership and resource-share checks intact without requiring hosts to mirror their roster.

  Keep deliberately untracked creator accounts distinct from failed account or membership reads when choosing automation alert recipients. Use a verified organization admin fallback only after membership lookup succeeds. Preserve original lookup causes, retry transient identity failures, and stop scheduled retries for permanent identity lookup failures through the existing configuration-error policy; unverified creators remain unable to execute organization automations.

  Recognize network outages at known automation database lookup boundaries without requiring driver stack frames, while leaving unrelated provider failures and permanent lookup errors nonretryable.

  Preserve database transport retryability through known session, organization, MCP identity and credential lookup boundaries without treating mixed host or provider callbacks as database failures.

  Reject unresolved organization lookups before starting an agent run instead of producing an ambiguous orgless context. Preserve classified lookup failures and allow only confirmed Personal scope or a successful organization lookup.

  Compose organization membership ordering and optional identity columns with typed SQL fragments and bound values.

- 03fa669: The `resources` list action and `resource-list` now page their results, so the agent can reach every entry in large directories such as `skills/`. Text lists show 50 entries per page sorted by path, put the next offset in the header, and end with the exact call for the next page. `limit` (1-100) and `offset` pick the page, and out-of-range values return an error instead of being ignored. The agent tool also pages JSON, as `{ total, offset, limit, hasMore, nextOffset, resources }`. CLI JSON stays one array unless `limit` or `offset` is set.
- 8656de2: `run-code` output is cleaner: it no longer includes Node's `--allow-net` ExperimentalWarning in stderr on every run, and stdout and stderr are separated by one blank line instead of three. A program that exits nonzero or times out now shows as a failed call in the AgentKit transcript, named by its error, while the agent still receives the output as an ordinary result.
- 03f5217: S3 upload failures now throw `S3RequestError`, which carries the bucket's HTTP `status` and `provider: "s3"`, so an app can tell a refused bucket (wrong keys, a denying policy, a missing bucket) from an outage and point people at storage settings.
- b199a27: Save agent replies whose code mentions a `data:` URL prefix with no payload, and log why a stale run's thread projection failed.
- 3815f47: Indexed search reads each document's search vector only for rows the app's query keeps, and tests all of a query's plain words at once, so a common word no longer reads every user's documents.
- bea9322: Require verified organization identity, scope background reads to the current organization, restrict shared MCP identity hints and recap agent tools, protect logout from cross-origin requests, confirm extension-submitted agent turns in the host UI, and let users approve exact outbound origins for custom keys without replacing their values.
- bea9322: Constrain key-substituted proxy, agent, and workspace MCP requests to approved origins; preserve secret destination policies on rotation and fail closed when DNS or connection-time SSRF protection is unavailable.
- aca9f1a: A session navigation's stall timer no longer throws when it fires after `window` is gone, as it can in a test environment that has been torn down.
- 638152f: A healthy `/_agent-native/ping?configuration=1` report now has an empty `prompt` instead of a "Fix this Agent-Native deployment configuration issue" prompt with no issues in it. The "Create an App with an AI Agent" prompt now ends by reading that probe and running `pnpm action hello`, instead of only checking that the page answers `curl -I`.
- b6222c2: Use compact split controls for resource sharing, and support link-only viewer surfaces and resource-specific general access controls.
- 99619f8: Shorten the `resources` tool's path, mime, and includeAgentScratch parameter descriptions so the pagination parameters fit apps' first-request token budgets.
- 5978d74: Review suggestion actions now name the resource they changed, so their change events reach everyone who can read it. An open page shows a new, amended or decided suggestion within seconds instead of at its idle poll, and a collaborator hears about it at all.
- 44c685e: Adding a suggestion to a proposal with one of its suggestion IDs in place of the proposal ID now fails with an error that names the proposal ID to pass, instead of "Proposal not found".
- 4ca54a4: Keep each predicate a sync invalidation asked in sync's invalidation log, so a `syncInvalidationsAfter` reader can ask it of the query it holds instead of taking it as reaching every query.
- bdefc2e: Refresh MCP client setup instructions and align MCP settings with the existing Settings hierarchy, using branded client rows, focused detail pages with named setup stages using the same shared numbered-steps renderer as Docs with borderless secondary circles for MCP and copyable connection details, connection actions and immediately copyable test prompts within setup steps, OAuth details where required, a compact setup-guide footer, Figma-matched spacing and setup copy, local-address guidance, copy feedback, accessible destination indicators, manual configuration on demand, shared shadcn surfaces, input groups, and error feedback, and server-backed connection badges and activity in the client list and details.
- da0d6d2: The turn-into-app skill now hands the app over when it finishes. On a local build, when you are at that machine, it restarts the app with `--open` after the final build, which opens it in your own browser and, on a new app, signs you in. The final report starts with "Your app is open at <URL>" when it opened the app (otherwise where the app is and how to open it, or what Dispatch returned on the Builder route), then how to change the app, what each control does, and what the app comes with; PIDs, screenshots and evidence labels follow under Details. The plan it shows before building is in plain words, without archetype codes or the direction tie-break.
- ef8ad16: Dispatch no longer keeps a plaintext copy of vault keys. A saved key is written only as the encrypted `app_secrets` row and `vault_secrets.value` stays empty; the masked preview is read from the encrypted copy. The `sync-vault-to-app` action and the "Sync" buttons are removed, since apps read vault keys from the credential store. `vault_secrets` is now refused by the agent SQL tools and extension SQL, and the new `guard:no-unsealed-secret-columns` flags a new secret-named column that is not marked sealed.
- 4960415: Fix `agent-native deploy` failing on Windows with "Cannot find module" when the `pnpm` on PATH is pnpm 11's launcher. Workspace builds now start `pnpm` by its bare name, so the launcher finds its own files.
- Updated dependencies [8656de2]
- Updated dependencies
- Updated dependencies [bea9322]
  - @agent-native/agentkit@0.228.0
  - @agent-native/recap-cli@0.5.101

## 0.227.0

### Minor Changes

- 3b4d064: The CLI now reports three anonymous project activity events: `cli_create_finished`, `cli_dev_ready` and `cli_deploy_finished`. They show how many machines that ran `create` went on to start a dev server and finish a production build, and from which templates. They follow every telemetry setting, and the telemetry docs list every property they can send.
- f94438c: Collab docs can open from a copy saved in the browser. `useCollaborativeDoc({ localCopy: { onEditsDisplaced } })` keeps each doc's acknowledged Yjs state in IndexedDB, per account, cleared on sign-out or account change and bounded by size. A doc opened again is ready from that copy at once (`fromLocalCopy`) and takes edits, which are sent once the server's diff shows its doc covers the copy; a copy the server's doc does not cover, or that an unreadable answer cannot vouch for, is thrown away and the doc reopens from the server. Typing on the copy that the server's state leaves out (the copy was thrown away, the server deleted the block it went into, or the doc is gone) is passed to `onEditsDisplaced` as the doc stood with it, so the app can keep it; it is never written back into the doc. None of that typing is sent, then or by the next open; a doc the server refuses or no longer has sends nothing until it is retried. A boot read is used only for the session it was made under, and is dropped when a sign-out or organization switch starts. `subscribeSessionInvalidation(listener)`, from `@agent-native/core/client/hooks`, calls `listener` when a sign-out or organization switch starts, in this tab or another, before the session is read again. `GET /_agent-native/collab/:docId/state?stateVector=` now also returns the server's state vector (older clients ignore it). `prefetchCollabState(docId)`, from the new `@agent-native/core/client/collab/prefetch` entry, starts that read at page boot.
- a467c58: Show one shared toast when a save fails instead of failing silently. `useActionMutation` now announces a failed write that nothing else handles (`errorNotification: "auto" | "shared" | "caller"`, plus an `errorLabel` title), `@agent-native/core/client/write-failure` adds `reportWriteFailure` for writes that are not mutations, and `AppProviders` mounts the toast. A typed 4xx refusal shows its own message, offline, timeout and permission failures show translated text, and a 5xx stays generic. Background saves and mutations that render their own error opt out with `errorNotification: "caller"`.

### Patch Changes

- 5d1e022: Let `A2AClient` callers trust extra operator-configured private origins with the `allowedPrivateOrigins` option, on top of the workspace origins the SSRF guard already allows.
- a715531: Report slow SELECT 1 timings without attributing the delay solely to the database.
- bb19e60: Google Analytics, Google Tag Manager and a deployment's head script no longer load on a page whose URL holds a signed link's token (an agent link, an embed link or a Clips intake link), including the sign-in page such a link redirects to and URLs that percent-encode the parameter's name. These tags send the page's URL to their vendors, and the token grants access to whoever has it.
- 567bd39: Keep sign-in language menus visible, show marketing on mobile, and allow trusted head customization.
- b523113: Apps load in dev in Brave with Shields on. Brave's default cookie-notice list blocked a core module because its file name contained "consent-banner", so the app never got past its loading skeleton. The module now has a neutral name.
- 27f53b3: Allow a deployment operator to configure a short-lived Google OAuth recovery envelope encrypted to a pinned recipient, without returning plaintext credentials.
- d0cbf8a: Default production browser JavaScript filenames to neutral content-hashed names so privacy blockers do not prevent essential app modules and connection popups from loading. Preserve immutable asset caching, explicit output naming, and server/library entry points.
- 8136f49: Start consented Builder signup activation during verified authentication callbacks and keep already-dispatched tracking sends alive through flush.
- 48d9de3: Place the optional Builder signup agreement alongside the existing terms and privacy footer.
- 50b6315: Add `resolveChatModelAvailability` so apps can tell whether the current user can run any chat model before queueing agent work.
- 6e8b91a: Support app-scoped Builder signup experiments and consented activation before first-run onboarding.
- 8821122: Bundle the Cloudflare module Worker entry's `@agent-native/core/db/request-pool-context` import so the Worker starts under `wrangler dev`.
- c321597: Keep inline media out of object tool-result text budgets while preserving document text, revision metadata, and native image parts.
- 17bf02d: Identify hosted auth shells before app configuration loads, and record Builder signup enrollment and fallback outcomes for end-to-end experiment tracking.
- 7ac4376: Routes that only accept same-origin requests (voice transcription and cleanup, speech, realtime voice, Builder.io disconnect) now accept a desktop app's `tauri://localhost` page on a hosted server, as they were meant to. WebKit marks those requests `Sec-Fetch-Site: cross-site`, and the check returned 403 on that header before it looked at the desktop origin, so desktop AI polish silently kept the raw text.
- 567bd39: Remove outdated TipTap overrides, fix static asset header routes, and require PostgreSQL for production migration commands.
- d4f3450: Keep an agent run alive when its execution lease lapses without being replaced. A database call or event loop that stalls for more than 15 seconds no longer ends the run without a reason and later shows it as "The agent stopped before finishing". Lease renewals also time out and retry instead of blocking every later heartbeat.
- 46ed84c: A fresh server no longer loads React DOM's server renderer, the sign-in pages and their icon set before it can answer a request. `createToolkitAuthPlugin` loads them before the first page request instead: any GET outside the routes the server answers before the app's router (the framework routes, `/api`, `/mcp`, `/.well-known` and `/assets`), or a browser navigation. It reads each path as the auth guard does, with `getAuthGuardPath`, which core now exports from `@agent-native/core/server/auth-guard-path`. The server's agent-presence code no longer imports React. `renderSignInPage` and `renderResetPasswordPage` may now return `undefined`, which serves core's fallback markup for the auth client script to render in the browser. An app that passes the toolkit's `renderAuthPage` to core's `createAuthPlugin` or `createGoogleAuthPlugin` itself should `await loadAuthPageRenderers()` before serving a sign-in page, or it gets that fallback, cached like the full page. `createGoogleAuthPlugin` now renders its sign-in page for each request that shows it, rather than once at startup, so a renderer that loads later still reaches the page.
- Release all public npm packages with a patch version bump.
- bb19e60: A PR preview build no longer fails when a bundled library assigns an object with an `entry` key that reads a variable. The step that pairs the server manifest with the client build now skips objects it can't evaluate, and still fails when it finds no manifest at all.
- 45809d6: Read a PowerPoint slide's speaker notes through the slide's notes relationship, so notes stay with their slide when only some slides have notes.
- 360f0da: Add `@agent-native/core/private-media`, a store for images that must only load for people who can open the resource they sit in. It validates image bytes, keeps them in private blob storage, and leaves the access check to the app.
- 8bab3ba: Queued messages wait for a busy thread to go idle and are promoted then, instead of waiting for the next recurring sweep. If the thread stays busy for 10 minutes, the message is left to the sweep and the server logs an error.
- c6e09f6: Start consented Builder signup activation in one request and retain provisioning through page exits.
- 79e3904: Add an admin-only diagnostic for comparing configured Google OAuth credentials without returning their values.
- 1cf4153: Read the UI capability mint response body to the end instead of cancelling it, so the request completes normally rather than being reported as aborted, and the page still reaches network idle.
- df65c1e: Recover automatic Builder signup activation from verified, identity-bound consent when browser cookies are missing, and retain pending hints after transient failures.
- 6c810aa: Replies on a suggested edit save instead of failing with a server error

  Every reply on a suggested edit's card failed with "Internal server error" and was
  lost. Before saving a reply, the review store looked for a live first comment whose
  id matched the thread id, but a suggestion's correction comment has an id of its own
  in a `suggestion-thread-` thread, so the check never matched. The store now finds a
  thread's first comments by thread, as deleting a thread does, and locks them in the
  same order. Under that lock it also checks the thread is still open, so a reply can't
  land in a thread resolved a moment earlier; a retry of a reply that already saved
  still replays. A reply that can't save now says why: a resolved thread answers 409
  with "Reopen it to reply", and a deleted thread or missing comment answers 404.

- f2d09f0: Log a safe database diagnostic code when a schema table probe is unreadable, and stop logging raw introspection error text.
- 3203739: Allow explicitly configured previous encryption keys to read existing ciphertext during coordinated key rotation, while new writes use the current key.
- bb19e60: Session replay recordings now say which code they ran and what happened along the way: uploads carry the git commit the page was built from when the build's environment names one, each in-app route change is marked with its path, and a failed agent run is marked with its error code, never its message.
- 36074ef: Fixes for hiding shared chats that fail. When the server refuses a hide, `useChatThreadList` and the toolkit's chat history now fetch the list again. Before, a chat whose access was revoked while the request was out came back and stayed listed until the next refresh. In the toolkit's chat history, a hide that fails after you switch views or close the list now replaces the "Hidden" toast with the error. Before, the toast kept saying the chat was hidden.
- bb19e60: Embed and Clips intake link tokens are now redacted from first-party analytics and session replay URLs, as agent link tokens already were.
- 3a8ede4: Fix local databases created by an older core missing store schema after upgrading: the agent_runs runtime migration now creates the thread projection columns its index reads, an append-only repair migration backfills projection retry order for databases that already recorded that runtime entry, and chat_threads gains a runtime migration that creates the submission inbox columns and index the skipped legacy entries added.
- f79ce72: Centralize tool approval status transitions in a declared lifecycle while retaining atomic consumption, execution fencing, and expiry checks.
- 567bd39: Prepare every Vercel function's Yjs runtime and run React Router reliably on Windows.
- Updated dependencies
  - @agent-native/agentkit@0.227.0
  - @agent-native/recap-cli@0.5.100

## 0.226.0

### Minor Changes

- d93b5ad: Add user-scoped experience profile actions that select presets over existing deviation flags and enforce private reference access on the server.

### Patch Changes

- 5ee10e8: Separate app context from scoped workspace integration contributions in the shared composer, preserve references through app handoffs, and revalidate integration access before engine dispatch. Preserve bounded app-owned source identifiers in composer draft metadata. Support transport-owned binary uploads in AgentKit and provide the native file-storage upload lifecycle across shared composers.
- 9aabcfb: Add a pre-signup experiment for automatic Builder account activation with recorded acceptance, verified identity checks, and a new-account-only provisioning contract.
- Release all public npm packages with a patch version bump.
- dfb0acb: The `resources` tool `read` action now accepts `offset` and `length` and pages resources larger than 40,000 characters, with a header showing whether the read is partial and the next offset.
- Updated dependencies [5ee10e8]
- Updated dependencies
  - @agent-native/agentkit@0.226.0
  - @agent-native/recap-cli@0.5.99

## 0.225.1

### Patch Changes

- 1a62c08: Non-image chat attachments uploaded to Builder storage no longer fail the agent run with "An attachment has inline bytes but no durable file URL". Builder's file download URL (`/o/<object>?alt=media&token=…`) now counts as a durable reference, and the client, thread storage, and background dispatch all share one rule for it.
- a94e957: Log which recurring-job sweep steps were incomplete, and which runs failed stale-projection retry, when the sweep route returns 500.
- Release all public npm packages with a patch version bump.
- efb0662: Keep event persistence failures visible to later flushes, durable abort requests, and run finalization without changing a durable abort outcome.
- Updated dependencies [1a62c08]
- Updated dependencies
  - @agent-native/agentkit@0.225.1
  - @agent-native/recap-cli@0.5.98

## 0.225.0

### Minor Changes

- aeb3d12: Let the share panel choose what general access allows. Anyone at the organization gets a role picker for Can view, Can comment, or Can edit, and Anyone with the link gets one for Can view or Can comment. `set-resource-visibility` takes an optional `role` with `visibility: "org"` or `"public"`. The organization's role is stored as the share grant to the resource's own organization, and the link's role as a share row for the new `link` principal, which only signed-in callers receive and which is never listed or shared as a person. Each is removed when the resource leaves that visibility, and raising the link role needs the same approval as making a resource public. `list-resource-shares` returns `linkRole` for a public resource. `useShareButtonController` adds `generalAccessRole`, `canSetGeneralAccessRole` and `handleGeneralAccessRole`, and while visibility is `org` its `shares` no longer lists the organization grant. `ShareGeneralAccessRow` takes `roleCopy` and `allowedRoles`.

  Going from private to the organization no longer opens a confirmation for every resource type. A registration opts in with `confirmOrgVisibility: true`, which chat threads set; `useShareVisibilityTransition` takes the matching `confirmOrgVisibility` option.

- 573f431: `tool-search` finds the right tool more often in large apps. It now scores each field separately (name, then search hints, then the description's first sentence, then the rest, then parameters), drops conversational words such as "can you" and "my", marks results that delete or cancel as `destructive` so the agent confirms intent before calling one, matches tense ("archived" finds "archive", "running" finds "run") and joined words ("powerpoint" finds "PowerPoint"), counts common synonyms ("copy" for duplicate, "page" for document) at half weight, and ranks an app's own actions slightly above framework tools with the same words. `defineAction` accepts `searchHints`, a short list of words users say for the action, which `tool-search` ranks just below the name and never sends to the model. An action with malformed `searchHints` now fails to load with an `ActionDefinitionError` in every loader, instead of being skipped or run as a CLI wrapper; the error names the action when the loader knows it, which an error raised while a module is evaluated may not.

### Patch Changes

- 891c0ae: Accept an active Better Auth session token as a bearer credential, so the Clips Chrome extension stays signed in when the browser session has no legacy session row. Reject expired Better Auth tokens presented in framework session cookies.
- 00835a7: Actions now accept a boolean for a parameter declared as the strings `"true"` and `"false"`. Models read a flag like `compact` as a boolean and send `false`; that call used to fail validation, and it now runs as `"false"`.
- fdf139b: Factory template feedback sweep skill: a test-only change means only test files, plus an optional `.changeset/` entry; Markdown changes no longer count as test-only.
- e61063b: Feedback sweep skill: every run also searches for roots with no eyes reaction, so a last-seen timestamp can no longer skip reports, and that timestamp advances only to report roots.
- Release all public npm packages with a patch version bump.
- 3ae69a9: Keep a redacted private reply attributed to its run so later prompts in the same chat no longer fail with "Thread history cannot be verified".
- 2d71bbb: Allow WOFF2 font files through the shared upload endpoint.
- 5c25ab0: Allow organization A2A secret sync to configured loopback workspace gateways without following redirects or syncing to the sender. Fail sync when workspace manifests or recipient URLs are invalid instead of silently omitting apps, including URLs with query strings or fragments, while ignoring non-app folders.
- Updated dependencies
  - @agent-native/agentkit@0.225.0
  - @agent-native/recap-cli@0.5.97

## 0.224.0

### Minor Changes

- ba3ccfd: The CLIs now say that they collect anonymous usage data, the first time they would send any, and `agent-native telemetry status|enable|disable|reset` controls it for both CLIs. `AGENT_NATIVE_TELEMETRY_DEBUG=1` prints each event and sends nothing. Crash reports no longer carry raw messages, logs, paths, hostnames or anything from your code, and CLI Sentry reports follow the same off switches. Unknown commands are reported as `unknown` instead of verbatim. See https://agent-native.com/docs/telemetry for everything the CLIs can send.
- 6552f04: Let organizations hide Agent-Native.com hosted apps in Dispatch, group Dispatch's app pages into Pinned apps, Apps, and Agent-Native.com hosted apps, and keep the sidebar to pinned apps.
  - Organization owners and admins get a "Show Agent-Native.com hosted apps" switch under Settings › Organization › Apps, backed by the new `get-hosted-apps-settings` and `set-hosted-apps-settings` actions (recorded in Dispatch's audit log, on by default). When it is off, Agent-Native.com hosted apps leave Dispatch's app lists, `list_apps`, and the Dispatch agent's app context; `list-connected-agents` still returns them marked `hiddenFromLaunchers`, and `call-agent` by name still reaches them. An unreadable stored value hides Agent-Native.com hosted apps and Settings offers to repair it.
  - Core adds `registerAgentContextAgentFilter` and `discoverAgentContextAgents` so an app can narrow the peers its own agent is shown (`<available-apps>`, relevant apps, @-mention Connected Agents, `describe-workspace-apps`) without changing `discoverAgents` routing.
  - Home, New chat, and All apps show Pinned apps, Apps, and Agent-Native.com hosted apps sections. The sidebar shows pinned apps, or until something is pinned, three suggested apps, above an All apps link. Every app row has a visible pin button, and pins stay in sync across surfaces. The toolkit apps rail accepts optional `sections` and `onTogglePinned` (pin changes go to the host instead of a whole layout); without them it renders as before.

- 810b9e0: Two writers changing one record no longer silently overwrite each other. Core adds `saveIfCurrent` in `@agent-native/core/save-conflict/server`, which writes only when the record still has the revision the caller read and otherwise throws a typed `save_conflict` carrying the current value, and `saveWithMerge` in `@agent-native/core/save-conflict`, which merges and saves again before asking anyone. Toolkit adds `useSaveConflictPrompt` in `@agent-native/toolkit/app/save-conflict`, the one prompt for when both writers changed the same field. Forms, Clips and Mail use them first.

### Patch Changes

- e3954dc: Docs, the workspace note `create` prints, and the agent's scaffolding hint now say `pnpm exec agent-native add-app` instead of `npx @agent-native/core@latest add-app`, so adding an app runs the workspace's installed CLI instead of downloading the latest Core each time.
- 7c0e9ed: Stop reporting the abort AgentKit raises when a chat client is disposed as an unhandled browser error.
- c410ff4: Export `authorizeAutomationRunNow` from `@agent-native/core/triggers`: the permission check `queueAutomationRunNow` makes, without queuing a run, so a caller that runs in the request can be held to the same rule.
- 01f229f: `set-resource-visibility` takes `resourceIds` to change up to 100 resources of one type in one call. It checks every resource before changing any, puts back earlier writes if a later one fails, and lists each resource as changed or unchanged.
- e9a3946: Dispatch's home page checks which workspace apps you can open in a handful of database queries instead of about a dozen per app, so the app list no longer slows down as the workspace grows. Core gains `resolveAccessMany` to check many resources of one type at once, with the same results as `resolveAccess`.
- af3350d: Report a build step killed by a signal (usually an out-of-memory kill on a small CI host) as its own error issue instead of grouping it with ordinary build failures.
- c410ff4: Export `resolveBuilderOAuthRequestAccessState` and its `BuilderOAuthRequestAccessState` type from `@agent-native/core/server`, so an app's readiness check can tell a saved Builder.io sign-in this deployment cannot decrypt (`unreadable`) from no sign-in (`not_connected`) instead of reading both as "not connected".
- c410ff4: Report a stored Builder.io sign-in that this deployment's encryption key cannot open as `builder_credential_unreadable`, instead of as an expired sign-in (`builder_auth_error`, "Sign in to Builder.io again"). A database copied from another deployment, or a rotated key, now says so.
- 9b9e1bb: Export the collaboration outbox localStorage key prefixes from `@agent-native/core/collab/outbox-keys`, so tests and tools that look for unsent edits match every format the client reads.
- d5dd14b: Export `runInBackground` from `@agent-native/core/server`, so an app can hand best-effort work to the platform's `waitUntil`, or wait for it at most a moment where the platform has none, instead of holding its answer for the whole job.
- 431c15a: Send tool-result images we host, like Design's screenshots, to the Builder gateway as image bytes instead of URLs. Claude models on Vertex refused URL images ("URL sources are not supported"), so a Design chat on Claude failed right after the agent took a screenshot to check its work, and every retry failed the same way. The saved chat keeps the URL; images we do not host are unchanged.
- 221972d: Fix `getDb()` select subqueries (e.g. `inArray(col, db.select(...).from(t))`) throwing "unresolved query chain" on the first query after a cold start.
- aea3de5: Stop refusing agent tool calls that pair `null` placeholders with an empty list, which left models that pad every field, such as GPT-6 Luna, unable to run Design's `generate-design`.
- 264f987: An app can name a tool's card as an embed target without exposing a directory route, by setting `directoryRoute: false` on its `directoryProfile`. Embeds that run in place, the way Claude shows them, now load and keep saving: the shell asks for the app page as HTML, sends a write's body as bytes rather than as a stream, and renews an expired session through the host. When the shell opens a tab itself, it now reports whether the browser blocked it, so a blocked tab no longer counts as opened and an opened one no longer makes the app open a second.
- Release all public npm packages with a patch version bump.
- 9e1d54e: A database failure over MCP now names its driver error code without the query, as in `The database request failed (57014).`. MCP analytics records the same code as the error type. A failure with no well-formed code keeps the plain text.
- 4e36f27: Agent runs no longer end on `write_tool_outcome_unknown` when a write action rejects its input before anything is saved. The framework now watches the database statements and the HTTP requests (any method but GET, HEAD or OPTIONS) a call sends, so a validation error thrown before the first write lets the agent correct the arguments and retry, while a failure after a write still stops the run; a `SELECT` that calls a built-in function with side effects, such as `pg_notify` or `setval`, counts as a write; analytics, error reports, model calls, table locks and the framework's own schema setup do not count as writes. Actions that write somewhere the framework cannot watch, such as a socket, a file or a vendor SDK, call `noteExternalWrite(channel)` before sending, and a write a retry provably cannot repeat can opt out with `withoutWriteObservation`, both from `@agent-native/core/action`.
- 13c7051: `presignS3GetUrl` takes `trustedEndpoint`, so an app whose S3 endpoint comes from its deployment can sign links for a plain-HTTP endpoint such as a local MinIO. Without it, links still need HTTPS. `readS3ErrorText` also no longer throws when an error body fails partway, so a failed S3 request keeps its status in the error message.
- 0b1ae94: Answer every session read on a page load from the shell's bootstrap read, even after the page wraps `fetch`, and add `firstSessionReadAnswer` and `subscribeFirstSessionReadAnswer` so an app can tell whether reads it sent before the session answered still belong to the signed-in account.
- f8879a0: Refuse agent tool calls that pair `null` placeholders with an empty list again, unless the action sets `emptyListsEraseNothing`, so a model that pads every field can't wipe a stored list such as a Content view's hidden columns. Design's `generate-design` sets it and keeps running under GPT-6 Luna.
- dc3a21e: Treat null on an optional action field as "not provided" for every call prepared through `actionCallIntent` (agent loop, MCP, HTTP, A2A, scripts), not only the agent loop. A padded call still refuses when it would clear data: a null on a nullable field, or an empty value that differs from the schema default. Declared read-only calls and empty values equal to the default run. The strip also walks nested unions.
- 2bf999e: New apps and workspaces pin every `@agent-native/*` package to the exact version released with the Core that created them, instead of `latest` or a `^` range. A scaffold made shortly before a new release no longer installs a newer Dispatch, OTel, or Toolkit beside the older Core, which used to crash `pnpm dev` with missing exports such as `appServerPath`.
- 0b1ae94: Read the session again when another tab broadcast a session change while this tab's app code was still loading. The early session read in the document head now records the broadcast marker it was sent under, and the session module compares it when it starts listening, so a sign-in elsewhere that nothing heard no longer leaves the tab on the previous account's session.
- 0b1ae94: Add `sessionReadIdentity()` and `sessionReadIdentityStatus()` to `use-session`, so a request can record whom it was sent as (the session read open when it left, and the transport it went out on) and be checked against the session the tab accepts before its answer is shown. A routine session re-check holds requests sent while it is out until it answers, and keeps what it already accepted shown unless it finds another account. The embed auth interceptor and the MCP host runtime announce a change of fetch transport (`FETCH_TRANSPORT_CHANGED_EVENT`), and the session is read again over the new one. The demo-mode fetch wrapper passes the transport of the fetch underneath through, and the backend wrapper, which sends requests to the app server's origin, has a transport of its own for each transport underneath and server origin, so the page's session answer is never taken for it. Under either, an embed token change still reads as a new transport, and only the current bearer token is kept. `sessionReadIdentity()` takes the transport a request went out on (`{ transport }`) instead of its fetch, and the shell's bootstrap session read records its transport as it is sent (`fetchTransportScript`), so a token that changes before the app takes the answer makes it another transport's. A session answer taken from the shell's bootstrap read ages from when that read answered. A session read that hangs past the retry budget is abandoned without invalidating what is accepted, and the session keeps being read in the background, backing off, until the read it was waiting on answers.
- 0b1ae94: Share a session answer only between reads sent with the same credentials, so a read that carries an embed token is never answered with the page's cookie session, or the reverse.
- bd816b3: Find-and-replace edits that miss only because of spacing around `: ; , < >` (for example Prettier's `padding: 4px` against stored `padding:4px`) now report the stored text as the closest match, and a multi-line quote against shorter content no longer returns an empty hint. The edit is still never applied loosely.
- 8a7ba43: Download first-party templates over HTTPS by fetching only the files they need instead of the whole-repository archive, cutting `create`, `add-app`, and `template sync` downloads from minutes to seconds. Downloads no longer need `git` installed, and they retry for ten seconds when GitHub is unavailable.
- 3bf6395: Add `syncInvalidationsAfter()` to `use-db-sync`, which tells a read that answered with a sync cursor which invalidations sync asked for changes after it, including ones asked before anything watched for that read. Export `getCurrentPollBaseline()` from `@agent-native/core/server` so an action can return the cursor it read at.
- eee07e5: The WebMCP manifest now revalidates behind a host that compresses it. A compressed response reaches the browser with `-df` on its tag and the browser sends that tag back, so the server's exact comparison missed and every load downloaded the manifest again. The comparison now ignores that suffix, so a warm load gets the bodyless 304.
- cb95f4f: Fix `pnpm dev` in multi-app workspaces failing with `spawn pnpm ENOENT` on Windows when only a `pnpm.cmd` shim is on PATH.
- 559011e: Start pnpm through a shell on Windows, where it is a `pnpm.cmd` shim. `agent-native create` no longer says pnpm is missing when it is installed, `agent-native amplify-stream` can run its build, `agent-native deploy` can build a workspace's apps, and Dispatch can add an app to a workspace there.
- 5be202c: Fix background chat runs with image attachments failing with `submission_payload_attachments_mismatch`: the worker no longer re-checks client attachment fingerprints against the sanitized durable dispatch payload.
- 7abe86d: New-workspace-app instructions now tell the agent to keep `configureClientRouterBasename()` in `app/entry.client.tsx`, matching the shipped templates.
- 2fe85f4: New apps scaffolded from the default template serve their root when mounted in a workspace at `/<app-id>`, instead of returning 404. Workspace and starter guidance now points at `configureClientRouterBasename()` for mounted apps and at `agent-native add-app` for adding an app to a workspace.
- 4f32324: `WORKSPACE_DEFAULT_APP` now works from the workspace root `.env` in `agent-native dev` (variables already in the environment still win), and workspace Netlify and Vercel deploys send `/` to that app at build time instead of always sending it to Dispatch.
- 89e73f0: Start a workspace's new app sooner and report it ready only once it serves: a `WORKSPACE_DEFAULT_APP` that isn't created yet starts as soon as it appears (without booting Dispatch), apps that need dependencies share one install, the install no longer stalls without a terminal, and non-browser requests to `/` are answered by the default app instead of a redirect.
- Updated dependencies
  - @agent-native/agentkit@0.224.0
  - @agent-native/recap-cli@0.5.96

## 0.223.1

### Patch Changes

- 915f3ae: Application-state writes no longer send a request per call. Writes made in the same tick go out together on the next one, keepalive writes included: a single write uses its key's route as before, and writes to several keys go as one `POST /_agent-native/application-state` with a `writes` list, which the server applies key by key and answers per key. Each entry sets a value or carries `delete: true`, never both. While a write to a key is in flight, later writes to that key replace each other, so a burst sends the write in flight and the latest value, and every caller gets the latest's result. A write identical to the one in flight, with nothing queued behind it, joins it, unless it needs keepalive and the one in flight went without. Writes with an abort signal and compare-and-set calls keep their own requests and their order. Reads still wait for the latest write, including reads through a tab's explicit key (`navigation:<tab>`) after a write through `navigation`.

  Keepalive requests are packed by encoded bytes to fit the browser's 64 KiB keepalive budget, counting the ones still in flight, compare-and-set calls included; a request that can't fit goes without keepalive instead of failing. Application state and `tryCallActionKeepalive` now share one budget, and actions come first: application state only takes what's left after keeping room for an action body of `ACTION_KEEPALIVE_BODY_BUDGET_BYTES`, so a page's final document save still goes with keepalive when application state flushes at the same time. Once the page starts hiding, waiting writes go at once and later writes are sent immediately with keepalive; on `pagehide`, a keepalive write or delete still queued behind an earlier write to its key goes too, unless a compare-and-set or a write with an abort signal sits between them; it never goes ahead of one of those.

  The server now keeps same-key writes from a page in order. Each page load numbers its writes in the order they're made (not the order they're sent), with an `X-Agent-Native-App-State-Writer` header plus an `X-Agent-Native-App-State-Seq` header (or a batch item's `seq`). The store skips a write or delete numbered at or below the last one it applied to that row from the same writer, so the earlier write landing after a newer one from the same page no longer wins. Writes from other pages, agents, scripts and older clients carry no number and apply as they arrive. A new `write-order` store migration adds the nullable `writer` and `writer_seq` columns to `application_state`.

  When the batch route didn't run (no route marker, and a 404, 405 or non-JSON answer), the client sends those writes one key at a time and stops batching until the page reloads. Writes sent as the page hides only use the batch route once it has answered that page; until then each takes its own route, since the fallback needs the page to live on. Any other unreadable or malformed answer rejects every write in that batch rather than sending them again.

- 5004a95: Show object arguments in words on the MCP approval review and in-client approval prompt. A guest given as `{ email, displayName }` reads as `Dana <dana@example.com>`, with any other detail after it (`(Optional: Yes)`), and any other object reads as its labeled values instead of raw JSON. The review's Details section still shows the stored call exactly.
- 7fea0c1: File upload status asks the user to reconnect Builder when their stored grant can no longer be decrypted, instead of reporting Builder as never connected while every upload fails. A usable private key still authorizes uploads and suppresses the prompt. `getBuilderUploadCredentialStatus()` from `@agent-native/core/file-upload` returns the same answer for app storage status surfaces.
- 7c80c7b: Keep intentionally cleared collaborative documents empty when another editor opens them after a saved snapshot has been adopted.
- cef2cc6: Mark Clips as beta in the shared app status map, so its sign-in page and agent-native.com badges say "beta" instead of "alpha".
- 154a173: Preserve pending collaboration updates and refusal state when the same account's email changes only in casing or surrounding whitespace.
- 78aa74a: The Factory feedback sweep has a dry-run mode: it triages and fixes as usual, but records the reactions and replies it would send instead of posting them, publishes each fix as its own branch, and never opens, merges, or closes anything.
- Release all public npm packages with a patch version bump.
- 1dd4ec7: Run tool calls that pair unused `null` optional fields with a chosen `false`. A valid `false` no longer counts as an ambiguous clear, so the nulls are stripped instead of the whole call being refused.
- 110efd1: Add Content creator, Student and Educator to the onboarding role question.
- 63f7ec2: Emit an `org_domain_joined` tracking event when a user joins an organization through its allowed email domain, so team growth reporting counts domain joins alongside accepted invites.
- ae9651f: Reduce web search latency by resolving independent provider keys concurrently.
- 2b72a23: Reduce latency when loading MCP servers, sharing details, and PowerPoint files by running independent reads concurrently.
- d25e809: Stop retrying a stopped run's thread projection forever when its prompt never reached the thread. The stuck run made every background sweep return 500.
- 7995b72: Keep the Connect AI setup card visible when anything wraps `window.fetch` after the page mounts, such as session replay or error-tracking instrumentation. Agent engine readiness and status-request caches no longer key on the global `fetch` identity; callers that pass no explicit `fetch` now share one store and cache entry per URL, credentials and headers.
- 138c99e: Fewer requests on page load. The WebMCP manifest now carries an ETag with `Cache-Control: private, no-cache`, so a warm load revalidates it with a bodyless 304 instead of downloading it again. A page that sends action writes as it opens can call the new `prepareUiActionCapability()` to mint the UI write capability as soon as a signed-in session is known, so its first write doesn't wait behind the mint; other pages still mint on their first write. A reload inside the capability's reuse window skips the mint, and the remembered capability is forgotten on sign-out and when the account or organization changes.
- Updated dependencies
  - @agent-native/agentkit@0.223.1
  - @agent-native/recap-cli@0.5.95

## 0.223.0

### Minor Changes

- 4fa3202: Add `runtime.apiBaseUrl` (`AGENT_NATIVE_CONFIG_RUNTIME_API_BASE_URL`, or `window.__AGENT_NATIVE_CONFIG__.apiBaseUrl`) so a UI served from another origin can reach the app's server. `agentNativePath()` and `appApiPath()` return URLs on that server, requests addressed to it carry credentials, relative URLs are never rewritten (a host page that embeds the app keeps its own `/api` calls), and framework and template client code now build every server URL with those helpers; and origins in `CORS_ALLOWED_ORIGINS` are matched with the same normalization for credentialed responses and are trusted by the sign-in origin check. Sign-in from such a UI happens on the server and returns to the UI page through `/_agent-native/auth/ui-return`, which redirects only to those allowlisted origins. Preflights from allowed origins now also admit any extra request headers they ask for, and cookie-writing POSTs such as consent accept an origin listed in `CORS_ALLOWED_ORIGINS`.
- 033d9ad: One way to show a comment, in every app:
  - New `CommentBody` from `@agent-native/toolkit/app/review` draws a comment's Markdown: paragraphs, bold, italic, strikethrough, code, links, lists, quotes, code blocks and mention chips, with headings as bold lines. Raw HTML shows as written, so a note like `use <Button> here` keeps its tag; HTML comments stay hidden. Mentions come from a `mentions` list (`@label`, whole words only, or pinned with `at`) or from `@[Name](mailto:…)` text. A label two listed people share stays text, rather than name one of them for both. `renderMention` draws a mention an app's own way; returning nothing keeps the kit's chip. `compact` flattens it to one run of text for previews, with links shown as text and chips in the line's size and color, so they read on a dark card. Past 20,000 characters, or from a paragraph nested or tangled far past what people write (brackets, quotes or list markers more than 16 deep, more than 1,000 emphasis markers in one paragraph, or brackets the parser would spend long looking back for), the rest shows as plain text, so one comment can't stall the page. Code in a fence doesn't count, and rather than split a code block at 20,000 characters, the plain text starts before it. If drawing a comment fails, it shows as written instead of breaking the list it sits in.
  - `ReviewCommentItem` uses it, so review comments keep their lists, quotes and code blocks, and mentions show as chips.
  - New `commentPlainText()` and `commentExcerpt()` from `@agent-native/core/review/plain-text` turn a comment into plain text for emails and webhooks. They read the comment with the same Markdown parser as the renderer, so the text matches what the comment shows. The kit's reply and mention emails quote comments with them, so they no longer show Markdown markers or `@[Name](mailto:…)`. `COMMENT_MARKDOWN_LIMIT` and `splitCommentAtMarkdownLimit()` from the same module give the cut both use.
  - `InlineMarkdown` shows a protected span's own text inside inline code and code blocks, instead of its placeholder link. A new `showRawHtml` option shows raw HTML as text rather than skip it, with its HTML comments cut out.
  - Toolkit now requires Core 0.223.0 or newer, because `CommentBody` uses Core's comment plain text.

- f527363: The share popover is one panel: an invite field for people, groups and org agents, one "People with access" list, general access ("Only people invited", "Anyone at <org>", "Anyone with the link"), and a footer with Copy link and a Send to menu. Roles read "Can view", "Can comment", "Can edit" and "Can manage access", and Remove access moved into each row's role menu.

  Org service principals can now be shared with like people: `list-resource-shares` returns `agents` for owners and admins in the resource's org, marks agent rows with `agent: true`, and resolves people's profile names into `displayName` and `ownerDisplayName`. Resources locked to their org accept live agents of that org, and agents are never emailed.

  Breaking for `ShareButton`: `agentTabContent`, `peopleTabLabel`, `agentsTabLabel` and the `secondaryShareUrl*` props are removed. Pass a `sendTo` prop (`openInAgent`, `items`, `copyAgentPrompt`, `openMcpSettings`) instead. `shareUrlPlacement` and `shareUrlDescription` no longer affect rendering.

  `writeClipboardText` keeps its fallback copy inside the open dialog or menu, so copying from a popover no longer closes it when the async clipboard is unavailable.

  `registerShareableResource` accepts `agentRead: { actions, idParam? }` naming the MCP tool that reads one resource. `list-resource-shares` returns it, and the share panel then offers Open in Claude, Open in Claude Code, Open in Codex and Copy agent prompt with a prompt that sends the agent to the app's MCP server. Analytics, Assets, Brain, Design, Forms, Plan, Slides and Slides 2 declare it.

- 5761203: Builder Workspaces support. When `BUILDER_WORKSPACE_PROJECT_ID` is set, the workspace's apps are built in Builder: Dispatch's create-app surfaces (the create-app popover, `/new-app`, Build app, community install and template remix) link to the workspace in Builder, and app-creation actions return a `builder-managed` result with that link instead of creating anything. Core adds `getBuilderWorkspaceProjectId` / `getBuilderWorkspaceUrl`, an opt-in preview step (`WORKSPACE_PREVIEW_JOIN_ORG=1`, development + `AUTH_DISABLED` only) that adds the dev account to the workspace org, a `guard:workspace-app-scope` script in the workspace template, and Builder-compatible app id validation in `add-app`.

### Patch Changes

- 3a2fa31: Support awaited action send and navigation read gates, POST-based action queries and fresh feature-flag reads on mount. Preserve aborts and propagate gate failures.
- 7c3cfbb: Keep AgentKit run readers attached while a cancel is in flight, so a turn whose event stream closes before the cancel settles still delivers its `run.cancelled` event instead of ending with "event stream ended without a completion".
- d32865c: A file path that isn't an upload reference, or no path at all, is now a normal tool error the agent corrects instead of a stop that ends the run. Stops for a missing, expired or inaccessible upload now say to attach the file again instead of listing credentials, roles, connected accounts or approvals.
- 82ca04d: Keep assistant text blocks separate across an auto-continue, in the live chat and the persisted thread.
- 3a2fa31: Add bounded provider response limits, catalog locale restrictions, and server-side data widget validation and reasoning defaults.
- 26745fa: A Builder.io upload that gets a 401 when the token can't be refreshed is now reported as rejected credentials, so Clips asks the user to reconnect storage instead of showing a retryable "refresh and try again" error.
- 2f2ea8f: Give every 400 from the agent chat request handler and the background `_process-run` route a `code`, so a background worker failure reads `Background worker returned HTTP 400 code=<code>` instead of a bare HTTP 400 and says which request check failed. Messages and status codes are unchanged.
- 2428fde: Deleting a review thread's first comment now deletes the whole thread, replies included, instead of leaving the replies behind with no comment to hang them on. Only an editor, or the author of a thread that holds no one else's reply, may do it, and `list-review-comments` reports that per thread as `canDeleteThread`. The check runs inside the delete, after the thread is locked, so a reply that lands at the last moment is checked too, and a reply can no longer be added to a thread that was deleted, even while the delete is running.
- 3a2fa31: Define optional validated native capability manifests, a typed desktop bridge and doctor checks.
- 252c80b: Expose the existing migration database URL resolver so app release commands can open direct connections for concurrent index builds.
- 23cf2ea: Build each app faster. The resource icon picker's Tabler chunks now carry icon data instead of importing every icon component, so an app's client build handles about 3,200 modules instead of 9,200, and the picker's icon chunks are about 20% smaller. Core's stub and shim Vite plugins declare hook filters, so the bundler no longer calls into them for every import. Icons render exactly as before.
- 9a70043: Keep feedback sweep Slack replies scoped to claimed and investigated reports.
- 17abb90: Feedback sweep skill: account for every candidate a source helper returns, treat a broken setup as something to fix rather than an attempt, and wait for CI in one long blocking call.
- cedda31: Feedback sweep skill: the Slack helper returns every unmarked root unfiltered, the main thread triages and claims every Fix report, and the recap counts roots seen, claimed, and left.
- 1a4191a: Expose the configured first-run credits experiment in onboarding profiles.
- ee6264c: `sendFusionBranchMessage` now reports a run as completed only when the app agent's last turn ended the run. A `done` event marked `autoContinue` is followed by more turns, so a stream that ends after one is reported as unconfirmed rather than finished. Add `isFusionDevServerServing(previewUrl)`, which tells whether a branch's dev server is serving pages. A container `ensureFusionContainer` reports as ready can still be starting its dev server. `ensureFusionContainer` errors now carry `errorSource`: `container` when the container reported it failed, `request` when the call to Builder failed.
- 2428fde: Google's generic default silhouette (`/a/default-user`) is no longer served as a person's profile photo, so an account with no photo shows initials instead of a stock icon. A silhouette saved before this change is ignored when the avatar is read.
- 92d54bb: `@agent-native/core/server` reads Google's public font catalog with `readGoogleFontCatalog`, listing every family with the weights and italics it ships, most popular first. The toolkit font picker searches that whole library, previews each family in its own face, and loads any catalog family on the canvas through `ensureGoogleFontStylesheets`.
- 808ef4e: Spin the Google sign-in button loader on the inline-styled sign-in page.
- 2f2ea8f: Give every array in an in-app agent tool schema an `items` schema, as MCP already does. A `z.tuple` field (only `prefixItems`) made OpenAI reject the whole request with "array schema missing items", so Design chats that loaded `edit-native-shader` failed on every retry.

  `@agent-native/core/testing` adds `listAgentToolSchemas`, `AGENT_PATH_PROVIDERS`, and `listAgentTools()` on `loadTemplateMcpConformance`, so a template spec can hold its in-app agent tools to the Anthropic and OpenAI rules as well as its MCP catalogs.

- Release all public npm packages with a patch version bump.
- 7704185: Preserve PostgreSQL quoted bodies and identifiers when splitting migration statements.
- d7a6890: Route each Netlify workspace app's OAuth discovery requests to that app. Dispatch's `/.well-known/*` function path overlapped the apps' own discovery paths, and Netlify picks the function whose name sorts first, so apps after "dispatch" (for example `sales-tools`) advertised Dispatch's authorization server and MCP clients could not sign in to them.
- 7138000: The Comments & Review Kit guide documents the shared comment send key: Enter sends, Shift+Enter starts a new line, Cmd/Ctrl+Enter sends too, and nothing sends while an input method is composing.
- 3a2fa31: Reject routes and agent streams when organization membership cannot be confirmed.
- 3a2fa31: Keep explicitly private action inputs, results and derived same-turn content out of durable chat history, execution journals, audit payloads and traces while preserving live delivery. Preserve privacy flags through action discovery. Support request-specific follow-up suggestions, validated data widgets and complete draft resets across live and reloaded transcripts.
- 3a2fa31: Keep approved private results available to the current model while omitting durable approval keys, trace prompts, and context manifests.
- 3a2fa31: Preserve private-action provenance across retries and later requests, omit sensitive durable payloads, and retain full live tool results.
- 3a2fa31: Protect private tool execution recovery against mismatched or unverifiable prior calls.
- 2bdaaca: Include actions created by define-prefixed wrappers in the generated action registry.
- 3e1db3b: Remove the unintended Slides 2 template and its framework registrations.
- eacd478: Reply emails from the Comments & Review Kit now reach everyone in the thread on busy resources. The kit used to look for a thread's people among the resource's first 200 comments, so on a design or page with more comments than that, people in newer threads got no email; it now looks them up by thread with `listReviewThreadParticipantEmails`. Deleting a review comment now clears its text, mentions, anchor (which can quote the text it points at), image attachments and any resolution note, as apps that remove the row do, and so does deleting a thread for each reply it takes along. The comment box's mention parser reads the characters beside each `@` without copying the line, so loading a long line with many `@` signs into the box takes linear time.
- 2ab8632: `/runs/active` now reports `retryable` for an errored run, so a client can skip its automatic retry when the provider rejected the request and resending would fail the same way. The chat client, the server's continuation checks, and error formatting now share one check for a rejected request.
- 3a2fa31: Support scoped workspace OAuth consent, account-bound reconnects and concurrent flows. Record actual granted scopes and preserve application-specific connection readiness.
- 3a2fa31: Keep scopeless OAuth providers connected when an application grant has no scopes, while retaining missing-scope checks for providers that require them.
- 3a2fa31: Persist private approval history under the server-created approval ID instead of a deterministic digest of tool input. Bind approval grants with server-keyed digests so stored rows cannot be checked against guessed input offline. Existing pending grants from before this change, or grants whose server encryption key rotates, require a new approval; live approval and exact-call checks remain in place.
- 3a2fa31: Add reusable chart schemas and optional UI controls while preserving current framework defaults.
- 3a2fa31: Tighten shared audit and SQL boundary types, preserve scoped connection updates, and localize sign-out cleanup errors.
- ab15bf1: Close four gaps left after the server shutdown fix. A Google Docs document whose comment check fails is checked again on later polls (up to five) instead of being skipped for good once the change cursor moves past it. The Drive watch-channel stop request times out after 10 seconds, so a stalled request can't hold up turning Docs off. Shutdown now waits, within its existing 5-second limit, for sandbox runs this process is executing before a dev server closes their database. A closing dev server waits at most 5 seconds for its PGlite database before exiting without it.
- 3a2fa31: Add scoped connection discovery preferences, transaction-aware user setting updates, and registered sign-out cleanup.
- d8f90cd: Repair unused union-branch transport placeholders and refuse ambiguous input before it can clear unrelated fields. Stop repeated failed tool calls across parallel batches and continuations, preserve a visible failure explanation, and retain progress messages while retrying a stalled model request.

  Stop plan-mode write rejections through the same failure handler, with a visible instruction to approve the plan and switch to Act mode.

  Keep cached reads from resetting failure counts, including when rebuilding a continuation from durable results. Admit parallel calls within the remaining equivalent-error budget and retain the failure explanation when model closeout is empty.

  Keep equivalent-error counts under exact tool names, so colon-containing names cannot share a budget or retain each other's errors across a mutation.

  Preserve provider error statuses and recovery guidance when computing repeating-error keys; discard only recognized validation argument echoes.

  Skip normalization for oversized errors to bound synchronous parsing work while preserving their full diagnosis; the per-tool failure cap still stops varying errors.

  Recognize complete terminal JSON validation echoes when no parameter signature is available, while retaining malformed payloads and trailing recovery guidance.

- a0356c6: Lower the default usage alert from $100 a day to $20 a month, and move defaults still at $100 a day to the new limit. `USAGE_ALERT_DEFAULT_MONTHLY_USD` replaces `USAGE_ALERT_DEFAULT_DAILY_USD`, which stays as a deprecated alias.
- 3a2fa31: Reject unverified organization scope even when a session supplies an organization ID, and retain required Google identity scopes during API-specific OAuth consent.
- 3a2fa31: Add the Zoom provider API catalog and bounded OAuth token refresh support.
- Updated dependencies
  - @agent-native/agentkit@0.223.0
  - @agent-native/recap-cli@0.5.94

## 0.222.2

### Patch Changes

- 6eed332: Mark the `agentNative.chatRunning` event for a run this client just started with `reason: "run.submitted"`, so apps can follow a submitted message's run without a successor link. `readAgentRunStatus` also reports `awaitingRedispatch` when a run is waiting for its continuation.
- d11cfc3: Add default English copy for the chat setup card's Connect Builder.io button and the composer placeholders, so hosts without the toolkit catalog no longer show humanized key names.
- aa877cf: Feedback sweep skill: read sources with cheap closed-after helpers, run fixes on fresh helpers, require the second opinion before the PR, wait for CI with one blocking command, drop a fix after two review rounds, and include older threads with a new human reply.
- 56b7564: Use the Builder.io credits that Fusion injects into a project's preview, so the preview chat works without asking the project owner to connect Builder.io again. When a deployed credits pair is refused by the runtime, the agent engine status reports `builderCreditsRefused` and the server logs it once.
- Release all public npm packages with a patch version bump.
- 568b298: Add an owner-only Builder backup status inspection that reports bounded metadata without downloading branch files.
- 1e5a64b: An SSR route can shorten its own shared-cache window with the `SSR_MAX_AGE_HEADER` response header. The handler removes the header and only ever lowers the deployment policy; `0`, or a value that isn't whole seconds, stores nothing.
- Updated dependencies
  - @agent-native/agentkit@0.222.2
  - @agent-native/recap-cli@0.5.93

## 0.222.1

### Patch Changes

- 86af196: Add `registerBuilderBranchProject`, a host hook that names the Builder project a code-change handoff targets, read through the new `resolveBuilderHandoffProjectId`. Realtime channels and Builder status keep the deployment's project. The Send to Builder card now sends the browser tab id so a host can find the open view. Design registers the hook under Builder identity so the Builder agent works on the project of the open design.
- Release all public npm packages with a patch version bump.
- b6a2ddc: Add a reusable, signup-assigned question-intake experiment seam for agent runs.
- b6a2ddc: Skip duplicate schema readiness checks inside background run transactions.
- 25daf38: Expose bounded stage codes when Builder branch readback cannot be verified.
- Updated dependencies
  - @agent-native/agentkit@0.222.1
  - @agent-native/recap-cli@0.5.92

## 0.222.0

### Minor Changes

- 39707a7: Add `getAdditionalSession`, `getAdditionalBrowserSession` and `clearAdditionalSession` auth options: an extra identity source consulted before the built-in sessions that, unlike `getSession`, does not replace them. A request the provider does not recognize resolves as it would without it, and the built-in sign-in routes stay mounted. A provider that throws refuses the request (503) rather than falling through to another identity, and an explicit bearer credential outranks the cookie provider. `clearAdditionalSession` runs on sign-out and sign-out of all sessions. The additional identity hooks are ignored when `getSession` is configured, because it takes over every session.

  The delegated Builder credential hook (`registerDelegatedBuilderCredentials`) may now return a promise, so hosts on serverless can keep the credential in shared storage. It can answer `"none"` for a host-managed user with no credential, which stops every fallback (including deployment and gateway credentials), and a thrown error is a failed lookup.

- e898337: Add an `eagerInputStreaming` option to `defineAction`. Actions that set it are sent to Anthropic models with `eager_input_streaming: true`, so their tool input streams as the model writes it instead of arriving one complete argument at a time. Use it for actions whose input is a large payload the UI renders progressively. Streamed input can be invalid JSON when a response is cut off.

### Patch Changes

- 29e85ab: Files attached in one app now reach the app it delegates to over A2A. `call-agent` takes an `attachments` list of uploaded file URLs, `callAgent()` sends them as A2A file parts, and the receiving app treats them like files attached in its own chat: its `prepareRequest` hook can save them, the model can read them, and actions see them in `ctx.attachments`.
- 07a33fb: Keep Builder OAuth grants retryable after transient refresh failures and report the connection as unavailable until refresh succeeds.
- 4f1ea92: Clear collaborative presence when a page exits and resume it safely after back-forward cache restoration.
- 9156ae9: `useCollaborativeDoc` can keep a doc's unacknowledged updates in localStorage. Pass `durableUpdates: true` and the edits survive a refresh, a closed tab, or a stretch offline: they are sent again when the doc next opens for the same account, and as soon as the browser is back online. `durableUpdatesFailed` turns true when the browser refuses to store an update. `onUpdateAcknowledged` receives each server acknowledgment, including its live-copy outcome, only while its original document and account subscription remains active. In durable mode, an update the server refuses as too large (HTTP 413) is no longer resent forever: a refused batch of updates is sent in halves, and once a single update is refused the client stops sending updates and `updatesRefused` turns true, with the updates still unacknowledged and kept. Other callers retain their existing retry behavior.

  Applications that depend on live-copy derivation can also pass `requireLiveCopyOutcome: true`. Each update captures that requirement when it is queued; later subscription changes do not rewrite it. All newly kept updates use a versioned outbox record that preserves each requirement through reload and that older clients leave alone. Previously written v1 bytes retain their adoption compatibility. Strict bytes remain pending through unsubscribe and the final keepalive until a current strict subscriber for the same document and account handles a known outcome. Ordinary bytes clear on their normal acknowledgment even after a strict subscriber arrives. A retained strict predecessor is delivered before an ordinary successor without releasing its outcome custody or inflating the successor's request. A flush remains unconfirmed while any strict bytes are unconfirmed.

  A tab keeps an exclusive Web Lock for its outbox owner. Reopening a doc adopts another owner's bytes only while holding that owner's available lock and rereading the entry; a live or frozen tab keeps its edits until it wakes. When the browser cannot check ownership, other entries stay untouched and `durableUpdatesFailed` is set instead of replaying them.

- 9b40458: Dev agent chat no longer imports every file in an app's `scripts/` folder while discovering actions. A CLI script with side effects at the top level, such as one that closes the database, used to run on every `pnpm dev` boot. Put actions in `actions/`.
- f3c0f47: Keep queued submission promotion claims alive while run admission is pending.
- b4774af: Keep terminal Factory items closed during pull request approval recovery.
- 82db457: The Factory feedback sweep now treats issues from its error sources (such as Sentry and Analytics) like Slack reports, needs a real reproduction attempt before marking a report as needing a person, opens its PR only after every claimed report has been tried, re-reads every thread it owns so a newer reply after its 🎫 isn't missed, and looks back 5 days for open items as well as new reports.
- 8cc1884: Factory's feedback-sweep skill now asks for a reproduction and a before/after proof for each fix.
- 8434495: Check durable abort state before dispatching a recovered harness run and require the canary prompt to match its submitted turn.
- c038e00: Apps can now show content the agent is still writing. `@agent-native/core/client/generation-stream` follows a tool call's arguments while they stream (`useStreamingToolInput`, or `useStreamingToolInputs` for every call one response writes), parses incomplete JSON and HTML, and patches the preview in place. New elements are drafted the way a designer blocks out a layout: each nesting level's frames trace in, then the content fades in beneath them. The AgentKit chat now forwards streamed tool input to the page instead of dropping it. `@agent-native/toolkit/app/generation` adds `GeneratingFrame`, `GeneratingLabel`, and `StreamingHtmlFrame`, which hold the final size, outline the work in the selection color with a wash over the label, and show a failed call as failed rather than finished.
- f9ae09a: HubSpot workspace connections now record the scopes HubSpot actually granted. HubSpot returns them as a `scopes` array, which was ignored, so every connection showed the catalog's read-only list even when its token could write. The HubSpot connection also no longer sends a fixed scope list: HubSpot grants the scopes configured on the HubSpot app, so that app is the single source of truth. A new `list-workspace-connection-scopes` action lets any app, its agent, or an MCP host see which scopes the current user's connections hold before calling a provider API.

  A user's own HubSpot connection now also powers HubSpot's MCP server in every app it is granted to, with no second sign-in. The token is resolved for each MCP request and never stored on the server config; organization-shared and other users' connections are never used. The generic `provider-api-request` agent tool is now read-only for HubSpot: reads (including search and batch reads) still work, and writes go through HubSpot's MCP tools or app-defined actions. Those reads include HubSpot's date-based API versions (`/crm/objects/2026-09/...` and `/crm/2026-09/objects/...`), and the provider API skill now tells coding agents to write new HubSpot code against a date-based version, the only kind that applies the portal's required-property rules to API writes.

- 51e8de9: `getAgentChatSubmitTarget(submitMessageId)` returns where a submission was routed: its chat tab and, when the routing chat knows it, its conversation thread. `reportAgentChatSubmitTarget` takes that thread as an option, and the multi-tab chat passes it. Code that mounts after the one-time target event can still find the route. Slides uses it to keep tracking a new deck's generation when the editor route loads after Home sends the prompt.
- Release all public npm packages with a patch version bump.
- bfe10ff: Retry transient Builder failures, report incomplete runs as typed errors, and add privacy-safe prompt metadata and page-leave tracking across apps.
- 11f79c3: Preserve safe error identity in background worker failure diagnostics.
- 7e08199: Restyle the review comment thread to the new design and add the building blocks Design's canvas card now shares with the sidebar:
  - New exports from `@agent-native/toolkit/app/review`: `ReviewThreadCardFrame` (360px card with title bar), `ReviewCommentItem` (root and reply variants), `ReviewThreadMenu`, `ReviewReactionBar`, `ReviewAuthorAvatar`, `ReviewMentionChip`, `ReviewMentionPicker`, `ReviewAgentMark` and `resolveReviewAgent`.
  - Agent-authored comments show an `Agent` badge and a brand mark. The mark is chosen from the author name (Claude, Claude Code, Codex), and any other agent gets a neutral mark.
  - Replies show the relative age next to the name and the clock time on the right, with a react button and reaction chips under the body. Every comment, including the first, has that react button and those chips. Chips show a count from two reactions up, and 🔥 joins the default reactions.
  - `ReviewCommentComposer` is now an editor with inline mention chips and a toolbar for emoji, mention and image. The text it submits and the `mentions` it reports are unchanged. New optional props: `variant` (`"expanded"` or the collapsed `"reply"` pill) and `attachments`. The "Send to agent" button renders only when `agentAction` or `showAgentAction` is passed.
  - `ReviewThreadMenu` reads Send to agent, Suggest changes, Reply in thread, Apply changes and resolve, Copy link, Delete thread. The four agent items show only when their handler is passed, and `agentActionsDisabled` turns them off while a hand-off runs. Edit and Mark as unread stay available as optional items.
  - The review editor's Tiptap packages are declared in the toolkit's eject manifest, and the migration manifest points `isTrustedReviewAttachmentUrl` at its new home, `ReviewCommentItem`.

- f8c2ba6: A reply the agent rewrote after a final-answer check now shows once. Before, the chat kept the rejected draft and added the rewrite to its end, and a reload showed the rewrite again as a second reply. Now the draft leaves the screen when the server discards it, and a run that fails after a discard no longer leaves the draft behind. A reply the agent sends together with its follow-up suggestions is now the final answer. Before, the server erased it and asked the model again, which wrote a short recap of a reply that was no longer on screen. A streamed reply with a reasoning part is now replaced by its saved reply like any other. While a turn is still working, its steps stay in one live row above the reply, even when the agent writes a line between steps. Before, each such line closed the steps above it into a "Worked for" row while the agent kept working, so the turn showed two rows. Lines the agent writes between steps also show as separate lines while they stream, instead of running together.

  AgentKit adds a `message.replaced` event, which swaps the parts of a message that is still streaming.

- 78fa714: Workspace app mounts keep embedded credentials and browser tab identity scoped to the resolved mount. Successful agent navigation refreshes only the originating tab's route state, and resource views stay current when Vite serves duplicate Core module instances.
- 4b21c39: Tool calls rejected for invalid arguments now record which argument fields failed, as paths without values, in the generation's tool entries and the per-tool `$ai_span` event. `$ai_span` also carries `error_class` and `outcome`.
- 3901677: Verify Builder branch files through authenticated full-backup readback, revision and byte-integrity checks, and exact reviewed community-template hashes. Add an owner-only verification action without enabling community installs.
- 78fa714: Keep MCP app embed credentials scoped to the resolved workspace mount.
- 2d58749: Workspace provider OAuth start (`/_agent-native/connections/oauth/<provider>/start`) no longer stores a connection under the hard-coded app id `creative-context` when the request omits `appId`. It now uses the current app's identity (`app.workspaceId`, then `app.id`), so the connection the user approves is granted to the app that started the flow. For non-Sigma providers, an unresolved app id or invalid `appId` returns 400. Sigma returns 403 when the current app cannot be resolved, the requested scope is not user-scoped, or a supplied `appId` does not match the current app.
- Updated dependencies
- Updated dependencies [f8c2ba6]
  - @agent-native/agentkit@0.222.0
  - @agent-native/recap-cli@0.5.91

## 0.221.0

### Minor Changes

- cc341a4: Add per-app theme family opt-in, URL pinning, and a Builder-only Appearance switch.
- a726401: Add a typed Decisions API with route-aware capability reporting, verified Jev and OpenAI score support, bounded inputs, provider-order validation, credential-aware cancellation and timeout handling, and validated evaluation metrics with target-recall threshold selection.
- 7199312: Make MCP Apps cards in Claude, ChatGPT and other chat apps a per-person lab, "App cards in chat apps", that anyone can turn on in Settings → Labs. Every app that mounts an MCP server lists it, off by default. Breaking: the `AGENT_NATIVE_MCP_APPS_INLINE` and `AGENT_NATIVE_MCP_APPS_INLINE_ALLOW_EMAILS` environment variables are removed and no longer turn cards on; the server logs one warning if either is still set. People who relied on them turn the lab on and reconnect the app in their chat app. The ChatGPT app-directory catalog and first-party callers still get cards without the lab.
- 12a91c6: Show MCP approval reviews inside the app, in its own theme and components. When a signed-in reader opens a review link, an app that opts in now sends them to its home page, with the grant id in the URL fragment (`#mcpApproval=<id>`). The fragment survives the redirects that apps' home routes often make. `AppProviders` then shows the review in place of the app: who the call reaches, every argument, times in the reader's time zone, the client that asked and when it was connected, and a warning when the identical call already ran. It leads with who asks and for what ("Claude Code wants to create event"), and after a decision it keeps one line naming the request. Email addresses wrap only after their "@", never inside a name. Approve and Deny go through the same framework route and token as before, and a decision whose answer is lost is checked against the grant's state before the review says it wasn't saved. At a pending or approved review's deadline, the review asks the server for its state, timing the deadline on the server's clock, so a device clock that runs fast or slow doesn't end the review early or leave it showing "approved" late. The review is shown only in a top-level window, never under `sessionBypass`, on a public page or in another app's document. It sits outside the phone hand-off and first-run onboarding. Sign-in still happens at the link itself, so the link works after sign-in. An app whose shell renders `AppProviders` opts in with `createAgentChatPlugin({ mcp: { appApprovalPage: true } })`, or `appApprovalPage: true` on `mountMCP`; every bundled template and Dispatch do. Without it, a review link keeps the framework's plain page, which works in any app. In an app whose custom authentication has no `getBrowserSession` hook, the review says the app can't confirm the reader's sign-in instead of asking them to sign in, and the route's `401` carries `reason: "sign-in-unavailable"` to tell the two apart. The review's JSON now includes `locale` and `servedAt`, and `@agent-native/core/client/mcp-approval` exports the browser helpers that read and decide a review. On every approval surface (this page, the plain page and the in-client form), a field the summary already shows is left out of the field list but kept in the details: the call's one recipient argument when it holds only addresses (a call that names people under several, such as `to` and `bcc`, keeps each, so the reader sees who is copied how), and a time zone that a time in the summary already shows. A value the schema lists as a choice, including a boolean, reads in words (its `oneOf` or `anyOf` title, or else the enum value split into words, so `externalOnly` reads "External only", while a value that isn't an identifier, such as `America/New_York`, stays as written), and a time zone field reads by name ("Pacific Time"). A time whose zone shares the reader's offset but is another zone, such as London and Lagos in October, also shows the call's own time, naming its zone in full ("United Kingdom Time"), since that zone's own row is left out. `mountMCP` refuses `appApprovalPage` with a route prefix other than `/_agent-native`, the only one the app's review reads.
- 8254996: Let people approve an MCP call to a `needsApproval` action in the app when their MCP client can't show an approval prompt, or declines or cancels it. The call returns a normal tool result with a link to a review page. The page reads only the browser's sign-in cookie, requires the same user, organization and app, and shows the stored arguments in the reader's time zone. Approve and Deny are same-origin POSTs with a per-user token. When a decision's response is lost, the page asks for the grant's state before saying the decision wasn't saved. After an approval, the identical call runs once within ten minutes, in the app that asked. A grant's stored arguments are cleared once it is used, denied or expired, by the recurring sweep or, on a long-lived server, its own timer. Stored call arguments (the audit log, approvals, A2A activity) now also redact a credential inside ordinary text, including complete authorization values and quoted credential values with spaces or escaped quotes. A word alone on its line after `Authorization:`, such as `Bearer` or `"Api-Key"`, also redacts the next line when that line reads as its credential (one token, quoted or not, or `name=value` parameters); a line of prose or one that opens another field (`Body: …`) stays readable. The page shows every recipient and argument whole, counting each address in a recipient string that lists several (`ana@example.com, Bo <bo@example.com>`), and says when the server had to cut the stored arguments. The in-client form prompt uses the same summary, says how many recipients and fields it leaves out, and links the page when it shows less. Links use the route the MCP server is mounted under, where the auth guard lets the page through, and use only configured origins for absolute public links. Configured app, trusted and gateway origins take precedence over platform URLs; without a configured origin the link is relative and explains, in the owner’s language, how to resolve it against the connected MCP server’s origin and configure `APP_URL`. Platform-only deployments prefer the main `URL`, using `DEPLOY_URL` only when it is missing. Loopback inbound origins are used only without a public origin. Signed continuations cover both the review window and the subsequent use window, while stored grants enforce expiry and one-use consumption. A new `zonelessTimes: "calendar"` action option says that a date-time with no offset or zone is read in the calendar's own time zone. A time its zone skips, such as 2:30 AM on a spring-forward day, is shown as written instead of as another hour. The audit log records page approvals as `mcp-review`. `registerAuthPublicPaths` accepts a `:name` segment for one path segment, with a `:name(uuidv4)` constraint for lowercase UUID v4 grant IDs. Review routes register their canonical framework path with that constraint. Object values in approval summaries retain their full stored fields. An app with a custom `AuthOptions.getSession` signs readers in on the review page only through the new cookie-only `AuthOptions.getBrowserSession` hook; without it the page says the app can't confirm the reader's sign-in, and its data and decisions return `401` naming the missing hook.
- 844cc67: Add S3-compatible private-blob storage (the workspace's own bucket or a hosted private bucket), byte-range reads, and expiring read links for private blobs.
- 7dc6e11: Expose refusal and per-question invalid-response outcomes from shared decisions.
- 2e8f454: Make action results a typed, enforced contract. An action that declares `outputSchema` now defaults to `outputErrorStrategy: "strict"`: a result that does not match fails with `ActionOutputContractError` (`errorCode: "output_contract_violation"`) instead of logging a warning and returning the unchecked value. Pass `outputErrorStrategy: "warn"` to keep the old behavior while you fix a schema. `defineAction` now infers the action's return type from `outputSchema`, and its `run` must return a value the schema accepts, so a drifting result is a compile error. `outputErrorStrategy: "fallback"` and `outputFallback` are deprecated, because a fallback hides a broken result behind a plausible one. New `defineActionErrors(...codes)` declares an action's closed set of error codes; its `fail` and `noWrite` accept only those codes, and passing it to `defineAction` as `errors` publishes them as `errorCodes` on the definition. The CLI sources are now type-checked under `strict`, which fixes `agent-native agents list --app` and `--capabilities` throwing a `ReferenceError`. The shared `tsconfig.base.json` and the scaffolded workspace base now turn on `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, and `noFallthroughCasesInSwitch`. An app that extends `@agent-native/core/tsconfig.base.json` gets them on upgrade; set any of them to `false` in the app's own `tsconfig.json` to keep compiling while you fix the errors they report.

### Patch Changes

- aed733b: A2A `tasks/cancel` now returns error -32002 (TaskNotCancelableError) for a task that is already completed, failed, or canceled. Before, it overwrote that final state with `canceled`.
- aed733b: A2A `message/send` and `message/stream` no longer overwrite a task that `tasks/cancel` already canceled. If the handler finishes after the cancel, the response is the canceled task.
- aed733b: Add `checkActionProperties` at `@agent-native/core/action-properties`, which generates inputs from an action's zod schema and checks its return values, errors, and input validation. `fast-check` is an optional peer dependency for it.
- b5e5579: Preserve active execution journals and dispatch history across retries.
- b29ed61: Add `additionalJobAppIds` to `createAgentChatPlugin`: job `appId` values the app's scheduler runs besides its own `appId`. An app can label some job files this way so that an older build, which runs only its own `appId`, skips them. The scheduler lease, run history and health rows stay under `appId`. `queueAutomationRunNow` takes the same list for **Run now**, and `jobBelongsToApp` takes it as an optional third argument.
- f717042: Add a Select button to the agent composer. Apps register on-screen objects with `useAgentSelectable` or `useAgentSelectableSource` from `@agent-native/toolkit/app/agent-select`; in Select mode the user clicks objects to add or remove them as context chips, and Esc exits. Picked objects are listed in a `Selected objects` context block as the agent's target set and mirrored to the tab-scoped `agent-selection` application state key.
- 0ab7e59: Make the docked agent panel work at narrow widths:
  - Below 384px of panel width the chat tabs become one switcher: the current chat's title opens a menu with New chat and every open chat, with a check on the current one and a close button per row. From 384px up, tabs keep a 112px minimum and a 200px maximum, scroll with faded edges, and show an "N more" menu when some are out of view.
  - The panel's minimum width is now 320px (`AGENT_SIDEBAR_MIN_WIDTH`), held by the panel itself so a host layout yields space instead of squeezing it. Dragging the resize handle below it holds the panel at 320px.
  - The model chip keeps its natural width in narrow composers and shrinks only when the toolbar runs out of room, so short names such as "Haiku 5.5 Medium" no longer truncate at 320 to 383px; the effort stays visible when a long name truncates.
  - Home and End on the resize handle jump to the narrowest (320px) and widest panel.
  - `AgentToggleButton` starts from the panel's current state, so a panel opened from a link no longer leaves the header toggle showing as closed. Core exports `getAgentSidebarState()` for controls that mount after the panel announced its state.

- 0ab7e59: Keep agent sidebar widths on the 8px grid: the drag ceiling is now 704px, the wide preset snaps to a multiple of 8, and `snapAgentSidebarWidth` is exported for hosts that resize the panel.
- 0ab7e59: Polish the AgentKit chat experience:
  - Composer buttons keep their styles (stop, send hover, voice recording, attachment thumbnails), and composer controls sit on the 24px size ramp.
  - The transcript and composer share one centered lane, and jump to latest is visible again.
  - Existing threads load behind a skeleton instead of flashing the empty state. A failed load shows a Retry, not a blank new chat.
  - Markdown tables scroll instead of overflowing, and server-rendered links hydrate cleanly. Prose cells wrap within the lane at a readable minimum width while short cells stay on one line, so long answers in tables no longer scroll sideways.
  - Stop reports a failed cancel and re-enables for the next run.
  - Text and icon contrast meets AA in light and dark.
  - Fewer console warnings.
  - Guided questions show only the caller's options, drop the default description and eyebrow, and show progress in the submit label. Explore and Decide rows are opt-in.
  - The page chat header shows one New chat icon button instead of a labelled pill.
  - AgentKit's stylesheet is one `@layer components` cascade layer, so host and design-system utilities win over its defaults.
  - Every composer variant shares one metric set: 32px send and stop, 14px/20px text (16px on phones), one-line minimum, 12rem maximum, and a focus border mixed from the ring color.
  - Stop stays beside Send for the whole run, so typing a follow-up no longer hides it, and Escape in the composer stops the run without touching the draft.
  - Approval cards send Cancel and Deny options as a denial; only `kind: "choice"` requests render as a pick-then-submit list, and the three approval cards share one `ApprovalCard`.
  - In reply footers, More actions swaps in Feedback, Fork and Copy request ID in place and shows a pressed fill while open, Feedback is one popover with Good response, Bad response and an optional note, and older replies show the footer on hover without reserving space (24px between turns).
  - With no model connected, the Connect AI card is the one setup path: it is a single row with inline Use Builder.io and Custom keys buttons, the model chip hides while it is on screen, and the composer stays editable so a draft can be typed before connecting (sending still waits for setup).
  - The model picker is a menu with Agent, Model and Effort submenus that open by click or keyboard and stack into one menu on narrow screens, and the harness docs link is a menu item.
  - Voice dictation shows its recording state in the mic's own toolbar slot, so the composer no longer grows while recording.
  - The chat header row is reserved from the empty state on, with no divider and the title on the transcript lane, so the first send no longer pushes the transcript down; a toolbar with no title floats on its own, and `data-agentkit-chat-header` lets hosts hide it.
  - The default empty state shows a visible greeting (the `emptyStateText` label) with starters in the shared suggestion bar, and follow-up chips fade into a fixed single-line row that mounts only while the idle thread has follow-ups.
  - Work, tool, task, activity and reasoning disclosures share one summary row (`AgentKitDisclosureSummary`): a fixed icon column, the label, then the chevron, with the whole row as the toggle button.
  - Expanded activity lists no longer scroll inside the transcript; they show eight rows and a "Show N more" row.
  - Editing a sent message shows an "Editing message" row above the editor with a Cancel button and a tooltip saying the send forks the chat, the source bubble gets a subtle focus tint, and Escape cancels the edit; composers take a new `headerSlot` for rows like this.
  - Recoverable failures (lost connection, retryable run errors, failed sends, queue and continue failures, stuck runs, unreadable history or run status) show once, as an amber notice with a dismiss button in a slot just above the composer input; they clear on the next send and on thread change, the duplicate run-failure row under a lost connection is gone, and red is kept for final failures.
  - A sent message shows in the transcript as soon as you press Send, before AI readiness, history restore or uploads finish, in every host that sends through `AgentKitComposer` or `useAgentKitControl().sendMessage`. A failed send puts its text, references and attachments back in the draft and shows the error once in the notice slot, and the copy is swapped for the real message by its `clientRequestId` metadata, never by matching text. Composers take a new `onSubmitStart` prop for this.
  - Chat tab strips contain only tabs: the close control beside each tab is pointer-only and out of the accessibility tree, and Delete or Backspace on a focused tab (announced through `aria-keyshortcuts`) closes it.
  - The model chip's effort label uses the strong muted text color, so it meets 4.5:1 on dark composers.
  - The context ring no longer asks for a manifest before a new chat has a message, and a thread the server has not saved reads as `absent` rather than as an error.
  - A fresh chat in the agent panel starts on the app's configured default model (the server's current engine first), the same model the home composer starts on, with effort unset so the provider default runs. Core exports `resolveDefaultModelSelection()`, which both pickers use. Explicit choices are still kept per surface.
  - Chat history rail rows no longer show a relative time; the chat history popover list keeps it.

- 0ab7e59: Rebuild the right side of the agent chat prompt bar: context ring, model and effort, mic, then Send.
  - The Agent/Plan mode picker and its Shift+Tab shortcut are gone; the composer always acts. `/plan` now plans only the next message: it adds a removable Plan chip, that one send goes out as a plan turn, and the composer acts again after it. `/act` is removed. The "Implement" affordance after a plan reply still sends the plan in act mode.
  - Breaking for hosts: `execMode`, `onExecModeChange` and `planModeDisabledReason` are removed from `TiptapComposer`, `PromptComposer` and `AssistantChat`/`AgentKitAssistantChat`; `mode`, `defaultMode` and `onModeChange` are removed from `AgentKitComposer`; `execModeRef` is removed from the custom-transport adapter context; and `PlanModeCallout` takes only `onImplementPlan`. `TiptapComposer` and `PromptComposer` take `planCommand` to offer `/plan`, and report a planned send as `requestMode: "plan"` in their submit options. `AgentKitComposer` and `AssistantChat` offer `/plan` by default; `planModeDisabled` hides it.
  - A Plan mode saved by the old picker under `agent-native-exec-mode` is no longer read, by `AgentPanel` or by `sendToAgentChat`, so nobody is left stuck in plan.
  - The mic has its own slot beside Send and stays put while you type. Clicking it starts dictation right away (the browser asks for microphone access the first time); the "Use your voice" chooser and its "Remember my preference" setting are gone, and a previously saved preference is ignored. While dictating, the mic grows in place into a pill with a live waveform from the microphone level and a stop button: Stop inserts the transcript at the cursor, and Escape cancels. While the recording transcribes, a spinner takes the waveform's place and the control becomes Cancel transcription. A blocked, missing or busy microphone shows an amber notice in the composer that says how to allow it, with Try again, and the mic stays usable.
  - Send is always the last control. With an empty draft, no run active, and a realtime voice provider (Builder.io or an OpenAI key) ready, it starts voice chat instead; any text, attachment or Plan chip turns it back into Send. Without a provider it is a dimmed Send. While a run is active, Stop takes its place with no draft, and Send returns beside Stop once a draft exists.
  - Voice chat runs inside the composer instead of a floating orb. While a session is on, the mic's slot shows who is speaking (live bars from the microphone or the assistant's voice, with a Listening or Speaking status) and speaker and microphone mute toggles, and the primary slot becomes an End voice chat button that spins while connecting. The editor locks behind a "Listening…" placeholder because the realtime session takes no typed input, and a failed session shows as an amber composer notice with Try again.
  - Voice chat's microphone, language, intelligence and voice style settings move to Settings › Account › Preferences › Voice chat, next to Voice input, and a session picks up changes the next time it starts.
  - Both sides of a voice chat stream into the chat transcript in every host, including the full-page chat: your words fill in as a user message while you speak, the reply streams in as an assistant message, and each turn is finalized in place and saved with the thread when its transcript completes (a turn still being spoken is never saved or used for the chat title), so a reload shows the conversation. The shared `AgentKitChat` owns this; `AgentKitAssistantChat` no longer keeps its own copy. A new `AgentKitController.upsertLocalMessages()` adds or updates messages that arrive outside a run.
  - Breaking for hosts: `RealtimeVoiceModeEntry`, `RealtimeVoiceModeEntryProps`, `RealtimeVoiceModeDock` and `RealtimeVoiceModeDockProps` are removed; `RealtimeVoiceModeApi` drops `chatVisible` and `toggleChat` and adds `inputMuted`, `outputMuted`, `setInputMuted`, `setOutputMuted` and `dismissError`; `RealtimeVoiceModeCopy` drops the chooser, setup and chat-toggle fields; `appendRealtimeVoiceTranscriptToRepository` is removed; and `VoiceDictationApi` replaces `amplitude` with a `levels` store. Core's upgrade doctor and old `@agent-native/core/client/chat` entry report the Entry and Dock exports as removed, with a pointer to the AgentKit chat migration guide.
  - Dictation speech errors (no audio captured, speech service unreachable) are translated and point at Voice transcription in Settings.
  - The model chip reads as the model name followed by the effort in muted text, with no separator ("Opus 5.5 High", "Auto"), and only shows an effort once one is set. In narrow composers the model name truncates and the effort stays.
  - The context ring always shows: a thick track with a blue fill from 12 o'clock at the true share (amber from 80%), with square ends and no minimum arc, so low usage never looks like a loading spinner.
  - The context ring popover shows "Context window" with the usage on one row and a chevron that expands an inline breakdown under the bar: one row per bar segment with a matching swatch, tokens and share of the window, plus free space. The bar tooltip, the "See detailed breakdown" link, the in-popover X-Ray view and the `onOpenDetails` prop on `ThreadContextRing` and `ContextUsagePanelView` are removed.
  - The "Plan ready" note shows after any reply to a `/plan` message once the run is done, including a reloaded reply that carries no mode of its own, and the Chat template now shows it above its composer. New `getReplyRequestMode` and `IMPLEMENT_PLAN_PROMPT` exports from `run-recovery`.
  - A turn holds the thread from the moment its draft is taken, before preflight checks or a run id: Stop shows once the send reaches the controller and takes effect once the run registers (a failed stop says so), and a draft sent in that window, including from `AgentKitAssistantChat`, shows as a queued row right away and is queued behind the turn instead of being dropped or racing it as a second turn. Rows queued during a run still go into it from Send now. New `useAgentKitSubmissionStarting` and `useAgentKitSubmissionHoldsTurn` hooks, and a `queuesBehindSubmission` prop on `TiptapComposer` and `PromptComposer` that sends a draft entered while an earlier one is in flight as a queued send behind it.
  - Picking a slash command, skill or @ mention from the menu removes the whole typed token, read from the editor at pick time, even when the keys arrived before the menu opened. Disabling the composer now closes an open @ or / menu.
  - The voice providers status counts Builder the way the realtime voice and transcription routes authenticate, so a Builder OAuth sign-in turns on voice chat, not only a stored key pair. A provider whose credentials can't be read is listed in a new `credentialLookupFailed` field instead of being reported as not configured. Settings › Voice transcription uses the same rule for Builder realtime, and shows a provider whose credentials couldn't be read as unknown with Retry instead of asking you to configure it. `getVoiceProviderStatus()` returns the same `credentialLookupFailed` list.

- 0ab7e59: Narrate the Worked for disclosure as steps:
  - The collapsed row stays one line, "Worked for 1m 5s, 4 failed", with the failed count in amber. Credits used, Tool calls and Model used lead the expanded view.
  - Expanded, each reasoning heading opens a step on a rail, with the calls that followed it grouped by what they did ("Searched 5 queries", "Read 4 pages", "Edited 3 files") and their queries, page domains or file names inline. The heading's reasoning opens from the step title.
  - Failed calls read in place as "1 failed" with their short reason, and the failure lines add up to the summary's count. They stay in view past the step and group previews.
  - Long runs show six steps and four groups per step before Show more; a running step stays in view.
  - `ReasoningPart` gains an optional `toolCallIds`, and the agent-native transport fills it for saved replies, so reloaded threads keep reasoning between the calls it introduced.
  - A user message's footer shows on hover or focus over the space under its bubble, and the agent turn starts a full turn gap below that space, so the two toolbars no longer stack.
  - `agentWorkTimeline` and `agentWorkSteps` export the step model, and `useAgentKitInWorkStep` tells a host reasoning renderer it is inside a step.
  - Once a reply finishes, its Worked for row moves under the reply onto one line with the reply's controls: Worked for on the left, copy, rating and more on the right. Its steps open full width below that line. While the reply runs, the live row stays above it.
  - The move reads as one change: the row's old space above the reply closes over 180ms while the row fades in on the footer line, so the reply glides up instead of jumping. Only a finish seen live animates; a thread that loads already finished, and reduced motion, move at once. A row opened to watch the live work closes as it moves.
  - Model used names the model the run's calls reported, by its catalog short name, so an Auto request shows the model Auto ran. Auto itself never shows as a model, and the row stays hidden when no model was recorded. `AgentKitRunUsage` gains an optional `model`, and `AgentKitRoot` takes `formatModelName` for the display name.
  - A finished reply's work row always reads "Worked for <time>" ("Worked" when the time is unknown) with the clock icon, including a turn that only thought. "Thinking" shows only while it runs, and the thinking is listed as steps inside the row, titled by its own label when the agent gave one. `AgentKitLabels` drops `thought`, `thoughtFor` and `thoughtBriefly`.

- 0c8b261: Attached text files and SVGs now reach the model as text instead of being dropped, reduced to a filename, or treated as reference-only images. A stored markdown or other text file is decoded on the server rather than sent as a file part that most engines replace with a placeholder. SVG source is sent as untrusted text alongside its reference URL.

  When an attachment is longer than the inline budget, the model gets its head plus a `<chat-attachment-truncated>` note that requires reading the rest with `read-attachment` before acting on it or reporting the work as done. If the full text could not be stored, the note is a `<chat-attachment-processing-error code="truncated-remainder-unavailable">` that tells the model to say so up front. A text file that is not valid UTF-8 gets `code="undecodable-text"`. `persistTextAttachmentsAsResources` now returns a typed `stored` or `failed` result for each attachment instead of skipping failures. For an upload already in file storage it saves only a reference, and `read-attachment` re-reads the file from storage. A body copy in SQL is kept only for text with no storage URL, up to 1,000,000 characters.

  In the composer, `readAgentPromptAttachment` reads SVG as text, keeps the head of a long file with its `totalChars`, and sets `readError` (`read-failed`, `too-large`, or `not-utf8`) instead of sending a file's name alone or text with replacement characters. `formatPromptWithAttachments` turns these into a truncation note or an `<attached-file-error>` block. Text and SVG files up to 8 MB are readable in both hosted chat and the composer; hosted chat previously stopped at about 750 KB. The attachment chip shows "Couldn't read this file", "File is over 8 MB", or "File isn't UTF-8 text" before you send.

  `AgentKitComposer` now defaults `inlineTextAttachments` to `false`. AgentKit always uploads attached files and the server reads their text, so a text file is no longer also pasted into the message with only a weak truncation note. Pass `inlineTextAttachments` to opt back in.

- e086032: The one-time local dev sign-in now waits for a real browser visit. A `curl` health check, or a review browser while `AUTH_DISABLED` is on, no longer uses it up, so the first person to open a fresh local app lands in it instead of on the "Continue as local dev" card.
- f7b022c: Add `loadAwarenessRowsWith`, which reads a document's presence through a given database client, such as an open transaction, so a serverless pool's one connection isn't needed twice.
- 6b65dba: A collaborator whose session can't edit the document now always advertises `canFlushDocument` and `canFlushTitle` as false in awareness, whatever its client sent.
- 5c03c72: Stop in-process background job timers on Nitro close so a graceful SIGINT can drain the event loop.
- 94f0b9c: Read BigQuery raw strings with an escaped quote as one literal so SQL after the string is recognized correctly.
- f20824d: Keep usable credential fallbacks active and let Channels repair only the exact unreadable saved scope.
- 1fe5d77: Support member-scoped MCP identity delegation and preserve Workspace app deep links through flat route shells.
- 1ceea69: Count a Builder.io sign-in as connected in the agent's `connect-builder` and `activate-browser` tools. Both tools used to look only for a legacy `bpk-` private key, so a connection made through Builder sign-in (which stores only an OAuth grant) showed a "Connect Builder" card even though Settings showed Builder as connected. An expired sign-in never falls back to a deploy-level key: `connect-builder` shows it as disconnected, and `activate-browser` asks the user to re-authorize Builder.io in Settings, as it does for a sign-in that lacks the browser scope.
- 798991f: Carry one soft-timeout budget across native harness follow-up chunks.
- 5135ed2: Fence harness follow-up dispatch against durable stop transitions and keep expired local sessions tied to the generation they own.
- 57fbf19: Rebase the Builder Code starter onto the Chat template's Layout, which now imports its agent inspector directly so pages outside chat mount once instead of remounting when the inspector loads. The starter's own output is unchanged.
- 460eae3: Stale-chunk recovery now reacts only to the app's own module files. A module script or modulepreload that fails on another origin, such as an analytics beacon a CDN injects and a content blocker stops, no longer sends the page through a recovery reload. Inline module scripts and same-origin chunks, including apps under a base path, recover as before. Inside an MCP App embed, the app's files on the app's own origin still report recovery as exhausted, and another site's blocked script no longer does.
- 7ee0542: Claude models from Opus 4.7 on, including Sonnet 5.5, now ask for summarized adaptive thinking, so their reasoning shows in chat again. Those models default to leaving the thinking text out, which left the stream with only signatures.
- 763b81b: Enforce `needsApproval` for local CLI action calls using parsed arguments and schema defaults. Require interactive confirmation or a person-approved rerun with `--approved`, carry approval metadata through the local dev bridge, which runs the call the person reviewed once, and record how each gated CLI call was approved (`cli-prompt` or `cli-flag`) on the action's own audit row.
- 0ab7e59: Export `isClientDraftThread` and `markClientDraftThread` from `@agent-native/core/client/agent-chat`, so a route can tell a chat created on this client apart from a saved thread that has gone missing.
- e9d5ffa: Keep framework runtime tools off external MCP catalogs and calls, and require approval for MCP automation changes while preserving their approval requirements in later runs.
- 0ab7e59: Reorder queued messages and tidy the composer:
  - Queued messages can be reordered: drag a row by its handle, press ArrowUp or ArrowDown on the handle (or Alt+ArrowUp/ArrowDown anywhere in the row), or pick Move up or Move down from the row menu. The move is announced, persisted through the new `reorderQueuedMessages` transport operation (`PUT /threads/:id/queue`, the `reorder` queue mutation in Agent-Native), and rolled back with a notice if the server refuses it. A reorder that names a different message set than the queue holds fails with `queue_order_stale` instead of reordering blind.
  - The queue drawer keeps rows a fixed 32px with 14px/20px text, reserves its action columns so hovering and a second queued message never reflow a row, fades rows in instead of sliding them, and takes its corner radius from the composer so drawer and row corners are concentric.
  - The composer placeholder reads "Reply…" once a thread has messages (`placeholder`, `replyPlaceholder` and `conversationStarted` props).
  - ArrowUp in an empty composer edits the last sent message when the host passes `onRecallLastMessage`.
  - Suggestion chips read as active controls with a hairline border and a hover fill, and the suggestion row grows to fit its caption on an opaque backing, so transcript text never shows through it.
  - Reasoning renders as markdown.
  - Attachment remove buttons have a 24px hit target.
  - An empty slash menu says "No commands", or "No matches" for a query.

- 3069880: Keep framework runtime tools out of runs started through `ask_app` or A2A, retaining app actions and a bundled static documentation reader. Preserve tool caller semantics and outside network provenance through approval replay. Require outside approval on framework automation management, Factory prompt-automation create/save/restore/run actions, and Analytics' index scheduler. Covered creation and edit paths record outside provenance; marked runs require approval for each write. A store-wide provenance guarantee for other write paths is separate follow-up work. Add the shared `isOutsideAgentCall` helper for outside-call policy.

  Factory saves and Analytics index-schedule changes retain enclosing outside-call provenance when checking approval. Factory writes preserve that provenance through the existing normalization boundary.

  Factory prompt automations: Single-line automation settings now reject line breaks.

- 1a39024: Add the `clips.contentPeerSecret` server config field (`CONTENT_CLIPS_PEER_SECRET`) and `resolveContentClipsPeerSecret()`: a secret only the Content and Clips deployments hold, for Content's server-to-server requests about Clips in its documents. The resolver returns null while it is unset and throws `AppConfigurationError` when it is shorter than 32 characters or equal to `A2A_SECRET`. `signShortLivedToken` and `verifyShortLivedToken` take an optional `{ signingKey }` that replaces the app's server secret, with no fallback, so a token can be bound to one key.
- 0ab7e59: Add typed client helpers for the available CLIs, chat checkpoint, and Builder agents-run routes (`fetchAvailableClis`, `listChatCheckpoints`, `restoreChatCheckpoint`, `startBuilderAgentsRun` from `@agent-native/core/client/agent-chat`). Failures throw `FrameworkRouteError` with a `kind` of network, http, or malformed, so a failed read is never an empty result.
- f20824d: Preserve credential scope precedence when saved credentials cannot be decrypted.
- 1cd201c: Keep first-run Builder credits v2 assignment and exposure app-neutral so the shared experiment works across Design, Slides, and Clips.
- 4e91166: Preserve JSON request filters during provider API cursor pagination.
- e0ebd6b: Stop blind-retrying 429s from a customer's own provider key: retry once only when the provider sends `Retry-After`, otherwise fail fast after the backup-model attempt. Model-call metrics now carry `agent_native.credential.owner` (`builder`, `deployment`, or `customer`) so own-key rate limits can be split from platform errors.
- 7e8cdb3: Actions the dev server loads from an app's `actions/` folder keep the same settings a production build keeps. The dev scan carried only a few of them, so in dev an action with `needsApproval` ran without asking, its schema defaults were not applied before a `retrySafe` predicate read the input, and settings such as `timeoutMs`, `parallelSafe` and `capabilityScopes` were ignored. When the dev server can't import an action and falls back to running it through `pnpm action`, it now parses the source for `needsApproval`, `persistInBrowser`, `uiOnly` and `toolCallable` too, in the action's options or as named exports beside `tool` and `run`, and trusts only a literal that lifts a limit: `needsApproval: false`, `persistInBrowser: true`, `uiOnly: false` or `toolCallable: true`. Any other value, such as a predicate or a variable, keeps that limit. Options it can't see (spread in from another object, passed by name, built by another helper, re-exported, or exported through a binding the module reassigns or changes) and a source it can't read or parse keep all four: the action asks every time, runs only from the app's UI, takes no tool calls and keeps its results out of the browser.

  Every action loader also dropped `persistInBrowser`, in production too, so a GET action that set it to `false` still had its results saved to the browser's query cache. That included the framework's own API key list, email log bodies and infrastructure status. Loaded actions now keep it.

- e086032: Choosing "Open AI key settings" in first-run onboarding now opens the settings page in standalone apps instead of starting the questionnaire again at step 1. The startup gate's context is shared even when the dev server loads its module twice, and every onboarding hook hears when first run is completed.
- f01eafb: Track AI connection sources and first-run experiment arms, keep opted-out attribution out of Google OAuth state, attribute MCP signups, record sanitized Builder provisioning failures, and let Design recover from deterministic no-write action failures.
- 320ba2b: Keep claimed background chat runs alive during setup and abort timed-out setup.
- 5fcf185: Fix CLI upgrades, template sync, scaffold refresh, and large archive handling.
- 5aee004: Drain collaboration awareness expiry batches in the recurring sweep without making requests wait on table-wide cleanup.
- 5135ed2: Prevent concurrent Agent Harness follow-ups from claiming the same session or losing approval state during finalization.
- 798991f: Promote queued chat follow-ups as soon as an in-flight run finishes without delaying them behind a retry window.
- 1a39024: `registerHostAccessResolver` takes an `{ includeSignedOut: true }` option for a host that vouches for signed-out readers of one resource. Only a resolver registered with it is asked about signed-out requests, with `ctx.userEmail` unset; every other resolver is still asked only about signed-in requests, as before.
- 327c5df: Run a hosted default-model A/B on first-party Builder apps: half of users on the default Luna/high setup move to Claude Haiku 5.5 at medium effort, with the arm recorded as `hosted_model_experiment_variant` on agent run traces, even when the turn is also in another experiment. Explicit model choices are unaffected.
- e6c24f8: Enable Jev score questions through the Builder proxy and normalize scores from its legend and probability records.
- 551b6b7: Stop duplicating an assistant reply when the model stream fails partway through. A failed call that already showed text is no longer restarted from scratch; it resumes from the streamed prefix, which stays on screen and is sent to the model as context. A run that still fails after showing text keeps that text above the error.
- 7faf806: Convert an action's schema to JSON Schema when its parameters are first read, not when the action is defined, so a cold server instance stops converting every action's schema at startup.
- 7faf806: Build the agent chat plugin's realtime voice tools, QuickJS runner, database script modules and CLI actions prompt on first use instead of at mount (a QuickJS runner that fails to start, or a script module that can't be found or read, is tried again on the next call), and check raw-query input last when choosing an agent card's direct skills.
- 7faf806: Load the OG image and recap image route modules on their first request, trying again on the next request when a handler fails to build or its module can't be found or read, and stop rendering a request-independent copy of the sign-in page while auth mounts.
- 8280b38: Provision execution leases and steps when an existing local agent run store becomes ready.
- 0ab7e59: Long conversations stay responsive:
  - The WebMCP polyfill's declarative-form scan, which walked every element on the page after each DOM change, now runs at most every 500 ms in idle time. Typing, scrolling and streaming no longer slow down as a transcript grows. Declarative form tools still register.
  - Each streamed delta re-renders only the message it changed. Message rows read narrow slices of the thread through the new `useAgentThreadSelector` hook, and every subscriber of a controller is notified in one task per change instead of one task per subscriber.
  - A long thread opens on its newest 20 rows and mounts older rows in idle chunks without moving the view. Collapsed work steps in a long thread mount in idle time, or as soon as they are opened. Every row is mounted within a few idle periods, so find-in-page reaches the whole history shortly after opening.
  - Finished replies use `content-visibility: auto`, so the browser skips styling, layout and paint for replies that are off screen.

- Release all public npm packages with a patch version bump.
- c11a374: Show a localized success state in MCP OAuth popups and close them after two seconds.
- 5ac46dc: `runFrameworkReleaseMigrations` now logs how long the process took to reach it and how long the framework release migrations ran (or that they failed), so hosted deploy logs separate startup cost from SQL time.
- e3a96b4: Keep an app without a `CHANGELOG.md` from breaking its Settings page in dev. The changelog `?raw` import now loads as an empty changelog instead of asking Vite to watch a file that does not exist, which failed the page's client import and sent React Router into a reload loop.
- 0ab7e59: Rebuild the composer model picker and add a context ring:
  - A model catalog (`@agent-native/core/agent/model-catalog`) gives one entry per model, resolved from every engine's spelling of its id: short name, a two or three word descriptor, a one-line description, relative 1-5 cost, reasoning, and speed ratings, and a recommended rank. `describeModelForEngine` adds the engine's facts: effort levels the engine forwards, how the engine bills usage, and the context window when it is known. Models without an entry get engine facts only. The new `describe-models` action lets the agent explain models the same way.
  - The model picker lists only models from connected engines: Auto, then the catalog's fixed root list (`PICKER_ROOT_MODEL_IDS`: Opus 5.5, Sonnet 5.5, GPT-6.1 Sol, GPT-6 Luna) as far as the engines offer it, and a More models submenu for the rest. An engine offering none of those shows its own recommended ladder instead. Rows have number shortcuts 1-9 and a trailing check, and the focused row shows a card with its ratings, context window, and billing. Provider group headers and greyed unconnected models are gone.
  - Effort is a row below the model list that opens a submenu of the model's supported levels, with a check on the effective level and a Recommended badge on the provider's documented default. It is hidden when the model and engine support no levels, and when no model is connected.
  - Behavior change: when you have not chosen an effort, requests no longer send `high`. They send no effort, so each provider's own default applies (Anthropic documents `medium` for Claude Opus 5.5 and Haiku 5.5 and `high` for the other current Claude models). Adaptive-thinking Claude models keep thinking on. An explicit choice is sent exactly as before, and saved choices are kept. Picking the Recommended level goes back to sending none. `DEFAULT_REASONING_EFFORT` is now `"auto"` (unset).
  - For Anthropic keys, `describe-models` reads the provider's model list (`max_input_tokens`, `max_tokens`, `capabilities.effort`, `capabilities.thinking.types`), cached per credential for an hour, and the picker uses its context window and effort levels; a failed read falls back to the catalog with a typed `metadata.state: "unavailable"`.
  - `DropdownMenuShortcut` and the submenu chevron share one 16px trailing slot (new `DropdownMenuTrailing` for checks and icons), so shortcuts, checks, and chevrons end on the same edge in every menu. `Badge` gains `size="sm"`.
  - `ThreadContextRing` (`@agent-native/toolkit/app/context-xray`) shows the thread's context use against the selected model's window, turns amber at 80%, and opens a summary with a segmented bar, a color-coded breakdown behind its chevron, the distance to automatic compaction, and Compact now. Hosts pass it to the composer through the new `contextUsageSlot` prop. It renders nothing until the thread has a measured model call.
  - New `context-compact` action compacts a thread's unobserved messages into observational memory on demand, owner only, with typed failures. `context-compaction-get` reports the tokens left until the automatic post-turn pass.
  - `getKnownContextWindowForModel` and `resolveKnownContextWindow` return undefined for an unknown model instead of the 128K default.

- b7eabbd: Preserve document and message bodies that mention starting an embed when sanitizing MCP results, while continuing to hide framework embed sign-in URLs and their tickets.
- af96a99: Export `isOutsideAgentCall` from the browser entry of `@agent-native/core` too, so browser builds resolve the same outside-agent check as the server entry.
- 1fcca73: Bind embed origins to the peer-validated request URL. Forwarded host and protocol are honored only through the shared loopback proxy check; an origin allowlist alone no longer makes forwarded headers authoritative. Hosted proxies must preserve the public request URL.
- fc600a2: Keep queued chat follow-ups from taking the run slot while the current turn awaits tool approval, and resume them immediately when the paused turn is explicitly stopped.
  Explicitly interrupting an approval-paused turn cancels it before starting the follow-up.
  Keep approval pauses attached to the newest admitted turn even when run start times match.
- 5aee004: Bind collaboration presence to the authenticated actor, preserve a document connection while session identity resolves, atomically clear presence writes, and keep outage fallbacks within the client sequence cap.
- 3cc7b85: Keep upload status available when a provider credential cannot be read, and honor organization credential precedence for owners and admins with unreadable personal Builder keys. Report Builder reauthorization separately from temporary credential-store failures.

  Return `configured: null` for indeterminate upload status so existing clients retain their unavailable state. Preserve provider priority and the lookup failure that requires retrying.

- 461542e: Compute AgentHarness follow-up claim expiries and deadlines from PostgreSQL time.
- 5aee004: Bound awareness request bodies, preserve ordered updates, and report store read outages clearly.
- 798991f: Fence run admissions and dispatch-payload updates against stale execution generations, keep queue-promotion conflicts retryable, and fail native harness turns that cannot safely resume.
- e5f43c6: Add compact lifecycle traces and require reasons for edits to existing snapshot expectations.
- b14bed7: Realtime voice acts on requests instead of declining them and says what it is doing. The spoken GPT-Live model now gets its own instructions to delegate every lookup, web search, navigation, or change to the tool model, to name each action before it runs, and to mention a slow step instead of going quiet; the tool model keeps the app context. `web-search` and `web-request` load with each session. Voice now gets the same per-request actions as text chat, including the tools of MCP servers the user connected, which `tool-search` can find and voice can run. An action that needs approval now asks in the voice controls: Approve runs that exact call and tells the assistant the result, Deny tells it the call did not run, and an "always allow" set in chat applies in voice too. Apps can set `realtimeVoice` on `createAgentChatPlugin` to add voice guidance, preload their main edit tools (kept through tool discoveries), and choose a default intelligence that applies until the user picks one. On GPT-Live, Balanced now raises the tool model to medium reasoning and Deep to high. Each voice turn reports a `realtime_voice_turn` event with speech-to-first-audio time, tool call counts, and whether the user spoke again within 10 seconds of an edit, with no transcript text. While voice works, its status names the step it is running, such as "Patch deck", or says it is thinking between steps, and the chat's work row shows that live step as it does for a text run. Voice tool calls now show in the chat as one work item per request, like a text chat run's, and stay after a reload: AgentKit's new `appendLocalEvents` folds a local run's events into a thread without starting a server run. On GPT-Live a request is one delegation, and its work ends when the delegated model answers without calling a tool. GPT-Live transcripts are grouped into turns by the OpenAI SDK's Live transcript grouper (toolkit now depends on `openai`), so a reply spoken with short pauses is one message and a new message starts after two seconds of silence or a change of speaker.
- 267706a: A reopened chat keeps each reply's "Worked for" row when the saved reply's text differs from what streamed. The saved reply now replaces the streamed copy under the id the run's events use. Before, it came back under its server id (`server-run-…`), so its row vanished. If the saved reply also had a reasoning part, both copies rendered back to back.
- f20824d: Keep healthy model providers and MCP servers available when one saved credential is unreadable or invalid.
- 798991f: Checkpoint and rehydrate resumable harness sessions when approvals cross process boundaries.
- 038232e: Stop resumed agent runs from failing with "Execution step … was retried with a different intent" when the model picks a different tool call after an interruption.
- 39209e4: Agent chat now continues a run that hits its time limit on hosts like Netlify. There, `/runs/latest` never matched its route and fell through to `/runs/active`, which reports a time-limit stop as finished, so the browser stopped the turn with no message instead of continuing it. `/runs/active` now answers only its own path.
- f20824d: Require human approval before agent calls remove saved messaging-channel credentials.
- 0ab7e59: Send now adds a queued message to the running turn instead of stopping it:
  - The run reads the message at its next tool boundary. It goes into the next model request as user text after the tool results it waited for, and the transcript shows it between the reply before it and the reply after it. The run emits a new `user_message` event, the reply is split there on both the server fold and the live stream, and saved threads without the event render as before.
  - Delivery happens exactly once. The queue mutation `steer` flags the message and moves it to the head of the inbox. The run then takes it off the queue and marks its inbox receipt submitted to that run in one transaction, so the inbox never also starts it as a new turn.
  - Cmd+Enter (Ctrl+Enter elsewhere) and Cmd-click on Send during a run do the same: the draft is queued and sent into the running turn. `SendMessageInput.deliverInActiveRun` carries that intent, and the queued payload no longer asks the server to stop the run.
  - A message that misses the run's last tool boundary goes first as the next turn. The queue row shows "Sending…" while it waits and "Sends after this reply" once the reply is past its last step.
  - Stop and send, a new item in the row menu, stops the current response at a safe boundary and then sends the message. For a message the server inbox owns, the inbox starts it, and the client waits up to 15 seconds for its receipt. If the run refuses to stop, or the receipt is still waiting at the deadline, the message stays queued to send after the reply.
  - Queue errors (`queue_item_busy`, `queue_item_blocked`, `queue_order_stale`, `run_slot_busy`) show localized copy instead of inbox text and message ids. The typed codes stay on the error for logic and logs.
  - New protocol fields: `SteerQueuedMessageInput.deliverInActiveRun`, the `{ delivery }` steer result, and `AgentQueuedMessage.delivery`.
  - The work a run did before a delivered message shows as its own finished "Worked for" row above that message, and the reply after it counts only the work after it. A reply segment with nothing to show, such as one that only called tools, renders nothing of its own instead of an empty message with a toolbar. Saved threads keep the delivered message's place in the run's events, so a reload splits the work the same way. A run resumed after a crash replays each delivered message with its attachments, the same way it first read them.

- 91ec685: A failed session lookup now answers a retryable 503 (`session_unavailable`) instead of the 401 a signed-out visitor gets, and is reported once with its real cause and the request id. The failed-request packet now carries the request id of the request it ran in. Dispatch's "Couldn't load data" card shows that id, and a workspace gateway read that fails now logs its cause, the gateway's own request id and elapsed time, and a gateway that does not answer in time reports `workspace_gateway_timeout` instead of `workspace_gateway_unavailable`.
- d9cfcd4: Oversized PNG, JPEG, GIF, and WebP attachments are now downscaled on the server before they reach the model, so non-browser senders (MCP, Slack, A2A, API) get the image instead of a size note. Images past the browser's shrink limits (25 MB or 40 megapixels) are refused when attached, with the size or pixel reason, whether or not file storage is connected.
- 82efd47: Take a newer saved body into a shared live document once, however many editors have it open. Each open editor used to apply it to its own copy, and the merge kept every copy, so the text appeared twice.
- e086032: Pressing Ctrl+C during `skills add`'s browser sign-in now skips that sign-in, as its hint says: the skill stays installed, any other selected skills still install, and the command prints how to finish signing in later. Before, the spinner printed "Canceled" while the sign-in kept waiting.
- e086032: `skills add` no longer reports a skill as connected when its browser sign-in fails or times out. It now prints the command to finish signing in later, as it already did when the sign-in threw an error.
- e086032: `skills add` preselects the AI clients you chose last time, or else the ones installed on this machine, instead of all six. Run from your home folder, it installs for your user account rather than writing `~/.mcp.json`. Before a browser sign-in starts, it says the sign-in is optional and how to finish it later.
- 5135ed2: Prevent duplicate harness approval dispatches, preserve newer runner approvals, and surface expired-session cleanup failures.
- 5135ed2: Fence AgentHarness approval dispatch and stale-session cleanup against concurrent stops and claims.
- f635856: Preserve app-only visibility when Dispatch overrides the built-in embed helper so Workspace app sessions reach their iframe without exposing the one-time ticket to the model.
- 1368ef4: Pass run-manager chunk control into the integration webhook driver so event writes flush before tool dispatch and recoverable timeout boundaries resume within one run.
- 798991f: Persist the effective hosted timeout policy and provider checkpoint before surfacing harness approval requests.
- c8190ab: Persist AgentHarness follow-up intent and transcript events so expired work can be reconciled without replaying uncertain actions, preserve order across run and session journals, and run native follow-ups through the shared leased driver with their original run budget.
- 798991f: Preserve Agent Harness admission order, checkpoint approvals before notification, and classify local approval failures separately from provider outcomes.
- 5aee004: Reconcile accepted presence writes and bound indexed expiry cleanup.
- b5e5579: Prune unresolved execution receipts after the configured retention window once no run or live lease can recover them.
- 4e91166: Bound empty max-token turns and stop repeated output-token continuations.
- 5fcf185: Harden community template downloads and refresh pinned workspace dependencies safely.
- 0ab7e59: Stopping a run keeps what it wrote. The partial reply and any tool calls that finished before Stop are saved to the thread as the turn's stopped reply, so a reload shows the same text followed by "Stopped", the next turn's model sees it, and the thread gets its title. Before, Stop expired the run's execution lease and the run's own save was refused, so the thread lost the reply. If that save still fails, the run is left for the stale-run projection retry instead of being dropped.

  A stopped run's "Stopped" line stays under its reply, or under its prompt when it wrote nothing, after later turns finish. A reloaded thread links each saved reply to its run, and a run loaded without its events is placed by its end time, so the line no longer drops to the bottom of the transcript.

- 74a9b9b: Let a resource's editor send where it showed each accepted suggestion, so its adapter can apply the edit at that spot in the live copy.
- 5aee004: Keep collaboration awareness sequences safe for skewed clocks and purge expired rows across documents.
- 1fcca73: Scope MCP Apps embed sessions to their resource and declared actions, and require browser cookie sessions for UI capabilities and approvals.

  Apps with a custom `AuthOptions.getSession` resolver must also configure the cookie-only `getBrowserSession` hook to use UI capabilities and browser approvals. Without it, these operations return `401` and the server logs a migration warning.

  MCP Apps embeds use the validated public request URL. Forwarded host and protocol headers are honored only for a loopback proxy; configuring an allowed origin does not establish proxy trust.

  When public origins are configured, embed audiences and widget origins must match that allowlist. Hosted proxies must preserve an allowed public request URL.

  Embed tickets and sessions bind to the complete normalized origin, including scheme and non-default port. Existing hostname-only tickets and tokens require a fresh embed call. The historical `audienceHost` argument now takes a full HTTP(S) origin. Trusted loopback proxies use the same public-origin resolver for minting, redemption, renewal, and request validation.

  Use the embed origin consistently for widget CSP and keep ordinary sign-in session lookup independent of embed origin validation.

  Keep Visual Edit capabilities on their declared action set and automatic source synchronization on the signed-in user's own write access.

  Keep card read manifests limited to their declared reads, and require a browser session for localhost write consent.

  An ambient capability cookie does not override an independently authenticated browser account on an unmarked action request. Marked embed requests keep their scoped restrictions, and UI capabilities still require a same-origin browser-cookie identity.

  App-catalog session tools advertise generic path and URL inputs only when an action handler is declared; widget renewal remains available independently.

  Generated workers return full-app approval guidance for embedded frontend calls instead of asking them to mint a browser UI capability.

- 5fcf185: Expose durable turn aborts to server actions for scoped background workflow cleanup.
- e086032: The turn-into-app skill shows its brief and a time estimate before scaffolding, resumes a half-built app instead of starting a second one, and keeps first-run onboarding off in development so a new app opens straight into its sample data. Community templates now get the same shared skills as the other templates.
- a2d411a: The turn-into-app skill now asks, on a local agent, whether the app runs on your machine (Node.js and pnpm) or is hosted with Builder (a free Builder account). It recommends Builder when Node.js or pnpm is missing or in Claude Cowork, and with Builder it hands the brief and source files to Dispatch without installing or running anything locally.
- 1fd9a0b: `agent-native typecheck` now runs `react-router typegen` with an empty Vite config. Typegen reads the Vite config only to check for the React Router RSC plugin, and resolving the app's own config ran every Core Vite plugin. Typegen now takes about 0.2s instead of 0.5–3s and writes the same route types, so a fresh Chat app typechecks in about 0.5s instead of 1.0s. Typecheck also writes `.generated/action-types.d.ts` and `.generated/actions-registry.ts` itself, since typegen no longer loads the Core Vite plugin that wrote them, and a typegen failure now stops typecheck with that error instead of continuing into misleading `TS2307` errors. The migration import scan that runs on each Vite config load also skips `.netlify`, `.vercel`, `.nitro` and `.deploy-tmp`, which removes about 5s from dev and build in apps with local deploy output.
- e673b8f: Add a typed PostgreSQL SQL fragment kernel for bound values, validated identifiers, and fragment composition. `getDbExec().execute()` accepts fragments, and a diff-scoped guard blocks new interpolated raw SQL templates.
- aed733b: Add a typed state machine primitive at `@agent-native/core/state-machine` that validates lifecycle definitions at load and rejects illegal transitions for states persisted in SQL.
- c9a6c3d: MCP results now show a value that mentions the embed start route as `"[hidden embed URL]"` under its key, instead of dropping the key, so a reader can tell a hidden value from a missing one. Keys that themselves mention the route, ticket fields and echoed credentials are still removed, and an open link whose URL is hidden is still left out whole. A tool's one-line text skips the placeholder and falls back to the next field, as it did when the key was dropped.
- 5cc9c0f: Cache template typechecks incrementally in each app's node_modules so warm `agent-native typecheck` runs skip unchanged files.
- Updated dependencies [0ab7e59]
- Updated dependencies [0ab7e59]
- Updated dependencies [798991f]
- Updated dependencies [0ab7e59]
- Updated dependencies
- Updated dependencies [b14bed7]
- Updated dependencies [0ab7e59]
- Updated dependencies [2e8f454]
  - @agent-native/agentkit@0.221.0
  - @agent-native/recap-cli@0.5.90

## 0.220.0

### Minor Changes

- 1cb4049: Require chat thread ownership to change the owner's pin or archive state or rename a thread through HTTP routes, snapshot saves, agent tools and store helpers. Shared viewers can still pin and unpin a thread personally without changing the owner's pin state; archive, unarchive and rename remain owner-only. Breaking: `setThreadPinned` and `setThreadArchived` from `@agent-native/core/server` now require an `{ ownerEmail }` option; pass the signed-in user's email. `setThreadPinned` checks shared-thread access for personal pins, while `setThreadArchived` rejects non-owners with `ForbiddenError`. A shared editor's message saves keep the owner's title.

### Patch Changes

- 532b54b: Record verified, task-scoped usage for A2A receiver runs, including failed attempts, with atomic same-attempt receipt replacement.
- ddd3bd1: An agent run ended by a SQL write now sends its one `agent_run_terminal` too: runs the server reaps (`reaped: true`), stopped runs (`status: "aborted"`), runs the reaper repairs from their event log, and runs that fail or are released before their worker starts. The event carries `turn_id` and the run's user, except an anonymous visitor's. An aborted run is reported by the SQL write that stopped it, so aborted events no longer carry `model`, `engine` or `attempt_count`. `run_started` also carries `turn_id`, and so do `$ai_trace` and `$ai_generation` for agent chat runs.

  The browser now sends `agent_turn_submitted` once per agent request it submits and the server accepts (not yet for a queued message the server's inbox drain admits), with the same `turn_id`, `initiator` (`user`, `app`, or `system`) and `surface`; continuations repeat the turn's `turn_id` as `system`. `agent_run_outcome` now carries `turn_id`, except for a replay whose turn the server did not name. See the tracking skill for the full contract.

- 4472c54: Allow bounded, abortable waits for agent task status and results, and keep volatile read-only task checks fresh throughout an agent turn.

  Save sub-agent results within their active task transaction while retaining execution lease checks and atomic rollback.

- 0c211bc: Keep follow-up metadata staged across provider `tool_use` stops until the agent produces a final response.
- 532b54b: Use an organization's bound Workspace URL for app-directory lookups before the deployment-wide directory fallback.
- 0c211bc: Tag new background automation chats with their owning app and provide a dry-run backfill for existing chats with unambiguous run history.
- 0c211bc: Require the automation chat source backfill to use an explicitly selected database URL.
- 0c211bc: Honor registered access-manager policies when resolving resource admin shares.
- 77b1cc5: A write that is rejected before it writes no longer stops the agent run with "interrupted N time(s)". Actions can throw the new `NoWriteError` for a rejection raised before their first write; the framework accepts it only when no nested write ran, and the agent retries with corrected arguments. An MCP tool's `isError` result is a known failure. After a write whose outcome is really unknown, only an exact repeat stops the run; another call of that tool is declined and the turn goes on. Tool spans gain `outcome` and a finer `error_class`, and `agent_run_terminal` gains `blocked_tool` and `blocked_by`.
- Release all public npm packages with a patch version bump.
- ce19f80: Correct the MCP Apps host list in the external-agents skill reference and docs: Claude Desktop Code renders inline apps; the Claude Code terminal and Cowork use deep links. Document Cowork’s shared-connector limitation.
- 7fd4878: MCP OAuth connections now report where people drop off. Serving the authorize page (the sign-in page or the consent page) sends `$mcp_oauth_authorize_opened` with `$mcp_oauth_signed_in`, and serving the sign-in page also sends `$mcp_oauth_login_wall_shown`. A new user's attempt serves two pages, the sign-in page and then the consent page after sign-in, and a returning signed-in user sees only the consent page. So `$mcp_oauth_signed_in = false` (or the login wall) counts signed-out arrivals and `true` counts everyone who reached the consent page, new and returning together; neither is "starts" on its own, and adding them double-counts new users. Silent `prompt=none` checks, requests answered with an error or redirect, and the deploy's setup-required page serve no sign-in or consent page and are not counted. Both events carry the connecting client's name, `$mcp_client_key` (the same normalized client key `agent_connected` reports, so a client's events join on it), the redirect host, `$mcp_oauth_route` (`directory` or `mcp`) and the same app label as `agent_connected`. `$mcp_vendor_client` is classified from the client's name as on every other MCP event, and from a known redirect host (`chatgpt.com`, `openai.com`, `claude.ai` and their subdomains, never a substring) only when the name gives none; `$mcp_vendor_source` is `redirect_host` when the host gave the same label and `client_name` otherwise. Both are the client's own registration, so they label a vendor without proving who the client is. The events never include PKCE values, state, client ids or the redirect path. Measurement only: the authorize flow behaves exactly as before, and a tracking failure is logged instead of failing the sign-in.
- e3fb7d5: Let people pin or hide shared chats for themselves without changing anyone else’s history.
- 4fbf4df: Add `rebaseSuggestion` to `@agent-native/core/review`. It moves a pending suggestion onto a new base revision, with operations that make the same change there, for example after the resource was rewritten into an equivalent form. The move is recorded as an amendment, so the suggestion's revision changes and anyone holding the old revision has to refresh before deciding.
- 92da285: `agent_run_terminal` reports why an earlier write's outcome is unknown, including on a resumed turn: `blocked_by` is `rejection` when the call failed and said so, `unattributed` when it returned but its effect could not be attributed, and `interruption` when its result never came or nothing recorded a cause. The stop message the agent gives says the same.
- d61e523: A recovered retry of an agent turn (a run that recovers completed execution steps: an agent-team attempt after a worker crash, an A2A redelivery, a reaper successor, or a client continuation) now applies the turn's unknown-outcome rules to tool calls an earlier attempt started but never finished, as an internal continuation already did. A re-planned write that may already have applied is no longer run again under a new step id, so a crashed attempt can no longer send the same email or apply the same change twice. Approval continuations and fresh turns are unchanged.

  A run whose heartbeat finds its execution lease taken over now stops without attempting a terminal write its stale fence must reject, so it no longer reports a persistence error on every lost lease.

- 50513fd: Make authentication and public-route checks use the router's pathname, and refuse non-canonical request paths while preserving encoded route parameters.
- cd40cd1: Stop route chunk recovery from navigating transplanted MCP App embeds (Claude) to the host's origin, which the host blocks; report the failure instead, including failures caught before the client bundle loads.
- 4fbf4df: A suggestion adapter's `coordinateDecision` can now run the decision inside its own transaction by passing `{ transaction }` as the second argument to `run`, so the decision commits or rolls back with the adapter's write. A decision that replays an earlier one returns without calling `apply`. A proposal decision also passes `proposalMemberIds`, the members it decides in the order it applies them. An accepted decision now always returns the decided suggestion; it fails loudly if the suggestion disappears.
- b3cf9b8: Keep queued chat turns behind pending approvals, and release them after an approval is denied.
- fee0487: Confirm the persisted terminal status after an ambiguous status write.
- b3cf9b8: Recover durable continuation checkpoints, replay terminal turns before pending approvals, retry deferred projections, and report quarantined projections in stale-run sweeps. Allow expired approvals to resolve safely as denied and dismiss denial cards for already-resolved approvals.
- 898d157: Server tracking sends now time out after 10 seconds, the default of the PostHog, Segment and Amplitude Node SDKs. An analytics endpoint that stops answering no longer holds a connection per event for up to Node's 300-second limit.
- 766fa43: Verify terminal status and reason after an ambiguous status write.
- 0c211bc: Keep approval continuations on their originating turn and tell the model not to repeat an approved action.
- Updated dependencies
  - @agent-native/agentkit@0.220.0
  - @agent-native/recap-cli@0.5.89

## 0.219.0

### Patch Changes

- Release all public npm packages with a patch version bump.
- bf92e9d: Restrict A2A bearer token verification and failure diagnostics to the supported HS256 signing algorithm.

  Report unsupported signing algorithms as a distinct diagnostic cause.

- 9701c0d: Hold route module preloads until 4 seconds after the page's load event, so Safari no longer logs "preloaded using link preload but not used" for every warmed route. Meanwhile, module files are fetched into the HTTP cache, so early clicks still skip the network. Hovering, touching or focusing a link still preloads it right away, and data warmup still starts right away.
- 619ddc8: A run that finishes no longer marks itself aborted as "displaced" when the periodic abort check reads its own completed status mid-finalization. Delegated A2A calls no longer report a successful specialist run as "aborted before completion".
- Updated dependencies
  - @agent-native/agentkit@0.219.0
  - @agent-native/recap-cli@0.5.88

## 0.218.0

### Minor Changes

- fc038a0: Add opt-in transcript positioning and chart presentation controls to shared chat, including regular tool-call renderers.

### Patch Changes

- 84e4b2e: Exclude the Chat sidebar regression test when deriving the Builder Code starter, which replaces that sidebar, so newly scaffolded apps typecheck without orphan imports.
- 84e4b2e: Add a result-bearing chat-list refresh method so ownership-aware adapters can preserve local rows and changes after failed or superseded refreshes.
- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.218.0
  - @agent-native/recap-cli@0.5.87

## 0.217.0

### Patch Changes

- 6c3f3cb: Let each command menu add ordered app commands, nested pages, selected-row previews, filter launchers, no-match suggestions, and an embedded chat slot without replacing the shared menu. Apps can also choose a shared wide dialog, supply search and empty states, report when dynamic result components contain rows, control selection and result placement, and opt into custom footer content or portal containers.
- 78abb26: Request Builder content API scopes and expose the selected OAuth connection identity for source-bound content access.
- b07c13b: `describe-workspace-apps` now shows each app's authored "when to use" guidance, so the agent sees the same text the ranking matched on. Workspace usage tools now say plainly that they have no customer data and point to the app's own customer or billing actions or the owning app, instead of leading with the owner/admin permission rule.
- Release all public npm packages with a patch version bump.
- 642114a: Sign workspace-app user assertions with the deployment A2A secret so Dispatch preserves user identity.
- Updated dependencies
  - @agent-native/agentkit@0.217.0
  - @agent-native/recap-cli@0.5.86

## 0.216.0

### Patch Changes

- b28df00: Agent chat now validates durable queued submission receipts against the original session and message identity, preserves retry context after an unreadable acknowledgement, and prevents attachment payloads from being admitted under a mismatched receipt. Queued follow-ups keep their attachment references, drain at completed-turn boundaries, and expose terminal receipt states so mobile turns can settle when admission expires or is blocked.
- b28df00: Preserve accepted inbox order, bounded retry behavior, effective run settings, and inline attachment identity when Agent-Native chat submissions are queued or promoted.
- b28df00: Bound queued submission drain recovery retries and block receipts after the retry limit.
- b28df00: Keep receipt-backed queue promotion under the durable inbox retry policy and report cancellation failures without marking queued mobile turns stopped.
- Release all public npm packages with a patch version bump.
- b28df00: Stopping a promoted queued chat message now cancels its submitted run durably, while stopping during promotion prevents that receipt from being submitted.
- Updated dependencies [b28df00]
- Updated dependencies [b28df00]
- Updated dependencies [b28df00]
- Updated dependencies
  - @agent-native/agentkit@0.216.0
  - @agent-native/recap-cli@0.5.85

## 0.215.0

### Minor Changes

- 4fd6b35: Add chart tick intervals, horizontal-bar spacing controls, and direct icon actions.
- df1b3df: Expose an opt-in archived-thread filter in paginated chat history lists and searches.
- 34d2fdc: Expose a bounded application-state maintenance scan scoped to the current app
  namespace that returns only session and key metadata.

### Patch Changes

- 6448b38: Keep run status and terminal history consistent when an abort wins, and require terminal checkpoint writes to persist before publication.
- 9f4d2e7: Add `getFeatureFlagRulesStrict` to `@agent-native/core/feature-flags` for flags that route data. An unconfigured flag reads as off, as it does with `getFeatureFlagRules`. An unregistered key or malformed stored rules throw `FeatureFlagRulesError` instead of quietly reading as off.
- 47d2072: Keep first-touch attribution for a year. The browser now sends its first touch to `POST /_agent-native/auth/attribution`, which keeps it in an `an_fts` cookie that our server sets, expiring 365 days after the first visit. That copy survives Safari's seven-day limit on cookies written by page JavaScript, restores the browser's own copies when they are cleared, and is the first touch signup reads unless the browser holds a better one. Last touch still lasts 30 days, and the server now writes `an_ft` and `an_lt` again so Safari keeps them for those 30 days. Visitors in the EU, the rest of the EEA and a few nearby territories (the countries builder.io asks for consent) get no attribution stored until they opt in to targeting cookies. The opt-in lives in an `an_consent` cookie, written by the new `@agent-native/core/client/consent` module and again by our server (`POST /_agent-native/auth/consent`) so Safari keeps it for its full year, which also tells the app whether this visitor is in that region (`GET /_agent-native/auth/consent-region`, from the request's country, with the time zone as fallback). A later reject clears stored attribution. Everyone else is tracked as before.
- f43eec1: Show every edit of a suggestion proposal as accepted or rejected as soon as Accept remaining or Reject remaining is clicked, and restore them if the decision fails.
- Release all public npm packages with a patch version bump.
- 34d2fdc: Declare reviewed MCP mutation hints on shared core actions.
- f872004: Load the edits of a suggestion proposal in two queries when deciding it, and report a stale edit found while saving the decision as a conflict.
- 6448b38: Persist timeout continuations only after their run is admissible as truncated, and keep missing run rows distinct from terminal runs.
- 34d2fdc: Enforce per-image and aggregate expanded image byte limits while parsing PPTX files.
- 6448b38: Only advertise a run continuation after its checkpoint is durable, and keep failed chat projections retryable.
- c3d5580: Recover a stopped worker's stale automation history under the owner the run was recorded with. Legacy shared automations store their history under the resolved execution identity — the organization for org-bound runs, the creator otherwise — so querying the resource owner left those runs open until the 25-hour reaper.
- 465d097: Remove the obsolete shader package from the Vite optimization catalog.
- 34d2fdc: Allow Slides 2 to discover AgentKit capabilities and use its workspace connection catalog under its own app identity.
- 32ecc17: Document local prerequisites for turn-into-app and keep bundled community skills in sync.
- 9205a78: Clarify concise Slack replies after a feedback PR merges, including the PR link, beta expectation, and follow-up ownership.
- 7ba1d99: Watch generated bridge modules during development so recompiling an iframe or worker runtime refreshes Vite's cached module without restarting the server.
- a1af4d8: The resource access screen checks a trashed resource's status every 12 seconds, so a restore made in another tab or by an agent reopens the resource without a reload.
- 32ecc17: Tell agents to override generated app instructions that forbid setting `AUTH_DISABLED` for the local first screenshot, while keeping the flag loopback-only and removing it before the production build.
- 44a85ea: Actions report a transaction PostgreSQL rolled back to break a deadlock (`40P01`) or a serialization conflict (`40001`) as a typed `transaction_conflict` (409) error instead of an untyped "Failed query". The message tells the caller to read the current state and redo only what is missing, since anything the action saved outside that transaction stays saved.
- 4b0bb1e: Usage metrics tools now say they only cover this organization's members and return a typed error pointing to the owning app when asked about an external customer's usage.
- Updated dependencies
  - @agent-native/agentkit@0.215.0
  - @agent-native/recap-cli@0.5.84

## 0.214.0

### Minor Changes

- 05d1481: Add app-scoped theme family preferences and shared chat presentation controls.

### Patch Changes

- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.214.0
  - @agent-native/recap-cli@0.5.83

## 0.213.1

### Patch Changes

- 513dc02: Recommend the GitHub connection for Content, which can link a collection to a GitHub folder.
- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.213.1
  - @agent-native/recap-cli@0.5.82

## 0.213.0

### Minor Changes

- b58658d: Allow organization owners to opt in to current-member A2A delegation with capped member permissions and durable audit provenance. Improve app discovery and Dispatch routing for connected analytics and customer credit questions.

### Patch Changes

- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.213.0
  - @agent-native/recap-cli@0.5.81

## 0.212.1

### Patch Changes

- Release all public npm packages with a patch version bump.
- b697ec4: Use organization-scoped secrets for workspace app registry authentication and show which Dispatch query failed.
- Updated dependencies
  - @agent-native/agentkit@0.212.1
  - @agent-native/recap-cli@0.5.80

## 0.212.0

### Minor Changes

- 3b8788a: Add versioned action receipts, CloudEvents-compatible domain events, strict serialization, and an opt-in atomic transaction seam.
- 9d61445: `executeAgentToolCall` accepts optional `automation` and `runId` and hands them to the action it runs, so an action called through the guarded executor sees its automation lineage and its audit event carries the run id. New `persistAgentTurnToThread` (exported from `@agent-native/core/server`) saves a finished turn's prompt, tool calls and reply into a chat thread, so a turn run directly through `runAgentLoop` can be opened afterwards.
- 9d61445: New `getBuilderBranchStatus` and `sendBuilderBranchMessage` (exported from `@agent-native/core/server`) read the state of a Builder agent branch (agent state, last activity, archived or deleted, pull request status and URL) and send it a follow-up message. Both take an explicit `projectId`, never create a project, and fail with a typed `BuilderBranchError` whose `code` and `retryable` flag tell a missing branch, a rejected credential, a timeout, a rate limit, and an unreadable response apart.
- 9d61445: Add `registerJobRunner(id, fn)` to `@agent-native/core/server` so an app can run a recurring job's tick in its own code instead of the agent loop. A job opts in with `runner: <id>` in its frontmatter; the scheduler hands each scheduled or manual run to the registered function with the run's context and abort signal, and settles the run history and failure streak itself. An unregistered runner id, a runner combined with an execution host, or an event or webhook trigger on a runner job fails with a typed error instead of running as a prompt. History retention now evicts skipped runs before successful or failed ones.
- abdfc9d: Add a friendly trigger-first automation editor with on-demand automations, registered event and email selection, and reusable friendly schedule fields while retaining advanced cron support.
- 9f7d0d4: Add `analytics.headScriptSrc` (`AGENT_NATIVE_HEAD_SCRIPT_SRC`) to load a deployment-specific HTTPS script with `defer` on every server-rendered page.
- abdfc9d: Add dialect-portable automation sharing storage and transaction-scoped resource write primitives.

### Patch Changes

- fb0f136: Record `agent_connected` and take its one-time reconnect claim only when first-party Agent-Native analytics is enabled, so a deployment that tracks only through PostHog, Mixpanel, Amplitude or a webhook doesn't use up the claim before first-party analytics can receive the event.
- ef5327d: Batched action reads now authenticate like their own GET in the desktop app's local development sign-in, instead of returning 401 per item and clearing the persisted query cache.
- 71749d3: Add `ownership` (`all`, `mine`, `shared`) to chat history list and search, return `ownerEmail` and `accessBasis` on each thread summary, report `hasMore` from the thread list route, and add a `useChatThreadList` hook that pages each list independently.
- 71749d3: Reset chat history rows, loading, errors, and paging synchronously when the list identity changes, and retire previous list handlers before passive effects. Preserve loaded rows and offsets when a refresh of the same list fails.
- 71749d3: Recheck current organization membership before returning shared chats or applying organization share grants, while preserving ownership and direct access.
- 71749d3: Reject empty or repeated `ownership`, `limit`, and `offset` query parameters and unsafe pagination integers before chat history list or search reads. Apply ownership and pagination defaults only when parameters are absent, while retaining the page-size cap for valid limits above 200.
- 71749d3: Add `refreshOnThreadUpdates` to `useChatThreadList()` so callers can disable thread update event refreshes while retaining initial loading, manual refresh, and paging.
- daa04e7: Add live copies to `@agent-native/core/collab`: a collab document whose Yjs state is the only writable copy of a body, with its text derived from that state on every commit. `defineLiveCopy` declares, under a `name` that a later definition replaces (work the replaced or released binding started commits nothing unless its transaction was already committing), which documents are live copies, the bounded task runner that does their Yjs work, and an optional `persist` hook that writes the app's own rows in the same transaction; `persist` may return `{ derived: false, reason }` to leave them alone. `applyUpdate` commits client updates through it, and once a binding is defined the update route's ack carries `liveCopy` (`derived`, `not_derived` or `unchanged`) and `liveCopyReason`. `mutateLiveCopy` applies a named edit, retries on version conflicts, and can write the caller's own rows in the same transaction through its `persist` option. On a changed edit, an attempt a peer overtook stops before that persist runs, exactly so when the binding's `persist` takes a lock every commit of the document shares; for an edit that changes nothing, the persist runs first, so it can compare the exported `loadYDocVersion` with `change.version` and return without writing to have the edit redone. Live-copy commits also require the row's stored bytes, not only its version, to be the ones the edit read. `seedLiveCopy` seeds an absent or empty copy, and `readLiveCopy` tells absent, empty and malformed state apart; all three throw `not_live_copy` for a document the binding does not cover or a binding that was released or replaced; an update or edit that would empty the field is refused, so a seed never refills what a user deleted. These writers, and `applyUpdate` on a live copy, refuse to run inside a caller's transaction, whether opened with `getDbExec().transaction()` or Drizzle's `transaction()`, with `write_refused` / `caller_transaction`. Failures are a typed `LiveCopyError`; other collab write paths refuse live copies with `write_refused`, and `getDoc`, `getText` and `getJson` refuse them with `read_refused`.

  A live copy's Yjs merge, derive, seed and edits run only in `createBoundedTaskRunner`: worker threads with a terminable deadline, a heap limit, input and output size limits, and a bounded queue. Where worker threads do not exist, runs fail with `unavailable` instead of running inline. Writes waiting on one live copy are bounded by the binding's `maxWaitingWrites` (default 16); past it a write fails with `build_failed` / `queue_full` instead of holding its payload. Readers of a row an instance has not cached share one runner task, so a burst of editors opening a page does not fill the runner's queue, and the row's derived text is cached with its bytes, so `readLiveCopy` of a cached row runs no task. The runner's module exports `defineLiveCopyTasks(...)` from `@agent-native/core/collab/live-copy-tasks`; import it as `./tasks.ts?bounded-task` to bundle it at build time. The Vite, server and `@agent-native/core/vitest-config` builds all resolve that import, so app tests load modules that use it.

  Passing `onContentSync` to `createCollabPlugin` now throws at startup. The option was declared but never called; use a `liveCopy` binding to derive a document's text instead. `createCollabPlugin` takes that binding and maps live-copy failures to HTTP 409, 413, 422, 500 or 503. The state route answers 400 only for a `stateVector` that does not read as a Yjs state vector; other read failures keep their own status instead of being reported as a bad vector.

- 70e6f58: Stop a lone collab editor from polling every 2.5 s on serverless when its app posts updates under its own tab id instead of `getBrowserTabId()`.
- 71749d3: Ask for confirmation before a resource becomes visible to the whole organization. `ShareButton` and `ShareDialog` now hold a private-to-Organization change until it is confirmed; Cancel leaves the saved access and cache untouched, and a failed save stays open to retry. Core adds `useShareVisibilityTransition` (request, confirm, cancel) and the toolkit adds `ShareVisibilityConfirmDialog` and `ShareGeneralAccessRow` for apps that compose their own sharing surface. `useShareButtonController.handleVisibilityChange` stays as a deprecated alias for `visibilityTransition.request`, so it also waits for confirmation; its promise resolves once the change is saved, rejects when a direct save fails, and for a held change stays pending through confirmation failures (retry is possible) until it saves or is cancelled or invalidated (`ShareVisibilityNotSavedError`). Visibility requests from a closed surface are ignored, and a pending visibility change never carries over to another resource. Saved share and visibility changes to chats also refresh the chat history lists.
- 9d61445: An error from a Builder API call that Builder refused (`runBuilderAgent`, `createBuilderProject`, `findBuilderProjectForRepo` and `requestBuilderBrowserConnection`) now carries Builder's HTTP status as `builderStatus` for every status. Before, only a 401 was typed, and the status of any other refusal was lost whenever Builder's own error text did not name it. Messages and error types are unchanged: a 401 is still the reconnectable `ActionContractError`, and every other status is still a plain `Error`.
- 9d61445: An agent's connection request card now stays in the chat. Saved chat history keeps `connection.requested` and `connection.updated`, so the card survives a thread reload or page refresh, and a chat that is waiting on an open connection request no longer shows the "server says this chat is no longer running" notice while the server's run has ended by design.
- 9d61445: Fix self-dispatch from an agent turn or a CLI action forwarded to the dev server. With no inbound request to read a host from, the local fallback guessed `localhost:3000`, so a run started by the chat agent (for example a queued automation run) failed with an opaque `fetch failed` whenever the app was served on another port. The local fallback now uses the origin the current request was served on; configured deployment URLs are unchanged and hosted deployments still require one. A dispatch that gets no HTTP answer now throws the new `SelfDispatchNetworkError` (exported with `SelfDispatchHttpError` from `@agent-native/core/server`) carrying the `target` origin and the socket code such as `ECONNREFUSED`, and `SelfDispatchHttpError` carries the `target` too. The existing messages keep their text, with the target and code added to the network one.
- 565a819: Persist compact action write receipts on completed run events and expose exact-turn run metadata.
- 565a819: Keep duplicate submission abort markers from masking the accepted run in active status lookups.
- f8d0086: Mark `extension-data-get` read-only, so data programs and `run-code` can read an extension's stored data through `appAction`, and MCP hosts see the read advertised with `readOnlyHint: true`.
- 96e2cf6: Discover and rank authorized workspace apps across the organization directory, and add Lab-gated installs from reviewed, pinned community app templates.
- d24c71c: Reloading a chat no longer shows a second copy of a reply when folded runs streamed into the same assistant message, and that message keeps streaming when an earlier folded run settles. A continuation that starts after its predecessor finished now appends to that reply, and one that fails or never writes no longer changes its status. Reloading while a continuation is still carrying an earlier run's reply no longer leaves that reply streaming after the continuation finishes.
- a4f940a: Deploys on Netlify no longer treat the AI Gateway's injected provider keys and endpoints as a configured model provider. Netlify fills `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` and the matching `*_BASE_URL` vars at runtime on credit-based teams, so a fresh deploy skipped the Connect AI step and ran on the deployer's Netlify credits. These values are now ignored, so Builder and bring-your-own keys behave as on any other host. A key or endpoint the deployer sets themselves is still used.
- Release all public npm packages with a patch version bump.
- b45465b: `externalAgents.denyActions` now removes an action from every MCP catalog. Before, it applied only to the connector, directory and app catalogs, so a denied action could still be listed by the default compact catalog, found through `tool-search`, and called with the full-catalog opt-in. `tools/list` and `tools/call` also refuse a denied name, which covers tools built outside the action map, such as the full catalog's `ask-agent` and the directory widget's `create_embed_session`. Denying `ask_app` also removes `ask-agent`, which runs it. A directory profile that lists a denied action, in its catalog or in a widget grant, now fails validation, as it does for an action that isn't exposed to MCP.
- 71749d3: Refuse different visibility targets while a resource save is in flight, while joining repeated targets and allowing retries after settlement. Preserve optional ownership metadata on legacy `ChatThreadSummary` producers and export `ChatThreadListRow` with required metadata for list and search results.
- 565a819: Expose shared continuation and abort-reason checks to client integrations, and identify same-turn terminal successors in run status.
- ec68a31: Make AgentKit replayed starts reuse the same submission without accepting a different turn that reuses its runtime run ID.
- acbcb0b: Add PostgreSQL process-crash coverage for durable Agent-Native tool recovery.
- 4c5ce0f: Remove the unexported `experiments/store` compatibility module; nothing imported it.
- 71749d3: Keep optimistic sharing visibility updates owned by their resource cache entry. A failed save restores that resource's visibility after navigation without overwriting newer share data or affecting another resource's sharing controls.
- 9d61445: Drop the retired Factory feedback-dispatch and PR babysit actions from the legacy MCP destructive-hint baseline.
- 9d61445: Drop the retired Factory graph and rule actions from the legacy MCP destructive-hint baseline.
- 565a819: Run-status reads now distinguish unavailable database results from idle threads and report when best-effort stale-run cleanup fails.
- 71749d3: Keep visibility controls busy and locked across sharing-surface remounts until physical saves settle. Load organization details only for confirmation, preserve search-specific empty states in sectioned chat history, and document malformed history-pagination requests returning HTTP 400.
- 86f60e5: Staged datasets now have a per-user quota (50 MB and 200,000 rows per app), so one user's writes evict only their own older datasets. A 500 MB, 2 million row app-wide backstop is the only limit that can evict other users' data. Every write removes datasets that have gone 14 days without an update, and querying a removed dataset fails with `staged_dataset_removed` instead of "not found".
- 72e097a: Preserve repeated tool-call occurrences, pair results by execution-step identity, recover in-flight steps created with the prior provider-ID key, safely attach duplicate queued submissions to their live run, and drain discarded replay streams when the runtime cannot close them.
- 71749d3: Reject invalid explicit pagination arguments in chat history client requests before fetching. List, search, and lifecycle requests share positive safe-integer limit and non-negative safe-integer offset validation; valid limits above 200 still reach the server for capping.
- 1d3c941: `agent-native template status`, `diff` and `sync` no longer report every file as changed when git converts line endings (`core.autocrlf=true`, the Git for Windows default): the template baseline is written and read without `core.autocrlf`/`core.eol` conversion, and app files checked out with CRLF on paths where git normalizes line endings are compared and merged as the template's LF, and written back with CRLF when every line had it.
- b36f7c5: Keep the bounded-task esbuild helper out of runtime collaboration imports.
  Import `bundleBoundedTaskSource` from `@agent-native/core/collab/bounded-task-bundle`.
- 70ad3e4: `agent-native upgrade` adds `"@agent-native/*"` to `minimumReleaseAgeExclude` in workspaces scaffolded before 0.197.0, so a same-day framework release no longer blocks `pnpm install`.
- Updated dependencies [d24c71c]
- Updated dependencies
  - @agent-native/agentkit@0.212.0
  - @agent-native/recap-cli@0.5.79

## 0.211.0

### Minor Changes

- f60152f: Require approval for `needsApproval` actions on every surface. HTTP action routes and generated Workers entries now run an approval-gated call only for the signed-in app UI (or its MCP directory widget); a bearer token, MCP OAuth token, org service token, A2A peer, or other HTTP caller gets `409 approval_required`, and an unproven browser call gets `403 ui_capability_required`. The app's client now presents its UI capability with every write from a signed-in session, so the 403 and one retry are only the fallback for an expired or rejected capability. `revoke-org-service-token` and the credential, membership, and app-access actions in core, Dispatch, and Scheduling now ask for approval on every call, with "always allow" off.

### Patch Changes

- Release all public npm packages with a patch version bump.
- 48bce21: MCP tool calls from a verified user now carry that user's Better Auth id in the request context (`authUserId`), as browser sessions do. Gates keyed on it, such as Clips' free hosted storage, now treat an MCP caller like the same user in the browser. A failed lookup fails the call instead of running it as a user with no account.
- 643b253: Let hand-written action queries join the per-user persisted browser cache: `callAction` accepts `onResponse`, and `currentActionQueryCacheBinding` plus `recordActionQueryBrowserPersist` apply the same persist header and binding checks `useActionQuery` uses. `ACTION_BROWSER_PERSIST_HEADER` is exported from `@agent-native/core/shared` for routes that opt in.
- b12d485: `create-resource-suggestion-proposal` accepts `supersedes`, like `create-resource-suggestion`: the author's own earlier pending suggestions on the same resource become `superseded` in the same step that creates the proposal. A single call can now supersede up to 100 suggestions.
- 4fdf78c: Make restored AgentKit runs idempotent when the same turn is replayed.
- d18c71d: Replayed queued submissions now attach to their live run instead of failing with "Duplicate AgentKit run id".
- 5c1875a: Add the Google Search Console logo to the shared integration logos.
- 811b614: Keep the dev server running on Windows when the browser cancels a request mid-response.
- Updated dependencies
  - @agent-native/agentkit@0.211.0
  - @agent-native/recap-cli@0.5.78

## 0.210.2

### Patch Changes

- Release all public npm packages with a patch version bump.
- 043f03f: Start AgentKit readiness checks during hidden session preloading to remove a serial page-load wait.
- Updated dependencies
  - @agent-native/agentkit@0.210.2
  - @agent-native/recap-cli@0.5.77

## 0.210.1

### Patch Changes

- de17c2f: Fix path-mounted Chat commands and embed telemetry, bound raw SQL operations and protect private chat transcripts, show long-running tools earlier, and compress workspace Vercel immutable asset header routes to one pattern per app.
- 3a73a99: Check managed HubSpot OAuth readiness before connecting and guide workspace owners through setup.
- 4ec0f36: `sendFusionBranchMessage` reports `completed` only after the app agent's run finishes, and `unconfirmed` when a dispatched run timed out or was cut off, so callers can tell an unfinished Builder run from a done one.
- a9e3e21: Keep default compact MCP widget tools when action declarations add connector tools to an app without a catalog, while preserving templates' explicit curated tool lists.
- dfb4ffb: Expose collaboration poll events to editor subscribers so open Content editors can acknowledge field flush requests on hosted deployments without additional polling.
- b738cb8: Preserve accepted turn-abort markers and dispatch-gate persistence failures, while surfacing durable cancellation failures before Agent Teams redispatch.
- 1b84641: Serialize Zod 4 literal values correctly in the action schema compatibility fallback so agents receive valid operation tags.
- Release all public npm packages with a patch version bump.
- c3e3063: Expose organization member listing and approval-gated invitations in curated MCP catalogs.
- 79f48bc: Fence turn-abort writes to the live generation and keep queued interruptions retryable until abort and stable-idle checks complete.
- d65df24: Bind hosted workspace registry tokens to mounted paths and use the configured path during receiver validation.
- de17c2f: Use the recorded template ref when rebuilding baselines after a core upgrade.
- de17c2f: Use the Windows system tar executable for CLI archive operations.
- 1b84641: Refresh agent chat context for its application-state key and unscoped state changes without waking on unrelated state updates.
- de17c2f: Keep generated Windows skill links valid after workspace scaffolding is copied.
- 1b84641: Upgrade PGlite to 0.5.9 so repeated failed local queries do not exhaust the database stack-depth budget.
  Batch large mounted action catalogs so unrelated requests do not exhaust H3's middleware call stack.
- 1f18160: Keep recovered and replayed turns in sync with durable run events, and persist approved tool actions before dispatch.
- Updated dependencies
  - @agent-native/agentkit@0.210.1
  - @agent-native/recap-cli@0.5.76

## 0.210.0

### Minor Changes

- 6c7c90e: Enable Brain to query Gong with shared organization credentials, keep excluded connection requests settled, and add a bounded CRM-context account-call recipe.
- 41f86eb: Persist fenced agent execution steps and submission receipts across chat, automation, team, and A2A runs.
- 108b9d9: Keep MCP audit rows and attribute them correctly. A NUL or other control character in an MCP client's self-reported name or version, or a NUL in any other audit value, is now stored as U+FFFD instead of failing the insert and losing the row, and a failed audit write is logged and reported through `captureError` while the audited action still completes. Writes made through `/_agent-native/actions/<action>` with a verified MCP OAuth or connect token now record as `mcp` by the agent, with the credential's OAuth client id, even when the request also sends the frontend header. An approved A2A tool call that runs after its pause now records the paused task's run, thread, turn and network ids. The audit-log event details show the self-reported client, the OAuth client and the approval, with `mcp-client-accepted` labeled as unverified.

  Breaking: the signatures of `recordActionAudit` and `recordOrgAdminAuditEvent` changed. Both now require an `attribution`, made only by `auditAttribution(ctx)` inside an action or `routeAuditAttribution(event)` in a Nitro route, and a call without one throws `AuditAttributionError` instead of losing its row. To migrate, move `caller`, `threadId`, `turnId` and `runId` out of `ctx` (which keeps only `actionName`, `userEmail` and `orgId`) and pass `attribution: auditAttribution(ctx)` with the action's run context, or `attribution: routeAuditAttribution(event)` from a route. Admin changes recorded by hand, such as Restrict personal API keys and the service provider choice, now keep the MCP client, OAuth client and approval instead of storing nulls.

  An A2A call approved on its review page now records `approval: "a2a-review"`, shown as "Approved on the agent action review page", instead of the agent-chat label. Its replay runs outside the paused task's journal again, so an earlier identical call in that task cannot stand in for it. A call's approval (agent chat, an accepted MCP elicitation or the A2A review) and the replay's task ids are held by that call's execution frame, not its run context, so they reach the approved action's own audit rows, including a row it records itself, and not another action it calls, a recursive call, or a later call with a kept context. Two limits remain: a raw (non-`defineAction`) entry called directly from an action's body shares that action's frame, and a wrapper around an entry's `run` must keep its `ACTION_EXECUTION_KEY` (spread the entry) for the action to keep its approval. Without async-local storage no approval is recorded. A service principal's refusal of another call, whether a child action or an agent run started inside an approved action, a dispatcher's approval pause of another call, and its refusal of a call with invalid arguments carry none of the enclosing action's approval; only an action's refusal of itself keeps it, along with that call's reported client, OAuth client, network ids and thread, turn and run ids. An action's approval ends when the promise its `run` returned settles, not when a stream or iterator it returned is consumed, so a timer, an unawaited write, or work done later while consuming that stream records none of it. The dev action bridge runs each call in its own frame, like the HTTP action route. The action entry exposes no frame-evidence helpers, and request input or `ActionRunContext` fields never become evidence. Trusted server dispatcher APIs (`executeAgentToolCall`, `runAgentLoop`) can still supply approval and attribution. The approval pause's denied row, and the agent loop's row for a call it refuses for invalid arguments, now carry the run id.

- d0f6950: Audit rows now record which MCP client made a call and the authorization signal associated with it. `reportedClientName` and `reportedClientVersion` hold the client's self-reported `clientInfo`, `oauthClientId` holds the OAuth client its credential was issued to, and `approval` (`agent-chat` or `mcp-client-accepted`) records the signal for that exact call. `agent-chat` records a person's approval in agent chat; `mcp-client-accepted` records that the MCP client accepted its elicitation, which does not verify who responded. The new columns are nullable, older rows are not rewritten, and CSV and OCSF exports include the new fields. CSV exports also prefix formula-like values in every column with an apostrophe before escaping to reduce spreadsheet formula execution risk.
- fab1c27: Add opt-in MCP output contracts. An action with `outputErrorStrategy: "strict"` and `mcpOutputSchema: true` advertises its `outputSchema` to MCP clients in the shape they receive (array roots wrapped as `{ items }`, open-link fields for linked actions, embed credentials removed, and embed start URLs masked in place as `"[hidden embed URL]"`), and each `structuredContent`, including its formats, is validated against it. Schemas whose constraints redaction or the open-link fields could break are refused when the action is defined. Actions without the opt-in advertise no output schema, as before. A strict output mismatch, an output validator that throws, or a contracted result that cannot be serialized now raises `ActionOutputContractError` (`errorCode: "output_contract_violation"`). A connection request or stop signal raised while a result is checked stays that signal under any output strategy, but with a framework message that never includes returned values. Both carry `effect: "committed"` once a write entered its handler, in the call or in one nested in it (even under a read-only action), and `effect: "none"` otherwise; writes are classified from the call's validated arguments. Committed failures still refresh other sessions over MCP, HTTP, and the in-app agent. The in-app agent reports them as completed side effects, keeps them in the replay journal so a continued turn replays the failure instead of running the write again, and the single-tool result used by A2A carries `completedSideEffect` on failures too. A connection request raised this way keeps its provider, reason, app, and source in its fields, its message, and HTTP `details`. The in-app agent, the plan-mode action registry, HTTP action routes, and MCP now prepare each call once, validating its arguments and classifying it, and run exactly that preparation through `runPreparedActionCall`, which accepts only a call `actionCallIntent` prepared: approval, plan mode, the unknown-write block, parallel batching, read caching, replay, and the action itself all see the validated arguments, defaults applied, without parsing them again. Preparation stops with the run's abort signal and the tool's deadline. A call whose arguments are invalid fails before any gate, never reaches its handler, and is still audited and tracked, discovered actions included; a connection request or stop that input validation throws still takes its own path in the in-app agent. Preparation reads the validated arguments once, property by property, into a frozen plain-data snapshot and hashes its exact, type-tagged encoding (a Date by its time). The snapshot itself is never handed out: each gate (classification, access, approval, plan mode, audit) and the handler gets its own copy of it, so a value changed after preparation, read differently a second time, or changed by another gate, never runs. Validated arguments that have no such snapshot (a getter or setter, a `Map` or `Set`, a class instance, a function) fail the call as invalid before any gate, with or without approval; a direct `action.run()` call still gets schema validation only. `needsApproval` now receives a copy of the snapshot, in the in-app agent and over MCP, and an approval binds to its hash: the approval card still shows the call as the model sent it, but a pending approval stores an `arguments_hash` (a new nullable column on `agent_tool_approvals`), so one recorded before this release is asked for again, and the `approval_required` event carries `argumentsHash`. `runAgentLoop` accepts a plain approval key only with `consumeApproval`, which checks the stored hash; a transport that echoes the key back without one binds it with `approvalKeyWithArguments`, now exported from `@agent-native/core/server`. Every reuse of a call's outcome keys on that hash instead of the raw input. Each `tool_done` carries the `argumentsHash` its call ran with, and a continued turn replays a call only when it recorded a committed effect for that same hash. Reads are deduplicated, cached and reused from the turn's history only for the same hash, so two calls whose defaults prepare differently both run. A call id that more than one call of the turn used, in the journal or the history, names no hash, so none of its results is reused. The zombie-result ledger stores the hash too (a new nullable `arguments_hash` column on `agent_tool_ledger`), and an interrupted write recovers only a result recorded for the same hash; any other stops as an unknown outcome instead of running again. Calls recorded before this release have no hash: a write among them still replays when its raw input matches, as before, their reads run again, and an interrupted write stops. Any unknown outcome, a read's included, holds back every later write of its tool, whatever its arguments, in every agent loop of the request. A read is held back only by an unknown outcome recorded for the same hash, in the run, the journal, the history or another loop of the request, never by another call of its action or one recorded without a hash, and cached reads are dropped after any committed or unknown effect. A call whose run recorded that it changed nothing, such as a write stopped before its handler started, is never held back; only a call with nothing recorded is judged by its result in the history, and only a write timed out, interrupted or left without a result there holds back later writes. A call abandoned on an abort or deadline after a write in it entered its handler, including a write nested in a read, records an unknown outcome and recovers its late result from the ledger instead of running again; `retrySafe` and a write receipt narrow only an action's own write, never one nested in it. A failure's `effect` speaks only for the call that raised it: raised by a strict read inside a plain action entry declared as a write, it fails that entry as `committed`, not as a call that changed nothing. Post-turn autosave (`onAgentTurnComplete`) also runs after a call that failed once its changes were saved.
- 38ccdb4: Expose a Web-only MCP Fetch adapter at `@agent-native/core/mcp/fetch`.
- 38ccdb4: Export a Web Request-to-Response MCP protocol adapter for non-H3 runtimes.
- 937af16: Surface web search in the first agent tool set, clarify when to use it instead of web-request, and list Builder-managed search as an always-recommended included service in onboarding and Infrastructure Settings.

### Patch Changes

- 7c4669b: Keep app work local by default and reserve A2A for peer-exclusive needs.
- 9156c9d: The agent and MCP clients can no longer create organization service tokens or change a service principal's policy or lifecycle. These stay available to owners and admins through `connect --service-token`, the HTTP action routes, and settings.
- aecef0c: Help the agent find the right tool, and keep runs from ending in an ambiguous state: the system prompt now names every loadable tool, grouped by topic, in its cached prefix, with MCP names delimited as untrusted data; `tool-search` ranks with BM25 (plural- and stop-word-aware) and suggests close names instead of returning nothing; the agent is told when earlier tool loads could not be restored; unreadable terminal events no longer let an older outcome hide an unknown newer one; and a failed inline claim during background dispatch is retried and logged instead of looking like a worker claim.
- e48e8b5: Let agents list organization members and invite people. `list-organization-members` returns members and, for owners and admins, pending invitations. `invite-organization-member` sends one member invitation through the same path as Settings > Members, asks the user to approve every call in chat and over MCP, and cannot grant admin. Invitations sent from settings or by an agent are now recorded in the organization audit log for owners and admins.
- 578c558: Agents now see the `details` a `fail()` attaches. The in-app agent and MCP tool results add an `Error details: {...}` JSON line after the message and error code, and MCP results also carry `structuredContent.error` with the message, code, and details, unless the tool advertises an output schema. Details are redacted like error messages and capped at 2,000 characters; when they run over, small top-level entries are kept and the rest are listed as omitted. An action that told agents to read `details.importId` (or any other detail) now works as written.
- 880bc72: Expose the agent run start time to final-response guards for stable relative-date checks.
- 41f86eb: Serialize turn cancellation with execution lease claims so a worker cannot retain a live lease after its run is aborted.
- 41f86eb: Project run lifecycle fields from durable SQL state in AgentKit thread snapshots.
- 3be3035: Brighten the Learn more link on shared signup pages.
- c498fae: Add `resolveWorkspaceConnectionsForApp`, which returns every workspace connection the request user may use for an app in one pass: one connection list, one user-scope filter, and one grant list.
- e9b8f80: Keep production evals on the shared chat path, safely retain failures, and keep provider error details private.
- 7028ea5: ChatGPT plan status lists saved accounts again on a request that is not a local loopback, still without reading the Labs preference there.
- 067e3b8: Explain why email sign-in and verification links require a confirmation click.
- 26bd989: Show saved subscription accounts in unsupported OAuth status responses while preserving loopback privacy.
- 7028ea5: A collaborative document connection stops polling and pushing presence while it waits to be disposed, so switching away from a document that is then deleted no longer requests it and gets 404s.
- 7028ea5: A collaborative document no longer starts a second polling loop when the window regains focus, the tab becomes visible, or sync restarts while a poll is still in flight, and a poll request that never answers is abandoned after 15 seconds so polling resumes.
- 41f86eb: Recover a missing queued-message projection from its durable submission receipt before promotion.
- 9c277b7: Advertise reviewed MCP tool annotations for framework tools. The `bash`, `edit`, and `write` coding tools and the `set-service-principal-lifecycle` and `set-service-principal-policy` actions are destructive, and `ask-agent` is destructive and open-world.

  `run-code` and `web-request` now advertise `readOnlyHint: false`, `destructiveHint: true`, and `openWorldHint: true` over MCP, and OAuth tokens need `mcp:write` to list or call them. Both are still read-only to the in-app agent. More generally, MCP treats a read-only action as a write when its plan-mode effect can classify a call as a write, or when it declares `readOnlyHint: false`. That covers the scope check, the derived hints, ask-app-only write filtering, and directory-profile validation. Dev discovery now keeps an action's `planMode`, so its plan-mode effect also reaches the in-app agent in dev, as it already does in production.

  MCP clients of a dev server see new hints for the files it discovers as tools. Before, every discovered tool advertised `readOnlyHint: false`, `destructiveHint: false`, and `openWorldHint: false`, whatever the file declared. Now a discovered action advertises the `mcpAnnotations` it declares. One that declares none advertises `destructiveHint: true` and `openWorldHint: true`, or `readOnlyHint: true` and `openWorldHint: true` if it is read-only; a file wrapped as a command-line tool counts as a write. These framework defaults live in the action entry's new `mcpAnnotationDefaults`, so `mcpAnnotations` holds only hints an action declared itself. Production catalogs do not include discovered files.

  Export the framework action loader list so contract tests can load every entry strictly.

- 208f4e3: Keep forwarded and unresolved loopback status requests from reading saved ChatGPT accounts.
- dd132f7: Reorganize the Chat docs into the five-page structure (Overview, Features, Talk to the Agent, Cross-App Use, Developer Guide). Fold "Your First Feature" into the Developer Guide and redirect the old page.
- 3215556: `verifyScopedAgentAccessToken` no longer accepts scoped agent-access tokens minted in the older format that embedded the resource id in the payload. Links and approval emails minted before the compact format shipped (7 days at most) stop verifying, and the caller sees a normal failed verification. `signShortLivedToken` and `verifyShortLivedToken` are unchanged.
- 7ade653: Links in an extension that open a new tab (`target="_blank"`, Cmd/Ctrl/Shift-click, or middle-click) are now opened by the host page, http/https only and with noopener, instead of as popups of the sandboxed iframe, so pages like HubSpot records load instead of rendering blank. The extension iframe's sandbox and `window.open` are unchanged.
- 41f86eb: Improve durable run recovery by reusing completed action receipts and recording terminal metadata atomically.
- 8e84193: Tag first-run onboarding analytics events with an experiment id and variant so setup-page tests can be compared in Analytics. Persist the assignment so first-run outcome events retain the variant across reloads. Add `isAgentNativeAnalyticsConfigured()` so experiments can skip users whose events have no analytics destination.
- 208f4e3: Preserve app routing when extension shells open external links and avoid reading local-only OAuth settings on non-loopback status requests.
- 774af36: MCP tool text that is cut at 2,000 characters now states the original and shown lengths and says the result is incomplete, and names the action's paging inputs when it is read-only.
- Release all public npm packages with a patch version bump.
- c19512c: Hide embed start URLs and their tickets from direct MCP tool results when they are nested in another URL, used as an object key, or sit beside a `ticket` field, including a ticket beside `_agentImages`, and in error messages, action links and image notes. Direct results are read as JSON before anything else, so a `toJSON` method or getter cannot add a start URL after the check. When anything a call produced holds a start URL, including a proxied tool's `_meta` or a URL an action's link builds, the call's text and `structuredContent` drop every `ticket` field and replace any whole string that echoes that ticket, raw or escaped, and `_meta` leaves out any entry that carries it other than the widget's embed start and source. A result the check cannot fully read, because it is not JSON data (such as one holding a BigInt) or holds a string escaped more deeply than the check reads, is withheld whole. A write, told by its effect rather than by whether it sends change events, still reports success and records its change, its resource hint read from the result as the action returned it, as it does when building its response fails after it ran, and its widget still gets any session it minted; a read fails. An action with an MCP output contract instead fails, read or write, with its `output_contract_violation` error, which tells the model not to retry a write, and a write still records its change; such a result that is not JSON as returned (a function or symbol at its root, a `toJSON` that returns `undefined`, or a BigInt or cycle in an image entry) now fails that way, where it used to be sent as `{}` or lose the image. An error that cannot be read, such as one whose getter throws, becomes a fixed failure instead of a protocol error. A value an action's schema, gate or handler throws that cannot be classified is replaced, before any caller sees it, by a plain error that says so, so MCP, HTTP and A2A routes, the agent loop and the audit log all get an ordinary failure, and what the call did follows its write evidence. Server warnings that print an error or an output schema's issues hide any start URL in them. The log and error capture of an input schema that cannot be sent to a provider hide its reason and path together when either names the start route, never call a method on one that is not text, and no longer attach the original error. Converting an action's input schema for the MCP tool list or the agent's tools no longer throws: whatever reading or converting it throws leaves that action out with a reported reason, any start URL in it hidden, instead of failing the whole list. A widget write that produced nothing is still flagged `isError`, so the host mounts no empty widget, but it says its change was saved and records it. A result is classified once, before anything else can fail, as `isMcpActionResult` reads it: a proxied tool's text, `raw`, `raw.isError` and then the wrapper's other own enumerable fields each get one classification read, so an inherited, hidden or getter flag counts, and neither a field's getter nor the later JSON copy of `raw` can change the status. A start URL in those fields, such as the tool's `input`, still hides the ticket. Each of those fields is copied as JSON on its own, so one named `toJSON` is never called, and one that is not JSON data withholds the result. The response is built from those parts, so a directory projector cannot clear a reported failure, and the change marker's resource hint reads the same result. A status that cannot be read is never taken for success: the response says so, with `isError`, and a write still records its change. A failure after the action ran is described once, checked whole, its error code included, against everything the call had built by then, directory projections and links included. That one description goes to the response and, when the call is recorded as an error, to MCP analytics. One that cannot be checked becomes a fixed sentence, which for a result that is not JSON data says so. Error capture gets that sentence, and the checked description of a write that is reported as completed. An error from before the action returned, thrown by the action or by its approval request, has a start URL in its message and type hidden in the response and MCP analytics alike. An action's link is built from the result as the action returned it, and checked with the rest of the response. Images are checked against everything the call built, and one that carries a credential is left out whole; image bytes are not scanned while the call's credentials are collected. A `ticket` field is read in any escaping the check decodes. Shared MCP action calls hide echoed tickets the same way, and report an unreadable result as a `result`-stage failure. App-only tools such as `create_embed_session` now return their start URL in `_meta["agent-native/embedStart"]` instead of `structuredContent`, and the embed widget reads it from there.
- ca67d21: Advertise MCP tool input schemas that pass the Anthropic, OpenAI and Gemini schema rules Core pins. A root `anyOf`, `oneOf` or `allOf` is flattened into one object, and the schema description lists the argument sets it combined. Hand-written JSON schemas get the same keyword stripping as Zod schemas. A typeless `const` or `enum` gets an explicit type taken from its values, so Codex no longer narrows `{ "const": 1 }` to a string. A string `const` is advertised as a one-value `enum`, which Gemini honors, and `maxItems` moves into the description, because Gemini refuses a forced call to a large bounded array. Gemini's `enum` holds strings only, so an `enum` that lists a number, boolean or `null` keeps its type and lists its values in the description instead; one value becomes a `const`. Over MCP every rewrite only widens what the schema accepts, boolean subschemas included. The in-app copy does too, except that it admits no array directly inside an array, because the in-app Gemini adapter drops `$ref`, so nothing there can recurse. Actions still validate calls against their own schema.

  A schema reference that does not resolve, including one that names an inherited property such as `#/$defs/__proto__`, now fails with a named error instead of disappearing when its branch is flattened. References spelled as encoded pointers or `$anchor` names are rewritten to plain pointers first, and one into a `oneOf` branch or a `not`, which stripping rewrites or removes, is moved into root `$defs` so it still resolves; an `$id` below the root, a non-local `$ref` and `$dynamicRef` are refused. A `const` that its own `enum` does not list, a `const` or `enum` with no value of the position's `type`, such as `{ "type": "string", "enum": [1, 2] }`, or an empty `enum`, `anyOf` or `oneOf`, is refused the same way, since that position accepts no value, and so is a root schema no object satisfies, such as an `allOf` with a string branch, which flattening used to advertise as an object schema. A root `$ref` whose target is an object schema counts as one. These checks read JSON Schema 2020-12, the dialect MCP assumes, so `defineAction` now asks schema libraries for 2020-12, which Zod emits with `$defs` and `prefixItems` tuples. A schema is checked when its `$schema` is absent or the official 2020-12 URI. One that names another dialect, such as draft-07, or an unknown URI, gets none of these checks beyond an object root. It is offered stripped and without `$schema`: the stripping still types a typeless `const` or `enum` and describes a non-string `enum` as above, but its root is not flattened, a string `const` stays a `const`, and `maxItems` stays. A property or definition named `__proto__` or `constructor` keeps its own entry through every rewrite. In the in-app agent and over MCP, an app action with such a schema is left out of the tool list and logged as an error, so the other tools keep working. So is an action whose input schema is not an object, which over MCP used to fail the whole tool list, including a `false` schema, which the in-app agent used to take as no schema. Each converter reads an input schema once, into a plain copy that it checks and converts, and never edits the schema or a schema library's output in place. A getter, a value JSON cannot hold such as `NaN` or a BigInt, a cycle, an object that is not plain, or one whose reads throw leaves the action out with the position and reason, instead of being checked as one value and advertised as another. Only an action whose schema library emits no JSON Schema is still offered as taking any object; when finding or running the library's emitter, a check or the conversion throws, `defineAction` keeps the reason with the tool it builds, and the action is left out, also when it is copied with that tool. Another action defined with the same schema is judged by its own tool. Other surfaces that describe actions, such as A2A agent cards, the action manifest and WebMCP, tool-search summaries and the framework prompts, still list such an action with its stripped schema or any-object parameters. Over MCP the instructions do not name it either, and `tools/call` answers it as an unknown tool. A remote MCP tool gets the same checks, and one that fails them is held back when its server's tools are listed: the server stays connected with its other tools, and its integration status names the unusable tool and why. Reconnecting the server from Integrations lists its tools again over the same connection, so calls already running on it are not interrupted. Those lists run one at a time per server, so an older answer cannot replace a newer one. When that list fails at the transport, because the server refuses it over HTTP, as it does once an OAuth grant is revoked, or cannot be reached at all, the server is left as a failed connect leaves it: its tools are no longer offered, a call to one fails because the server is not connected, and Reconnect reports it disconnected. Choosing Reconnect again connects it from the start, which starts OAuth for a server whose OAuth grant was revoked. A list the server answers with a JSON-RPC error, or one that times out, keeps the connection and the tools listed before, and Reconnect answers with the error.

- 3d6a9d3: Run MCP action calls through one internal execution step for scope, approval, the action itself, and embed-ticket redaction. Direct MCP tool results are unchanged.
- 7028ea5: The local Design bridge's preview auth shim no longer rewrites a missing `src`/`href` into `/null?previewToken=…`, so appending an image or script that has no source yet stops logging a 404 in live previews.
- 4bed5e7: `provider-api-docs` now follows redirects (301, 302, 303, 307, 308) when it fetches a public documentation page, up to 5 hops, instead of failing with the redirect status. Each hop's `Location` must be an http(s) URL that passes the same private-address check as the first URL before it is fetched, and docs fetches still send no credentials. A redirect loop, more than 5 hops, a redirect without a `Location`, or a blocked hop fails with a `provider_docs_redirect_*` error code that names the reason. The result's `request.finalUrl` reports where the content came from, and links in the extracted content resolve against it. Credentialed `provider-api-request` calls still never follow redirects.

  Provider responses without a `Content-Length` header now stop reading at the byte cap, so a large or endless body can no longer force an unbounded allocation or hold the request open. Such a response reports `sizeIsLowerBound: true`, and its truncation messages say "at least" that many bytes. Docs redirect hops are not read at all.

- 41f86eb: Keep stale run projections and late execution receipts behind every active execution fence.
- d0e3828: Keep trusted first-session reads visible while the scoped cache binds, then clear them on sign-out.
- ebf0bdf: Factory feedback guidance preserves Slack reactions, uses the connected Slack integration, and avoids routine post-merge reporter follow-ups.
- 461d53c: `provider-api-request` now treats a listed set of read-only POST endpoints as reads: GA4 Data API reports, Search Console search analytics and URL inspection, BigQuery query dry runs, HubSpot CRM search and batch reads, Gong call and stats reads, Notion search and queries, PostHog queries, Jira search, Prometheus queries, Google Calendar free/busy, and Google Sheets data-filter reads. A failed report or search no longer stops the run with `write_tool_outcome_unknown`, so the agent can correct its arguments and try again. Any other POST is still a write.
- 41f86eb: Defer queued run interruption until the current model or tool work reaches a safe boundary.
- 0cfbd4d: Include the MIT license text in the published package.
- ed34578: Open clicked external links from sandboxed extension frames in a separate browser tab, with the frame handshake nonce kept out of the extension URL.
- d0e3828: Accept feature flag delegations when the receiver verifies the organization scope from the signed domain claim.
- 7337569: Resolve personal scope for local ChatGPT plan access and explain the requirement in settings.
- 7664dc3: Keep text motion previews on the shared timeline when staggered units extend past the stored duration.
- 23f6f12: Stop collaborative document polling when the final subscriber leaves, and restart it if the document is mounted again during the connection reuse window.
- e19fce1: Better Auth's framework migrations now belong to a store recorded in `_an_store_migrations`, so the release step runs a single migration runner. The signing-key expiry migration runs at most once per database; existing databases import their Better Auth history instead of re-running it.
- dd55f83: The org, context-xray, observational-memory and automation trigger-event migrations now belong to framework stores recorded in `_an_store_migrations`. Existing databases import their history instead of re-running it; hosted apps that do not migrate at release keep their previous bookkeeping for these lists.
- deb1f92: Local development, tests and self-hosted servers now record framework store migrations in the `_an_store_migrations` ledger, so each migration runs once per database instead of on every process start. Hosted requests still never write the ledger.
- 429e5fe: Twelve framework migration lists that ran only in the release step (tool approvals, OAuth tokens, chat-thread schema, observability, agent runs, harness sessions, usage alerts, remote devices, identity SSO, workspace connections, automation runs and scheduler health) now belong to the stores that own their tables and are recorded in `_an_store_migrations`. Existing databases import the history those lists already recorded, so nothing re-runs.
- bf54dc3: Fresh databases now install the framework schema from a generated snapshot in one transaction instead of replaying every migration since the first release. A fresh release drops from about 2,500 SQL statements to about 680, and a first `pnpm dev` boot gets the same snapshot. Existing databases keep upgrading step by step.

  Databases that already ran the audit log's baseline migration now also get the MCP client and approval columns (`reported_client_name`, `reported_client_version`, `oauth_client_id`, `approval`) through a new audit migration, instead of only fresh databases.

- 7664dc3: Make React text playback honor Text Motion v2 animation direction, unit order, overlap timing, and whitespace settings.
- 0f1c4b0: Add Sigma OAuth connections for user-scoped Analytics access.
- d0e3828: Serialize organization domain assignments, distinguish missing from ambiguous matches, and refuse unresolved signed domain claims. Keep transient domain lookup failures on the retryable identity-verification path.
- 7028ea5: A chat thread that its first run has not saved yet now reads as a typed `{ absent: true }` state for clients that send the `x-agent-native-thread-absence: typed` header, so a new chat's first snapshot and title saves no longer log 404s before creating the thread.
- 69b873f: Keep attachment submissions available without Web Crypto and reject leased run writes that lack an execution fence.
- 41e43db: Use the plain web search label in onboarding setup.
- 55c4d37: Preserve app-prefixed embedded HTML pages and PCK renderer payloads in Netlify workspace static routing and function exclusions while keeping the app root HTML shell under server routing.
- Updated dependencies [41f86eb]
- Updated dependencies
- Updated dependencies [0cfbd4d]
- Updated dependencies [69b873f]
  - @agent-native/agentkit@0.210.0
  - @agent-native/recap-cli@0.5.75

## 0.209.2

### Patch Changes

- f99e655: Add the recorder: every app keeps a short, redacted, in-memory record of its recent actions, `application_state` writes, route changes, errors, and error toasts, and can turn it into a report. Import `recorder` and `configureRecorder` from `@agent-native/core/client/recorder` to add events, watch values, send reports to a destination, or turn it off. Apps with browser Sentry get the recent events as breadcrumbs and a `recorder.json` attachment on each error.
- 579d66c: Starter apps (chat and the default scaffold) now apply their own `server/plugins/db.ts` migrations in `migrate:production` through the new `runAppReleaseMigrations()`. A release-owned deploy skips that plugin at boot, so before this the app's tables were never created in production. Projects with a Drizzle config keep applying their tables with `db:migrate`.
- d2587cf: Send a `useActionQuery` query's first fetch as its own request, and batch only its refetches of data already in the cache, so a fresh page load no longer waits behind unrelated reads queued on one serverless database connection. Queries whose UI waits for a fresh read can pass `batchRefetches: false`. GETs made through `callAction`, including custom `useQuery` functions built on it, are no longer batched.
- 29928da: Stop live transcription with an incomplete reason after repeated network errors.
- 61089ee: Add server-only configuration for Clips hosted recording storage and its trial limits.
- ce4eca0: Reject model-default requests when organization scope cannot be resolved.
- ce4eca0: Harden local ChatGPT plan access and require approval before deleting Design screens with locked layers.
- 8fbccb3: Send the Builder connect popup and its OAuth callback to the app's declared public origin (`APP_URL` and friends) when a proxy rewrites `Host` to a platform hostname such as `*.netlify.app`, so Builder Cloud-hosted apps no longer open the connect flow on their blocked Netlify URL.
- ce4eca0: Preserve queued personal integration scope across retries and run Google Docs polling as its configured owner.
- 61089ee: Include canonical user IDs when resolving legacy framework sessions.
- ce4eca0: Allow local development ChatGPT sessions through chat send readiness and preserve trusted request context in nested readiness checks.
- 69ad141: Render Tabler icons in workspace directory cards and configure the shared runtime database URL for Community deployments.
- ce4eca0: Continue foreground chat after approved actions and keep approval events scoped to the resumed run.
- 6ed8f2b: Apply job and automation edits with a compare-and-swap so a run that records its outcome while an edit is in flight keeps its state. On a conflict the edit is re-applied to the latest job file instead of overwriting it with the snapshot it read; a file that keeps changing fails loudly (`409` for automations, an error for `manage-jobs`) instead of silently reverting a completed run.
- ce4eca0: Enable ChatGPT plan chat for connected local development sessions.
- 29928da: Ignore delayed transcription events from recognizers replaced by a new session.
- Release all public npm packages with a patch version bump.
- a25c2a1: Onboarding role analytics now include the typed "Other" answer as `role_text` on `onboarding.role_selected` and `onboarding_first_run_adopted`, capped at 80 characters with emails, links, handles and phone-like numbers replaced by placeholders. `onboarding_first_run_adopted` now reports `role` as the listed category instead of the raw answer.
- 36fc751: First-run onboarding step events carry `optional`, true when the screen offers a skip, so Analytics funnels can tell a skip from drop-off. First-run extensions declare it with `optional: true`.
- ce4eca0: Require confirmed personal scope before using local ChatGPT subscription credentials.
- bc7309d: Align org-directory A2A token audiences with Dispatch's public origin.
- 9d86528: Keep no-op history entries intact, skip conflicting history steps with feedback, merge disjoint remote slide content changes, and preserve clear selection boundaries between object edits.
- f99e655: Add Report a problem to the bottom of the app sidebar, the agent panel menu, and the command menu. It previews what the recorder captured, stores the full report as a private blob only after the user confirms, and sends the agent a summary of at most 8 KB that includes the report's ref; apps without agent chat copy the summary instead. If storage fails, the dialog says the report was not attached. The new read-only `read-problem-report` action lets the agent, or an MCP client, read slices of the report by event type and time. Only the reporting user, in the same organization, can open it.
- d094432: Stop a development server connected to a remote database from making stored secrets unreadable for the deployments that share it. It now refuses to write a secret unless the secrets already stored in that scope use its preferred encryption key, and it no longer re-encrypts secrets on read. Reads also log a warning naming the secret when it cannot be decrypted, instead of silently treating it as missing.
- 4e79d4e: `callAction` and `callActionBlob` accept `uiOnly: true` for actions declared `uiOnly`, minting the browser UI capability before the request so the first call is authorized instead of being refused with 403 `ui_capability_required` and retried.
- 38a66a8: Upgrade known-outdated saved model ids (for example `claude-sonnet-5` on Anthropic or `gpt-5.6-luna` on OpenAI endpoints) to the current model on every engine, while keeping ids the provider still supports and genuinely custom ids unchanged.
- bf66cdc: Resolve retired Videos directory manifests to the current Clips production host.
- Updated dependencies
  - @agent-native/agentkit@0.209.2
  - @agent-native/recap-cli@0.5.74

## 0.209.1

### Patch Changes

- eb4cd30: Count staged-dataset payloads by UTF-8 byte size when enforcing the shared per-app quota.
- ebf1cc7: Keep the Clips feature guide current for earlier screen-time sharing.
- e90b90a: One-click Builder.io account creation now records `cta_clicked` for its `builder_connect_clicked` click, like the sign-in popup path, and tags its `builder_connect_failed` event with `connect_url_kind: "provision"`. The tracking docs now name `builder_connect_clicked`, the event that counts clicks on both paths.
- db3a30e: Add a docs guide for creating an Agent-Native app with an AI agent.
- ce01559: When a run no longer has a tool the conversation used or loaded earlier, calling it returns `Error: Tool no longer available` instead of `Unknown tool`, the run's first request names loaded tools that went away, and a call the user approved stops the run instead of handing the model a "go ahead". Action entries accept an optional `revision`; one-time approvals record it, and "Always allow" takes the revision of the approval the user clicked (`set-tool-approval-policy` accepts `approvalId`), so a changed revision asks the user again. Existing approval rows keep matching entries without a revision. The chat approval card no longer offers "Always allow" for approvals that cannot persist. `resolveAdditionalActions` also receives `threadId`, `requestedTurnId`, and `internalContinuation` for chat.
- b95626f: Point the Gong provider catalog at Gong's semantic MCP tools for account and deal questions instead of paging raw call endpoints.

  Provider requests that come back truncated now say the body is incomplete and name the recovery, and the shared corpus prompt orders provider-side search ahead of scanning records locally.

- Release all public npm packages with a patch version bump.
- 517fade: Say why a workspace app answers 503 "Workspace app access is temporarily unavailable". The 503 body now carries a `code` (and, when a Dispatch registry reply arrived, `upstreamStatus`, `audience`, and `detail`), and each cause is logged once per instance. A new `checkWorkspaceAppAccess` returns the cause; `isWorkspaceAppAccessAllowed` keeps its `true` / `false` / `"unavailable"` contract. Dispatch logs why it refused a registry token (server-side only; the 401 stays a fixed refusal), using the new `diagnoseA2ATokenFailure` from `@agent-native/core/a2a`.
- c139e35: Expire queued chat submissions when their retry window closes, and require peer support before sending deadline-bound retries.
- c139e35: Fix server expiry preservation during queued prompt recovery and localize the older-server retry message.
- 64bf791: Stop ending agent runs on `write_tool_outcome_unknown` after an action's own deterministic rejection: actions can declare `retrySafe`, an app's `{ ...entry, run }` wrapper keeps the action's execution boundary, and GET/HEAD provider requests are retry-safe. Staged datasets now evict the oldest scratch data instead of failing every `stageAs` once an app reaches its shared cap, deletes serialize with that eviction, and `stageAs` ids are derived from a hash of the app, owner, and name so owners whose emails sanitize alike no longer collide; `query-staged-dataset` reports a dataset evicted or replaced mid-read instead of an empty result. Rate-limited continuation dispatch retries with jittered backoff and `Retry-After`, a sibling-model fallback gets one attempt, and a valid `automation-no-op` is no longer vetoed by an earlier rejected one. Chat completions to GPT reasoning models send `max_completion_tokens`.
- e5a64ae: Expose a run's resolved thinking effort on its request run context and to `onEngineResolved`. `onEngineResolved` is also called before each model call, so the run context follows a rate-limit fallback to another model and the lower effort an empty-response retry steps down to; an action records the model and effort its call actually used. `runAgentLoop` reports these through `onModelSettings`. Each custom agent profile loop runs in its own copy of the run context, carrying its own model and effort and starting with no tool-search or extension reads, so an action called there records that profile's model and parallel profiles never overwrite each other or the run. Delegated A2A and `ask_app` runs keep the run context on the model and effort each call uses the same way. Export the composer's `MentionChip` so sent messages can draw mentions exactly as the composer does. `InlineMarkdown` protects spans in one pass, so a shorter span is never matched again inside a longer one's label, and a span can name the one occurrence it protects with `at`. The `@` popover can show why host mention items failed to load, with a Retry action, through `mentionItemsError` and `onRetryMentionItems`; Retry is a row above the items, so the arrow keys reach it and Enter or Tab runs it. The composer handle's `setText` and the new `initialReferences` prop take chips for ranges of the text, so a restored draft gets its chips back in place, with a space after a chip that ends it. The `@` that `insertTextAtCursor` places opens a popover that filters as you type, and picking from it keeps the space before the `@`. A chip's plain text is spaced from a word right beside it, so the text always reads each chip as its own `@name`.
- ef6a530: Expose the scoped database transaction context so app actions can promote credentials and connection metadata atomically.
- e6e1f56: Keep explicit sidebar URL intent reliable across remounts and manual closes.
- 4e49b3a: Framework stores now declare their schema with `defineStore()`. The release step applies each store's migrations once per database under a lease, records them in `_an_store_migrations`, and fails the deploy with `SchemaNotMigratedError` when the ledger does not cover the code it ships. Hosted functions of apps that migrate at release do no schema work on cold starts. Apps that do not migrate at release keep provisioning on demand and never write the ledger. `getDbExec()` now always returns the schema-guarded client.
- Updated dependencies
- Updated dependencies [c139e35]
  - @agent-native/agentkit@0.209.1
  - @agent-native/recap-cli@0.5.73

## 0.209.0

### Minor Changes

- 8961aeb: Add BigQuery to managed Google workspace OAuth connections.

### Patch Changes

- d52c0b3: Save streamed agent run events in batches, so write tools no longer wait for hundreds of single-row inserts after the model finishes.
- 9df9b9e: Keep chat prompts whose run never started out of later model history while preserving failed turns that produced a response.
- 340b878: Add `resolveAdditionalActions` to `createAgentChatPlugin` so apps can add request-scoped actions for the signed-in caller, such as tools registered while the server runs. Interactive chat receives them by default; A2A and MCP `ask_app` receive them only when listed in `additionalActionSurfaces`. Entries are bound to their caller, checked and validated on every call, cannot reuse any built-in action name, and keep the same names for a chat run, including its hosted durable background continuations. Those continuations resolve the names again, so each entry has its current definition and is checked again. The caller's MCP tools are pinned the same way, so a saved action allowlist that names an MCP tool removed mid-turn no longer fails the durable continuation; calling that tool returns an error instead.
- 1856007: Export `getBetterAuthUserIdForEmail` and `platformWaitUntil` from `@agent-native/core/server` and `readAnalyticsAnonymousId` from `@agent-native/core/tracking`, so app server routes can key their own analytics events to the same user and anonymous visitor ids that signup tracking uses, and keep post-response work alive on Netlify, where Nitro drops `event.waitUntil`.
- 980bd9f: Realtime voice sessions use reasoning effort values supported by GPT-Live.
- d31e11d: Reconcile stale assistant replies and keep pending questions in status without duplicating chat text.
- 11c3988: Extract large HTML responses before applying the context limit and save full Markdown or text instead of raw page code, with bounded search results.
- 62cc000: Add the missing `notified_at` column to share tables created before it existed
  (`tool_shares`, `data_program_shares`, and the creative-context share tables).
  Share inserts name that column, so sharing an extension, data program, or
  creative context with a user or org failed on those databases.
- Release all public npm packages with a patch version bump.
- 3be2c82: Preserve approved tool inputs across reloads, identify approval pauses with structured metadata, require exact input matches for reader-local calls, and keep pauses from triggering automatic continuation.
- 3be2c82: Replay an approved tool call when its paused result is missing from the stream.
- 3be2c82: Preserve renewed tool approval asks and reserve continuation history for the selected call.
- 6c0529a: Reuse one tokenizer for context token counts instead of rebuilding it on every call, removing seconds of delay before each agent model call on long threads.
- 3b9d3cd: When preloaded context times out or fails, the agent now searches only if the request depends on workspace knowledge instead of always searching before answering.
- 9bb5cda: Keep missing optional peers out of Node server bundles and replay the exact tool call a user approved.
- 3ab5193: Drop the caller-supplied `size` from Builder upload attachments and measure it on the server, reject invalid attachments up front with an `invalid_attachment` error, and teach the turn-into-app browser-host guide to attach Project instructions and knowledge files verbatim, so a bad or missing attachment no longer reads as a temporary Builder outage or a silent drop.
- 49ec8ae: Report verification email delivery failures instead of showing a successful signup, and limit repeated-signup verification emails to one per address every five minutes.
- 459b1eb: Allow apps to authorize connected MCP tool calls immediately before remote execution.
- Updated dependencies
  - @agent-native/agentkit@0.209.0
  - @agent-native/recap-cli@0.5.72

## 0.208.0

### Minor Changes

- 0fb4de3: Add an isolated, file-scoped Google Sheets connection for Analytics exports and localize Figma token-validation errors across settings and hydration flows.

### Patch Changes

- 789eb04: Prevent action queries and denied persisted results from crossing an initial cache binding, and release restore payloads after hydration completes. Block further writes after access denial and order deletion after any storage writes already in flight. Retain trusted first-session preloads without refetching, remove unverified preloads before exposing authenticated UI, and clear denied action results even if cache binding fails. Keep disk revocation active after binding failures, and prevent failed deletions from permitting stale restoration until deletion succeeds. Serialize sign-out clearing with storage operations, retain same-user cache bindings through session refresh, and keep known prior-scope denials from invalidating the next scope. Reset prior-scope denial UI state using fetch-start binding provenance while preserving unknown and same-scope denials. Wait for pending storage writes before enumerating obsolete scope records. Retain failed obsolete-record deletions for retry and bound cache cleanup so stalled storage cannot indefinitely hide authenticated content; timeout keeps restore and persistence disabled. Bound sign-out caller waits while retaining the underlying clear barrier, and remove prebind results before exposing fresh content when clearing stalls or fails. Route late access denials to their fetch-start cache binding so they revoke the originating scope rather than the current scope. Persist invalidation intent and a cache epoch before denial deletion or sign-out clearing, so later documents reject older records and old-tab writes; reject a timed-out clear caller without removing its durable barrier. Disable persistent caching when safety metadata is unavailable. Use a separate storage-access probe to avoid overwriting a newer invalidation epoch, and ignore revocation callbacks from older epochs. Share one binding wait budget across clear, cleanup, and restore to prevent sequential storage delays from extending the initial content gate.
- 4434457: Authorize localhost source operations with short-lived, one-use, operation-scoped capabilities.
- d7d852c: Use the durable assistant answer when a completed chat thread snapshot is stale after reload.
- 590252b: Declare `readOnlyHint`, `destructiveHint`, and `openWorldHint` on the directory catalog's app-only `create_embed_session` tool so ChatGPT plugin review no longer rejects the submission for missing tool annotations.
- 9cb95d8: The workspace switch menu closes after persistence while session and query refresh continues.
- 0fb4de3: Keep token usage from each automation retry attempt instead of overwriting earlier attempts.
- cde733c: Retry transient Builder gateway rate limits with the full bounded backoff budget before using a fallback model.
- 4434457: Add versioned Motion source editing for linked HTML entrypoints.
- Release all public npm packages with a patch version bump.
- db2f859: Add a resend verification email action to email-verification run recovery.
- 4434457: Stamp dev-rendered JSX with source provenance, add a CSP-safe React Motion Text runtime, and allow accessible slider thumb labels.
- 0fb4de3: Retry transient provider rate limits with bounded exponential backoff before showing a terminal error.
- 75e39e8: Keep Chat setup stable through transient provider-readiness refresh failures.
- 0fb4de3: Preserve existing OAuth scopes on partial connection updates and clear scopes that providers revoke on reconnect.
- 4434457: Authenticate localhost Motion source relays and verify edited modules against the selected screen's saved import graph.
- cde733c: Preserve programmatic Settings navigation targets when a route module fails to load.
- 4434457: Bound Motion source provenance checks to the remaining import-graph byte budget before parsing source files or TypeScript configs.
- afe2ee7: Preserve completed tool-call history links and keep legacy block data renderable when optional fields are absent.
- 4434457: Support composable text animation tracks and blur effects in Motion Text.
- cde733c: Return readable fallbacks for HTML-labeled plain-text and empty responses, and reject truncated bodies before processing or saving them.
- Updated dependencies [0fb4de3]
- Updated dependencies [afe2ee7]
- Updated dependencies
- Updated dependencies [0fb4de3]
  - @agent-native/agentkit@0.208.0
  - @agent-native/recap-cli@0.5.71

## 0.207.1

### Patch Changes

- a784860: Record agent_connected through first-party tracking after successful MCP and OAuth connections, with durable reconnect deduplication and user, app, and client attribution.
- 29ad75e: Expose strict-context private storage readiness for authenticated workflows.
- f1324b1: Collapse duplicate assistant snapshots when hydrating a durable completed reply.
- 1c4a192: Keep blank paragraph separators free of indentation when rendering multiline changelog entries.
- 9b463c8: Prefer a unique exact same-run assistant snapshot when projecting a durable root alongside partial segments, without collapsing separate snapshot messages.
- 5989b7f: Preserve eligible action-query results across cold cache restores and prevent denied records from returning through pending storage reads or inheriting another auth scope’s persistence permission.
- 5619bf5: Avoid rendering a durable submitted user twice when merged thread history already includes its explicitly linked AgentKit message.
- Release all public npm packages with a patch version bump.
- 77c15ee: Recover AgentKit run cursors from trusted protocol metadata, compact omitted event ranges, and retry transient first-run status failures.
- d62d56e: Prevent repeated copies of the current user message from reappearing in chat history.
- 1c4a192: Expose inline payload sanitization for application selection context publishers.
- 8c97965: Keep personal attachment ownership separate from the active organization's storage credentials.
- 77c15ee: Preserve compacted chat event cursors when restoring and appending thread history.
- Updated dependencies
- Updated dependencies [77c15ee]
  - @agent-native/agentkit@0.207.1
  - @agent-native/recap-cli@0.5.70

## 0.207.0

### Minor Changes

- e818cf9: Device-flow browser approval links use the same configured public origin and base path as MCP identity and OAuth discovery, so an internal proxy host does not leak into the URL the CLI opens.

  The MCP server settings and `/mcp/connect` page add **Add to Cursor**, **Add to VS Code**, and **Add to VS Code Insiders** install links, a VS Code guide, and a Codex guide that uses `codex mcp add` and `codex mcp login`. The app now names its own MCP server through a public `GET /mcp/connect/identity` route: production keeps the bare name (`agent-native-mail`), while beta, preview, and local deployments put the environment first (`beta-agent-native-mail`), so one client can hold both. Because no production name starts with `beta-`, `preview-`, or `local-`, beta `mail` and a production app named `mail-beta` (`agent-native-mail-beta`) never share an entry; `mcp.serverName` cannot start with those prefixes. Settings, the connect page, install links, and `npx @agent-native/core connect` all use that name instead of each deriving one from the hostname. Install links carry only the server name, transport, and MCP URL. Use `buildMcpInstallLink` from `@agent-native/core/shared/mcp-connect-content` and `useMcpConnectIdentity` from `@agent-native/core/client/mcp-connect-identity` to build them elsewhere. When both `VITE_APP_BASE_PATH` and `APP_BASE_PATH` are set, the connect page, the identity route, and the MCP OAuth metadata now resolve the base path the way the MCP server mounts it, with `VITE_APP_BASE_PATH` first, instead of advertising `APP_BASE_PATH`. `connect` and `@agent-native/skills` now escape every control character they write into Codex's `config.toml`, in server names from `--name` and in URLs and header values, so no name or value can break the file. A server name that is not a plain identifier (letters, digits, `-` and `_`, at most 64 characters) now fails the connect page and identity route with an error naming `mcp.serverName`, instead of being published into copyable `claude mcp add` and `codex mcp add` commands. The connect routes resolve that name before minting a token, so a refused name never leaves an issued token behind. A name derived from the app id or hostname is shortened and cleaned to fit instead of refused, and one that had to change ends in `__` and a 53-bit hash of the original, such as `agent-native-acme-notes__<hash>` for `@acme/notes`. No derived name used as is contains `__`, so a cleaned name never matches another app's plain derived name, and two cleaned names match only on a hash collision. A configured `mcp.serverName` is used as given, so it can still match another app's configured or derived name. An app with no `app.id`, template, or slug takes its name from the public URL that OAuth discovery advertises rather than the request's host, so one served behind a proxy under an internal hostname can get a new name; set `mcp.serverName` to keep the old one. `GET /mcp/connect/identity` stays mounted when `mcp.connect` is `false`, so Settings and share dialogs still show the server; its new `connect` field is then `false`, and they show the server URL without install links, client guides, or the connect-page link, since none of those can sign in. The identity's URLs are the public URL MCP OAuth discovery advertises (`APP_URL` or `WORKSPACE_OAUTH_ORIGIN` when set) rather than the request's `Host`, so a link installed behind a proxy signs in against the same resource. Listing and revoking tokens keeps working when the server name is refused. `connect` now stops with an error on an empty `--name` before it starts the browser approval.

### Patch Changes

- 204e4b3: Preserve active browser-session claims and their completion when the bridge stops or a poll attempt times out.
- 3d09f9f: Keep active request copying in the chat actions menu with visible feedback, and route subjective UX proposals to human review.
- a06e1cb: Add an optional `sitemapGroup` to `buildAgentWebStaticFiles` and `createAgentWebVitePlugin` that splits `sitemap.xml` into a sitemap index with one root-level `sitemap-{group}.xml` per group, and teach `agent-native audit-agent-web` to follow a sitemap index to its first child sitemap.
- eb2ca66: Recover interrupted scheduled automations from their worker heartbeat on scheduler ticks, resume unfinished steps in the same durable turn, and preserve journal-confirmed side effects in failure messages.

  Bind recovery to an app-scoped firing history, stop dispatch after scheduler lease loss, retain recovery until history writes are durable, and fail closed on corrupt run journals.

  Preserve interrupted firings during temporary identity lookup failures, settle permanent identity rejection with confirmed delivery evidence, and retain manual-run scheduling and pause policy during recovery.

  Keep interrupted firings retryable when the scheduler loses its lease during setup, and release any unstarted successor before retrying the same turn.

  Synchronize packaged Factory feedback guidance with its canonical skill.

  Atomically link and claim automation workers after saving their original instructions, settle lease loss before a firing starts, recover manual firings without schedules, and report uncertain response delivery without resending it.

  Clear an earlier scheduler firing's recovery identity when admitting an event or webhook run, so its history cannot settle the new firing.

  Commit new firing history and its running marker together, honor live queued dispatch claims during setup and settlement, and restrict legacy scheduler recovery to scheduled trigger markers.

  Keep newly admitted firings retryable after pre-start lease loss and reconcile terminal history independently of worker retention, preserving its recorded delivery evidence.

  Report post-commit notification and history-retention failures without aborting an already committed firing admission.

  Recover from an absent or mismatched firing-history reference as an explicit error without replaying work or modifying unrelated history; retain scheduled backoff and manual-run policy.
  Preserve completed no-op outcomes when reconciling recovery alongside the shared automation outcome runner, and keep its clock context in the saved request.

  Retain unfinished firing history during pruning and recover journal-confirmed no-op results when terminal history persistence was interrupted.

  Apply shared work-confirmation rules during recovery, settle missing worker evidence without replaying it, preserve unfinished scheduled firing references across trigger dispatch, and stop disabled scheduled firings while retaining intentional manual recovery and delivery evidence.

  Settle permanently unreadable journals with an unknown-delivery error while retrying database failures, preserve firing identity fences when timestamps are absent, and honor action metadata that excludes progress-only work from success.

  Durably settle malformed no-op evidence as an explicit unknown-delivery error, restore no-op declarations from their original journal result, and prevent replayed no-op acknowledgements from counting as completed work.

  Use the resource-scoped automation history ownership helper for atomic admission and recovery, preserving personal history when execution carries an organization context.

  Settle ambiguous legacy firing markers as explicit unknown-evidence errors without choosing, finishing, or replaying either history, while retaining transient history-read failures for retry.

  Preserve original tool argument identity with a SHA-256 fingerprint before stripping inline attachment bytes, fail closed for legacy redacted inputs without that identity, and include predecessor-confirmed work when settling resumed automation outcomes.

  Associate tool receipts with their call IDs, retain ambiguous concurrent calls as unknown, and preserve every own JSON key in replay fingerprints.

  Reject journal fingerprints that contradict their original arguments and require receipt arguments to agree with the matching call after byte stripping.

  Snapshot fresh tool arguments before queued journal writes, store separate original and persisted argument digests, preserve every own JSON property during byte stripping, and leave ambiguous identical invocations unknown.

  Keep start and completion journal events bound to the same pre-invocation arguments even when an action mutates its input.

  Honor explicit successful tool outcomes during replay classification without interpreting arbitrary result text as a legacy failure marker.

  Fence recovery settlement by the scheduler lease and inspected worker identity, and atomically reject successors whose firing was settled or reassigned before admission.

  Apply worker-identity fences to every runner outcome and permanent recovery rejection, and revalidate scheduler ownership immediately before projecting terminal status.

  Accept terminal history retries only when their stored outcome and delivery evidence agree, preserving canonical delivery truth when competing handlers settle the same worker.

  Keep interrupted firings retryable when recovery context, journal, delivery-evidence or worker-admission storage is temporarily unavailable, while settling permanently corrupt or missing evidence explicitly.

  Reconcile durably finished history on a later scheduler tick when projecting its final resource status fails, without reporting successful work as an execution error.

  Preserve every own JSON key in saved dispatch requests while removing inline attachment bytes, including nested request and attachment metadata.

  Keep authorization inside the action deadline and cancellation race, preventing late authorization from starting a write after the worker has stopped.

  Share terminal failure classification between live and recovered automation runs so a connection request retains its precondition status and prior confirmed delivery evidence after a crash.

- d7da131: Stop holding HTTP responses on telemetry exports: they go to the platform's background hook when it has one, and otherwise wait at most 250ms. Action change markers are still written before a write response returns, so polling clients see them.
- d7da131: Coalesce action GET calls made in the same tick into one `get-actions-batch` request, so a page's queries share a round trip. Each item still runs through its own route, auth, and access checks, and one failing item does not fail the others.
- dfcc0de: Keep earlier chat images available to later turns, and verify thread access before replaying a completed turn.
- 43d0aa8: Retry transient chat route verification without replacing a restored tab, and only confirm a legacy snapshot fallback after the host save succeeds. Keep the exported chat header prop optional for existing consumers.
- d407242: Make earlier uploaded images available to later chat turns from authorized thread history.
- 5debd13: Preserve workspace app mount paths when app IDs differ from URL paths.
- 2e167cf: Propagate onboarding completion lookup failures so clients can retry status reads instead of treating them as incomplete.
- 58e7808: Surface browser-session polling, completion, serialization, and cleanup failures, including timed-out claims; preserve HTTP status for malformed error responses and keep active session identities stable with cleanup ordered across restarts.
- 6f1fa56: Allow workspace config to provide hosted URL overrides for built-in agents.
- 58e7808: Preserve AgentKit approval and input pauses when the underlying chat turn is terminal.
- a9c8414: Show sign-in recovery for invalid or expired verification email links, preserving safe return paths and existing sessions.
- 08e3932: Preserve browser-session attribution from the originating request across durable agent runs.
- 19cd58b: Fix chat turns that died or looked broken for recoverable reasons. A turn that yields to a connection request is recorded as awaiting input instead of a truncated run (no synthetic auto-continue, no chained successor), and automations record the yield as a typed connection_required failure and pause. Stale connection cards retire with their run, and a chat that does not own a pending connection resume no longer shows a stuck "Connection failed" banner. A failed peer-app call shows the app name once with a short reason and keeps its participant after the run finishes. Peer-app failures carry typed codes so the caller stops retrying an unfixable peer, and a peer that needs a connection returns a do-not-retry result. An org A2A secret equal to the deploy secret is refused, and the resulting identity demotion is logged.
- d7da131: Mark an action write response with `X-Agent-Native-Change-Marker: failed` when its durable change marker did not persist, keeping the response a success, and refresh action queries on the client when that header arrives.
- aa34418: Never persist inline image or file bytes in chat storage: thread snapshots, queued messages, run events and dispatch payloads keep a durable URL or an explicit omitted marker instead of `data:` URLs. Chat now reports typed, localized upload and attachment errors (including a "Retry without attachment" action for provider-rejected files), replays earlier attachments and the original ask in long threads, keeps a provider ownership check from failing on one unreachable provider, marks interrupted tool results as unknown-outcome errors, and no longer records experiment assignments when a model was chosen explicitly.
- 7f11f95: Rebase the Builder Code starter onto the Chat template's new local-development Get started page, keeping the starter's own output unchanged, and update the Getting Started guide to land there.

  Use self-hosted deployment LLM provider keys as app-wide fallbacks across organizations, including with remote databases, and explain the behavior in Getting Started.

- a2e4a26: Add an optional `assertSharingChange` hook to shareable resource registrations so an app can refuse a visibility change or share grant before it is persisted.
- a5dfaee: Re-run the `assertSharingChange` hook after a share grant or visibility change is written, and undo that write if the hook refuses, so a context item that commits mid-change cannot leave a shared clip behind.
- 644ec0a: Preserve a committed mutation's audit outcome and owner when completing its response fails, while retaining the typed response error for the caller.
- 0c33f1c: Return complete query payloads in MCP text so long collection descriptions and saved views cannot hide database rows from text-only clients.
- 00b9885: Use a fixed recovery path variant and keep caller-controlled values out of the SSR cache key.
- 4132473: Allow action mutations to pass request headers independently of their payload.
  Permit the Content recovery telemetry header through existing action, embed, generated-worker and global auth-guard CORS preflights.
- c9ad0b8: A chat started on a create route keeps its new-thread state after the route adopts the thread id on submit. Previously the chat fell into a restore-loading state until the thread list loaded, which hid the thinking indicator.
- 5debd13: Only project a workspace mount as current when its manifest identity matches the configured app.
- 44ba265: Add workspace connection support for querying dbt Semantic Layer metrics.
- ad92b85: Skip generated Playwright artifacts during migration diagnostics and tolerate files or nested directories that disappear during a scan.

  Respect the disabled API surface for organization queries and mutations in embedded editor shells.

- 692e50f: Require admin access when a directory widget reads resource share principals.
- d8404f1: Fix ChatGPT directory widgets (Slides, Design, Content) showing "Embedded app session expired" with a Retry button that never recovers after the chat is reloaded or the widget is opened after its short-lived start ticket lapsed. The widget shell ignored the server's expiry notice in directory mode, so it never asked the start tool for a new session. It now renews from the saved widget source ticket, and a start URL the server has already refused is no longer relaunched when the host re-syncs.
- dce2ac0: Fix ChatGPT directory widgets (Slides, Design, Content) opening with "The original widget session ticket is unavailable." for connections authorized before OAuth tokens carried a grant time. Those tokens now use their signed issue time as the widget session anchor, a failed write grant degrades to a read-only session instead of dropping the ticket, and a result returned without a widget session ticket is logged.
- 3a1fc0f: Return a directory tool result without a widget session ticket, instead of failing after the action already ran, when no widget scope fits the size limits.
- 13d37c7: Keep detached agent-run database writes within the request pool lifetime and exclude the current prompt from history after assistant messages.
- ccddd3a: Preserve image attachments and user-selected output dimensions throughout agent chat and Design generation.
- fbba54f: Preserve uploaded images in conversation history and scope Cloudflare database pools to each request.
- 9bb40f0: Add the `agent_native.http.server.handoff.duration` OpenTelemetry histogram. It measures each request until the response hook hands the response back to the runtime, so time a finished response spends waiting (such as an inline telemetry flush) shows up as the gap from `http.server.request.duration`.
- b3653e1: Stop emitting per-request `http.response` product events. Request timing now goes to an OpenTelemetry `http.server` span, and cold or slow requests write an `agent-native.slow_request` log line. `AGENT_NATIVE_HTTP_TELEMETRY_SAMPLE_RATE` is removed.
- ece64fa: Add brand logos for Google BigQuery, Google Analytics, Google Sheets, Google Cloud, Mixpanel, Prometheus, and X to the shared integration logo table, so `mcpIntegrationLogo` resolves them by id. The X logo inverts on dark backgrounds like the other monochrome logos.
- 8e1d625: Emit server-side lifecycle events when an LLM credential or default model changes, without including credential or endpoint values.
- 1284000: Preserve authenticated MCP users when delegating to the same app's durable agent tasks, without re-authenticating them as organization-only A2A callers.
- 1615011: Keep dev-only PGlite migration adapters out of hosted server bundles.
- Release all public npm packages with a patch version bump.
- 19092a7: Beta apps that do not declare `app.id` now name their MCP server after the app, such as `beta-agent-native-content`, instead of all sharing `beta-agent-native-beta`. Deployed functions run without `npm_package_name`, so the name comes from the hostname, and the leading `beta.` of a `beta.<app>.agent-native.com` host named the lane rather than the app. The connect page's app name changes the same way.
- 9f18cc9: Add per-eval action allowlists, load production TypeScript adapters in the CLI, and distinguish failed runs from missing usage.
- 7294eed: Return typed permission errors for organization membership and admin assertions so admin-only actions, including set-app-member-roles and explain-access, return clear 401/403 responses and audited refusals are recorded as denied.

  Preserve organization-admin membership lookup failures as internal faults rather than misclassifying them as permission denials.

- 529881a: `useOrg()` reports `isLoading` while the cached action restore holds its query, so an app no longer reads the unloaded org as "no org" and sends an open deck back to the deck list.
- 7a5b2be: Build workspace apps in parallel during `agent-native deploy`, three at a time by default. Large workspaces were running into provider build time limits because every app built one after another. Set `AGENT_NATIVE_DEPLOY_CONCURRENCY` to change the limit.
- d7da131: Revisits paint the last known action results instead of a skeleton. Action query results are persisted per signed-in user and org in IndexedDB, restored before any action request is issued, then refetched in the background. Entries are dropped on sign-out, session end and org switch, after an hour, when a refetch returns 403 or 404, or when the cache schema version changes. Mutations are never persisted. Set `persistInBrowser: false` on an action definition to keep its reads out of the browser cache.
- 8e165e4: `pnpm db:migrate` in the Builder Code starter now runs `agent-native db-migrate`,
  which reads `drizzle.config.ts` and applies migrations through the running local
  dev server when the database is PGlite instead of opening the data directory from a second process and
  corrupting it. `createDrizzleConfig` also refuses `drizzle-kit migrate`, `push`,
  `studio`, and `pull` against a PGlite directory held by a live dev server.
- d44b119: `sendToAgentChat({ submit: false, context })` can name its prefill chip with the new `contextLabel` option; without it the chip uses the generic app-context label. A prefill the composer cannot hold alongside its current context is refused with a `context-too-large` result before the draft changes. A replacement prefill is no longer removed by the cleanup of an earlier send that was still in flight.
- 5debd13: Resolve workspace app mount paths from explicit metadata, require an explicit root mount, and preserve the server router basename when legacy metadata is missing.
- cdc66e3: Expose lightweight sidebar helpers and controlled assistant popovers so public pages can defer the assistant runtime until requested.
- 0d9c1c4: Start session replay from server-injected Analytics configuration, route custom tracking endpoints to the configured collector, and preserve replay context and route provenance on pageviews while replay starts.
- cbca71a: Bound eval input-file reads and reject missing or oversized reviewed prompts before loading them.
- 58e7808: Abort browser-session polling requests when the bridge stops.
- 7f11f95: Prevent anonymous public agent runs from consuming deployment-wide LLM provider keys.
- 58e7808: Skip generated React Router types when scanning project imports.
- 44ba265: Require an explicit reviewed prompt when promoting production traces and reject oversized or placeholder text instead of truncating it.

  Preserve ordinary numeric values in reviewed prompts and expected text.

- c9ad0b8: Opening an agent chat thread no longer reads its full message history for the access check that runs when the thread opens and on each run poll. Access checks now read only the thread's sharing row, so opening a long thread transfers far less data from the database.
- 41700be: Expose server-confirmed chat persistence, report snapshot save results, and allow canceled persistence requests so the UI can retry failed saves safely. The legacy `persistThreadSnapshot()` method rejects on unexpected transport failure and resolves for expected cancellation or queue deferral without confirming that the snapshot was saved. Use `persistThreadSnapshotWithResult()` when callers need the save outcome.
- fbba54f: Keep Cloudflare database pools scoped across Worker lifecycle events and shared schema initialization.
- fbba54f: Keep request-scoped database pools alive across Worker request and scheduled-work lifetimes, and restore distinct prior-chat images once within the shared request budget.
- 4ff59ad: Resume recovered background chat turns with durable tool results and explicit unknown-outcome context instead of replaying the original request from scratch.

  Block repeated calls to a write tool after an uncertain live outcome, refresh verification reads, and preserve definite pre-execution refusals at their own action boundary.

  Persist the tool-start marker before invoking writes. Classify handler failures as unknown outcomes regardless of error type; schema and authorization failures before handler entry remain definite refusals.

  Reject unpersisted start markers and track custom-agent writes in the parent turn's durable recovery ledger.

  Wait for the run row before persisting tool events and keep delegated call ids compatible with provider history replay.

  Serialize required start markers with stale-run status updates, and expose fallback successors only after the old run is reaped.

- 079f025: Skill pages carried over from an interrupted run are reused only when they still match the current skill, and are skipped when the page is already in the model's history.
- 2f9ec18: Skill pages the agent read earlier in a conversation stay available on later turns, so large skills are no longer re-read with docs-search on every turn after their tool results fall out of replayed history.
- c2ea6bf: Enable Rolldown lazy barrel loading in app builds, so named imports from barrel packages like `@tabler/icons-react` no longer make the bundler parse every module they re-export. Opt out with `build.rolldownOptions.experimental.lazyBarrel: false`.
- 24740f4: Keep public Design links from receiving unrestricted localhost preview credentials.
- d7da131: Start a hinted visitor's action reads while the session still resolves, and refresh only the action queries a write or sync event can affect. `useActionQuery` takes `resources` and `useActionMutation` takes `resources`, so a query tagged for a resource refetches only when a change to that resource lands, and a sync event naming its `resourceType` narrows the same way. Queries and writes without resources keep the broad refresh.
- 5f05a4e: Allow action queries to partition their local cache by viewer context.
- d7da131: Create indexes for the sharing access filters (lower(owner_email) and share principals) in the release migration, so list and access checks on owned tables stop scanning every share row.
- 3451273: The sign-in page now records first and last touch with Core's shared capture instead of its own older copy. Visitors who land on a sign-in page keep the marketing site's forwarded referrer and landing page, ad click ids, and last touch, and a later tagged visit replaces an untagged first one. `captureAttribution()` takes a `landingPath` option for pages that stand in front of the path the visitor asked for.
- 4135e74: Log slow agent chat setup and status lookups with per-step timings, including the AI setup gate, so the cause of send latency can be read from logs.
- 44ba265: Require explicit production context for agent eval runs, preserve token usage in reports, fail closed on timeout, resolve TypeScript eval adapters from the consuming app, and support workspace-scoped Sigma client-credentials requests.
- bc9e159: Require reviewed prompt text when promoting trace evals and accept reviewed input files.
- b4e78ea: Release the first-run startup gate sooner when its eligibility request stalls.
- 7f11f95: Allow self-hosted apps to opt in to deployment LLM provider keys as shared fallbacks when no scoped key is saved.
- 2e74b7b: `create-resource-suggestion` accepts `supersedes`: IDs of the caller's own earlier suggestions on the same resource. Pending ones become `superseded` in the same transaction as the new suggestion, with a recorded decision that points to the replacement. Suggestions that are already decided stay as they are.
- 9bb40f0: Stop holding serverless responses on the OpenTelemetry flush when the platform provides `waitUntil`. The response hook now hands the OTel export (including the spans mirrored from tracking events) to `waitUntil`, read from the request or from Netlify's request context, so a slow OTLP collector no longer adds up to 2 seconds to each response. Runtimes without `waitUntil` still wait for the export inline. A failed or timed-out flush also writes one `agent-native.telemetry_flush_failed` line to the function log per signal and error type, because the `agent_native.telemetry.flush_failures` counter cannot reach a collector that keeps timing out.
- f8930b5: Keep staged app context scoped to its chat thread. Persist it before saving a
  prefilled draft.
- 9bb40f0: Export metrics at most once every 10 seconds per process on serverless instead of after every response. Each metric export re-sends every series the process holds, so per-response exports made OTLP upload volume grow with request rate. Skipped points ride the next export; spans still flush after every response.
- 3daa76a: Score production evals after degraded prefetch when the agent loop completed successfully.
- fbba54f: Resolve the request-owned database pool when Better Auth scopes pooled transactions so nested database layers detect one-connection self-deadlocks consistently.
- 75a4b65: Keep runtime cursors and durable continuation context separate.
- b9179b0: Label failed tool span events in AI analytics as "Tool call failed (code)" instead of "Agent run failed (code)", matching the OpenTelemetry tool span.
- 9759752: A tool call now times out even while its app authorization lookup is still pending, so a stalled lookup no longer leaves the run waiting on a tool with no result.
- 12a8ede: Uploaded skills use stable names and unique paths. Re-uploads update their matching skill while distinct names with the same slug stay separate.
- d7da131: Reuse workspace app access reads (app row, org member row, org domain, and the dispatch registry answer) for the membership cache TTL on each instance, so a warm guarded request no longer re-reads them. Membership and workspace app changes made on the same instance take effect immediately; changes from other instances or the dispatch service take effect within 15 seconds.
- 70bf54c: Directory widget read routes now run the workspace app access check for the session-authenticated callers they resolve, as the write routes already did, so a user denied access to a workspace app can no longer read its widget-scoped data. `share-resource`, `unshare-resource`, `set-resource-visibility` and `list-resource-shares` repeat the widget grant's resource binding inside the action, and the run context carries `mcpDirectoryWidgetResourceIds` for scoped widget reads. The embed session cookie is no longer sent when the signed token exceeds the browser's 4096-byte cookie limit; the page keeps using its query or bearer token.
- d4854b8: Directory widget write grants can now carry the share actions for their own resource, with limits: a widget cannot grant the admin role, share with an organization or group, or put its own note in the share email. Every literal-bound argument of a widget write call must be supplied and equal to its ticketed value. A profile can gate a scoped read behind a write action with `widgetReadActionWriteGates`, so a read-only ticket never lists collaborators. Widget capabilities use a compact encoding (the old encoding still verifies) so a grant with the share actions fits a browser cookie.
- Updated dependencies [19cd58b]
- Updated dependencies [aa34418]
- Updated dependencies [ccddd3a]
- Updated dependencies
- Updated dependencies [ecfe037]
- Updated dependencies [41700be]
- Updated dependencies [6b63993]
  - @agent-native/agentkit@0.207.0
  - @agent-native/recap-cli@0.5.69

## 0.206.0

### Minor Changes

- e88f35c: Prevent new AI chat work from dispatching without an eligible provider, and provide a consistent Connect AI flow.

  `createProductionAgentHandler` now requires the `assertAiSetupReady` callback. Existing callers must provide a readiness assertion before upgrading; refusals can use the existing `onRunNotStarted` callback to retain the user's prompt and retry context.

  AgentKit transports must provide `assertAiSetupReady`, or clients for transports where shared Agent-Native provider setup does not apply must set `aiSetupReadiness: "not-applicable"` explicitly.

- 02fc73f: Support artifact-scoped write capabilities for editable MCP app widgets.
- 58b7507: Refresh Builder and BYOK model catalogs, including Claude Haiku 5.5, current provider IDs, and model picker options.
- f6a7c17: Allow query-token routes to bypass session auth only when their handler's credential is present, while retaining workspace-app checks for session requests.

### Patch Changes

- 4ae41fd: Correct the bundled Automations, Recurring Jobs, and Workflow Connectors docs: document webhook triggers and Run now, point to Settings › Automations, describe how condition failures are recorded, narrow what fire-test exercises, and use the n8n integration's `N8N_WEBHOOK_CREDENTIAL` key.
- 9e2d5f5: Record scheduled automation runs under the automation's stored owner and scope so personal jobs show their scheduled and manual executions together in Past runs.

  Return that same stored-owner scope to Dispatch's automation list so personal jobs with legacy execution organization metadata query their personal run history.

  Add an opt-in maintenance backfill that moves completed misfiled history, including skipped runs, to personal scope only when execution traces identify one stable job id and the matching stored owner.

- d6f1e18: Keep inline attachment bytes out of durable chat payloads, reject data URLs in queued file references, and distinguish stored references from unreadable malformed uploads.
- 0b1175a: Attach browser session context to Builder lifecycle tracking.
- e6a3764: Serve the Builder Code starter's home page again. Since the Nitro update, the `[...page]` catch-all no longer matches `/`, so the starter's root returned "Cannot find any route matching [GET] /".
- 72e4ca7: Remove retired Design workflow guidance from generated templates.
- 80e66f8: Persist a sanitized first-prompt title for chat threads without replacing an existing title, hide prompt context from extracted previews, match context tags by exact name, and remove unused browser-installer dependencies from serverless functions.
- 599ea41: Connect tokens work again in an organization whose A2A secret matches the deployment's `A2A_SECRET`. Tokens from the `/mcp/connect` terminal flow and from "Generate a static token" lost their subject there and got a bare 401 at `/mcp` and the action routes, while OAuth connectors kept working. Connect now always mints an MCP OAuth access token, bound to the audience `verifyAuth` accepts, so tokens minted through a deployment alias or under a base path verify too. `verifyAuth` classifies a bearer by the credential it claims to be: every credential the app issued, including connect tokens in the earlier A2A format, is verified and admitted through one path before any cross-app A2A rule runs. Earlier-format connect tokens verify only with the deployment `A2A_SECRET`, and their stored row supplies their identity.

  A refused bearer token now says why. The 401 body carries a `reason` (`invalid`, `revoked`, `unknown-connect-token`, `identity-mismatch`, `not-member`, `email-retired`, or `service-principal-inactive`) and a message naming the reconnect URL. On `/mcp` the `WWW-Authenticate` challenge adds `error="invalid_token"` and the same `error_description`. Org service tokens now carry service identity assurance, not user assurance, and are signed with a credential version that earlier releases refuse, so a rollback cannot admit one as a person. `create-org-service-token` binds the token to the app it was called through, including from the CLI, and refuses to mint when neither the request nor `APP_URL` names the app, instead of guessing a URL the app would then refuse.

- 58b7507: Show custom-agent model choices using the active engine's supported models and label Builder fallbacks clearly.
- 0889356: Redirect the deprecated Dispatch integrations route into Settings and preserve mounted OAuth return paths.
- af6c95a: Event automations created on another server instance now start receiving events within about 5 seconds instead of up to a minute. The trigger dispatcher re-checks its cached list of event automations with a cheap fingerprint read of `jobs/` (a digest of each row's id, owner, path, write time and content hash; content is hashed in the database) at most every 5 seconds, and reads the full list only when the fingerprint changed. `hasEventAutomation` answers "no" from that fingerprint instead of a full read. Adds `resourceFingerprintAllOwners` and `resourceListAllOwnersWithFingerprint` to the resource store; each full read carries the fingerprint of exactly the rows it returned.
- 3f0fe0f: Let an app open the extension iframe's `img-src` and `media-src` to remote origins.

  The sandboxed extension iframe shipped `img-src 'self' data: blob:` and `media-src 'self' data: blob:`, so an extension could not show a product photo, avatar, or CDN asset without proxying the bytes through the app. `extensions.iframeImageSources` and `extensions.iframeMediaSources` (env `AGENT_NATIVE_EXTENSION_IFRAME_IMAGE_SOURCES` / `AGENT_NATIVE_EXTENSION_IFRAME_MEDIA_SOURCES`) now replace those two lists, comma-separated, defaulting to the previous values. Each entry is validated as a single CSP source expression, so a configured value cannot terminate the directive and append a new one. `connect-src` stays `'self'`. A remote image or media origin is an explicit egress permission: the browser requests that URL, so it can carry data out of the sandbox. API calls still go through the permission-gated host bridge.

  The configured lists reach every extension frame: the server render route, and the client-rendered `srcDoc` frames in `ExtensionViewer` and `InlineExtensionFrame`, which read them from the authenticated `/_agent-native/extensions/iframe/display-sources` endpoint. The lists are validated again wherever the policy is built, so a resolved config mutated after validation cannot inject a directive, and a client that cannot load valid lists falls back to the default policy.

- 4ccff57: Allow apps to opt into a fallback permission role for active members with no app-role assignments and an exemption for organization owners/admins. Membership checks remain required; organization permission overrides apply to assigned and fallback roles, while opted-in owners/admins bypass app-permission checks.
- b10b188: Queue an event for every matching automation even when one of their queue writes fails. A single failed enqueue used to abort the fan-out, silently dropping the event for every later automation; each match is now attempted, and the failures are surfaced once with the first failing path.
- af6c95a: Event automations no longer stop firing in a serverless instance whose startup database read timed out. The trigger dispatcher now does no database work at plugin init: it loads which events have automations when the first event is emitted, retries that load on the next event after a failure instead of treating it as "no automations", and reloads it every minute so automations created on another instance are picked up. Adds `subscribeAll` to the event bus and `hasEventAutomation` to `@agent-native/core/triggers`.
- Release all public npm packages with a patch version bump.
- 792ba44: Mask run failure messages and diagnostic details in session replays, preserving the default privacy marker with app-specific text selectors.
- 8f0ffa5: Preserve browser session correlation across signup and same-origin agent chat, resolve onboarding identity before handoff, keep credential and local endpoint outcomes accurate through dismissals and pending saves, and preserve attempts across idle session rotation.
- 6e9fccf: Scope first-run onboarding event dedupe to the analytics session and allow later step views to be observed.
- d6f1e18: Hydrate readable images and documents from owned storage URLs into model requests and report attachment processing failures to the model.
  Send resized image payloads through their durable URLs so multiple references stay within the request's inline data limit.
- 51d58ed: Support pglite:memory: and pglite:/memory: as in-memory PGlite data dirs in the runtime client, matching the drizzle-kit config path.
- d6f1e18: Preserve image MIME types through shared chat attachments, report active engine configuration errors instead of treating them as missing provider credentials, validate queued image sizes before decoding, keep legacy queued messages readable, and avoid misleading storage setup guidance for generic upload failures.
- 6897c01: Preserve browser session attribution for Google OAuth signups.
- be0d784: Add opt-in, privacy-masked session replay for signup and login pages.
- 7869c35: Preserve app and template attribution when provisioning Builder accounts in one click.
- 98e7e9c: Keep agent run and tool failure messages out of server Analytics, Monitoring, and optional OpenTelemetry exports, including gateway captures and exception flood summaries. Preserve error codes, causes, exception types, HTTP statuses, and stack frames for diagnosis while retaining local owner-scoped run and trace details.
- 42658bc: Allow exact dynamic public route patterns for token-verified framework endpoints.
- 116fdc9: Allow authenticated organization service identities to read org-visible resources in their own organization.
- 74512d9: Remove server source maps from Nitro output before creating serverless function bundles.
- 113e8af: Export `hasSessionHint()` from `@agent-native/core/client/use-session`, so an app can start a read that needs a signed-in visitor alongside the session check instead of after it. It reads the same cookie, with the same rule, as the early session read.

  Also export `isSessionFromFirstRead()`, which says whether the session the tab holds answered the page load's own session read. A read started before the session was known carried the same cookies only while it holds; after a retry or an invalidation, another tab may have switched accounts, so the app should drop that read rather than show it.

- 217260d: Start a signed-in visitor's early session read from the top of `<head>`, before the page's stylesheets and module preloads, instead of from the body after them, where it waited for every stylesheet to load. `AppProviders` reports the read during the server render, so pages that skip the session check still start none.

  Toolkit now requires `@agent-native/core` 0.205.1 or later, the first release that exports `@agent-native/core/shared/ssr-session-bootstrap-slot`, which `AppProviders` imports.

- 72e4ca7: Expose recorded session-resolution failures so routes can return retryable responses instead of treating outages as anonymous access.
- f3d2b81: Recover completed chat runs when terminal replay is briefly incomplete, keep invalid gateway requests from retrying as transient errors, classify completion timeouts with a stable error code, preserve retries for no-detail transient gateway codes, continue recoverable run timeouts, and reject partial completion when a stream ends cleanly after timeout.
- fb94f8d: Export the concurrent index and in-process sweep helpers for bounded, lazy
  maintenance work.
- 6e9fccf: Improve onboarding telemetry attribution and setup completion redirects.
- de15567: Export the pinned recorder URL used by cooperative session replay iframes.
- 7e103bd: Use the HTTP access gate's application identity when explaining access, so standalone apps check permissions and resource shares without requiring a workspace app registration.
- Updated dependencies [e88f35c]
- Updated dependencies [d6f1e18]
- Updated dependencies [116fdc9]
- Updated dependencies [80e66f8]
- Updated dependencies
- Updated dependencies [d6f1e18]
- Updated dependencies [f3d2b81]
  - @agent-native/agentkit@0.206.0
  - @agent-native/recap-cli@0.5.68

## 0.205.0

### Minor Changes

- fc06d55: Export the shared credentialed A2A URL and workspace-origin helpers for secure app-to-app uploads.

### Patch Changes

- b7e32e4: Cut serverless cold-start time for action-heavy apps: `defineAction` no longer converts an action's full schema to JSON Schema when a compact `agentInputSchema` is set, since only the compact one is ever advertised (Plan's cold import drops from about 2.3s to 0.8s in a local CI-shaped build).
- e7416e0: Fence Agent Teams retries to their current queue attempt, persist each attempt's transcript separately, keep continuation and completion effects recoverable, and distinguish unreadable agent discovery from missing peers.
- 4f42efa: Stop a chat run's event pump from re-arming itself forever once the AgentKit adapter is disposed. The pump restarted whenever its loop ended without a terminal event, so a run the adapter no longer tracked spun the event loop at full CPU.
- b7e32e4: A chat that still shows a run as running after the server stopped tracking it now reloads the thread and refreshes the app's data, instead of waiting for the user to retry; a status check that cannot reach the server shows its own notice rather than "running" or "done". Threads created without a request org adopt their run's org so Human Review can open them, and a one-time migration backfills existing ones. A classifier that cannot run now emits `$ai_sentiment_failed` with a coarse reason, a failed trace write is counted and logged once per run, a thumbs-down for a run with no persisted trace is saved instead of answering 404, and the thumbs-down popover gains reason chips and Copy details. A run that ends `connection_required` now leaves a note for the thread's next run (named providers, who can connect them) so the agent stops retrying the same unconnected provider, and the card says who can grant it. Pre-model reference retrieval and the per-turn screen, URL and selection blocks report a typed status (`ok`, `empty`, `timed_out`, `failed`) and add a one-line context note only when degraded; traces record the context statuses and the requested reasoning effort. Tool search ranks an exact tool-name query first.
- ab41d2b: Record actions called by outside agents over MCP, WebMCP, or A2A as the agent acting for the user, not as the user. Rows recorded before this change read the same way, and the Settings audit log names the protocol ("Agent via MCP").
- afc1fed: Preserve browser analytics sessions on successful signup events.
- a881977: Treat missing uploaded objects as successfully deleted.
- cbc151c: Offer DeepSeek V4.1 Flash and Z-AI GLM 5.3 Flash through Builder.
- de66ff4: Make Clips object storage optional during onboarding, keep local recordings previewable and downloadable, and clarify Builder account setup with a retry action when connection status cannot be read.
- d9ab440: Bundle a `builder-code-starter` scaffold template as a layer over the Chat template: `agent-native template materialize --template builder-code-starter` copies Chat, removes the Chat shell, applies the starter's unified-diff patches to the Chat files it changes, adds its own files, and merges its Drizzle scripts and dependencies into Chat's `package.json`. A bundled template opts into layering with a `template-layer.json` naming its base; a patch that no longer applies fails the materialize instead of dropping the change. `skills update scaffold` assembles the starter's patched skills the same way for apps marked `scaffold.template: "builder-code-starter"`.
- 1341328: Preserve optional action parameters across OpenAI-compatible providers by explicitly disabling strict function-tool schemas, including a transport adapter for OpenRouter's SDK.
- fc06d55: Keep user-bound A2A tokens scoped to a verified organization without sending the organization-domain claim that can downgrade them to an organization principal when secrets collide.
- e16da0c: Sync the packaged Chat action guidance with the workspace skill.
- 947f911: Keep agent chat on a turn the server recovers after a crash: an open chat follows the successor run live, a reload no longer shows the interrupted attempt as a failed run above the answer, and a failed run's card stays in its own turn instead of moving below newer replies.
- b7e32e4: Stop showing a finished chat reply twice when its run called a tool that returns a structured result.
- e453592: Forward the engine selected for each chat turn to the agent request.
- fc06d55: Allow A2A callers to require user identity tokens without organization-principal fallbacks.
- b49b511: A collaborator's resource event that names its sending tab (for example Slides deck saves and deletions) now wakes the shared polling transport when no event stream is connected, so an open deck learns it was deleted within seconds instead of at the 1-5 minute idle cadence. A tab's own saves and unnamed server events still do not boost polling.
- ae5aed6: A directory MCP App widget now fills a Codex or ChatGPT side pane that sizes its frame only from the height the widget reports: the shell reports the tallest height the viewer's screen can show instead of the app's content height, tells the nested app the frame has a fixed height so it lifts its inline-card clamp, and asks a host that offers fullscreen for it once on the first click into the app.
- 79892cb: Omit unavailable runtime turn IDs from AgentKit observability metadata so run events remain valid JSON.
- b119a3d: Rebuild request URLs with the validated forwarded origin behind trusted proxies.
- 6f32f61: Give scheduled and event automation runs the same current date and time context as chat, using the automation's timezone.
- b119a3d: Upgrade Nitro and H3 to include the srvx Node adapter body-state fixes.
- 1b1d976: Distinguish confirmed automation work, explicitly declared no-op skips, and undelivered failures in run history and automation status. Preserve failure causes and recovery codes without pausing legitimate no-op runs.
- 8ab4068: Record a bounded `http.route` on every `http.server.request.duration` point and `http.server` span: framework endpoints get their route template (`/_agent-native/auth/session`, `/_agent-native/agent-chat/runs/:runId/events`), app file routes their Nitro template, and everything else a fixed bucket (`/_agent-native/*`, `/api/*`, `static`, `page`, `other`), so 4xx traffic can be attributed to an endpoint without recording raw paths.
- Release all public npm packages with a patch version bump.
- 76d00e9: Fix MCP tool results for GET actions that declare `readOnly: false`: the ChatGPT directory profile no longer collapses a read like Slides `get-deck` into "<title> is ready.", so the model receives the slides, not just the deck title.
- 5c5e00e: Close worker-owned database clients during dev server shutdown so `.env` restarts can reopen PGlite safely.
- 0733f04: Stop a poll that hit the row limit from waiting on an unrelated access check.
- ae5aed6: Read-only directory widgets can invoke only WebMCP tools allowed by their capability, even when a session is also authenticated.
- e453592: Require user approval before writing organization-wide learnings, including in
  existing workspaces.
- 99e3425: Sync the chat template's action-field reference with the shared workspace skill.
- 4bccb4c: Browser telemetry URL scrubbing now redacts the signed `agent_access` query token, so opening an agent-access link in a tracked app no longer copies its bearer into pageview, referrer, error-report or session-replay URLs.
- 5c5e00e: Preserve explicit dev server shutdown while Vite is creating a replacement server.
- ae5aed6: Keep MCP App resources out of directory catalogs without an explicit widget target.
- 37ae12f: Preserve locally issued connect-token identity when the deployment and organization A2A secrets match, while retaining the stored-token ownership and revocation checks.
- 8418b84: Run the once-a-minute scheduled sweep on Vercel and Cloudflare Workers. Vercel builds now add a cron job that calls the sweep with `CRON_SECRET`, and Cloudflare builds add a Cron Trigger whose `scheduled` handler calls it with a token signed by `A2A_SECRET`, so scheduled automations, queued event automations, and stale-run cleanup no longer stop on those hosts. Vercel Hobby rejects a deployment whose cron runs more than once a day, so Hobby projects must set `AGENT_NATIVE_VERCEL_CRON_SCHEDULE` to a daily expression such as `0 9 * * *` before deploying this version. Both schedulers request the public sweep path, so a custom `runtime.frameworkRoutePrefix` or app base path is honored. A workspace Vercel deploy takes each app's cron from that app's own build, so every app in the workspace must build with this version of `@agent-native/core`; the deploy fails and names any app whose build scheduled no sweep. The Automations page now names a missing trigger secret and no longer claims event automations still run on a host without a scheduler or in a build with recurring jobs turned off.

  On a cold Cloudflare Worker, framework routes no longer return 404 or wait out the readiness timeout: the request telemetry hook no longer throws where `AsyncLocalStorage.enterWith()` is unavailable, and pending plugin initialization is passed to `waitUntil` so it can continue after the response is sent.

- cc79bd1: The inferred-sentiment classifier now defaults to `gpt-6-luna`, a model the Builder gateway lists (the retired `gpt-5-6-luna` made every hosted classification fail as `engine_unavailable`), and an engine that does not list the configured model now reports the distinct `$ai_sentiment_failed` reason `model_unsupported`.
- dfc1d2c: Upload Sentry source maps for the Nitro server bundle so server errors resolve to original source.
- e453592: Require approval for shared memory changes and retain prompt-derived chat titles when generation fails.
- 9e00e7b: Document the Slides context-menu adapter exception.
- 4f42efa: Fix live-stream collaboration updates that arrived 15-55 seconds late. The `/_agent-native/events` stream dropped a collaborator's first event for a resource whenever that user's cached access had expired (every 30 seconds), leaving recovery to a much later poll. The stream now waits for the running access check and keeps events in order behind it, and closes the stream so the client re-polls if the check outlasts 10 seconds.
- ae5aed6: Preserve existing MCP App container dimensions when hosts send partial size updates.
- b7e32e4: Keep mixed-organization thread history out of org-scoped review and keep peer-supplied connection text out of agent instructions.
- 004f2a9: Continuing a stopped agent run no longer repeats the steps it already finished. A run the server ends after its worker died now saves its finished tool calls to the thread, a new message after an unfinished turn tells the agent what that turn already did, and the run failure card offers Continue, which resumes the stopped run's own turn so a finished send or charge is not run again. AgentKit transports can implement the new optional `continueRun`.
- 8318b23: Polish the MCP connection page accordion separators, chevrons, and spacing.
- 5c5e00e: Prevent PGlite database locks from getting stuck during development server restarts.
- ae5aed6: An MCP App widget document now stays a widget for its whole life: `isMcpAppWidgetEmbed()` keeps its first positive answer and marks `<html data-agent-native-mcp-widget>`, `useIsMcpAppWidgetEmbed()` subscribes to that change, a directory widget capability token identifies a widget without the chat-bridge query flag, and `/_agent-native/embed/start` always adds the flag for directory widget tickets. `AppProviders` emits a first-paint script that sets the marker before the server-rendered skeleton paints, and `AppShellSkeleton` renders blank in a widget so the app's own sidebar never flashes.
- ae5aed6: MCP App widgets now fill a host-owned side panel or fullscreen frame instead of stopping at the inline card height, apps can detect a widget embed with `isMcpAppWidgetEmbed()` / `useIsMcpAppWidgetEmbed()` to drop their own navigation chrome, directory MCP servers attach the widget only to tools listed in `widgetTargets` so read tools no longer open a pane on every call, and a read-only directory widget session (`isMcpDirectoryWidgetReadOnlyEmbed()`) answers application-state requests the server would refuse with the same 401 locally, so callers behave as before without the failed request.
- Updated dependencies [b7e32e4]
- Updated dependencies [e7416e0]
- Updated dependencies
- Updated dependencies [5c5e00e]
- Updated dependencies [004f2a9]
  - @agent-native/agentkit@0.205.0
  - @agent-native/recap-cli@0.5.67

## 0.204.0

### Minor Changes

- b4285f5: Add `export-audit-ocsf` so org owners and admins can pull the organization audit trail into a SIEM as OCSF 1.9.0 API Activity events with overlap-aware cursor pagination. Harden service principal lifecycle and action grant enforcement, including audited refusals at MCP and A2A admission and queued-task processing.

### Patch Changes

- 4ba5ea5: Prebundle the shared chat entry in standalone AgentKit apps.
- 59a6099: Preserve AgentKit transcript turn order and reconcile durable message mirrors when event history is incomplete.
- 54f8526: Use the Dispatch app path for the default hosted workspace directory URL.
- c3feada: Allow revocable organization service tokens to have a lifetime of up to ten years and give recap-auth failures the correct recovery command.
- f823a43: A collab connection's own poll now counts another tab's resource-scoped action and Yjs events on the open resource as collaborator activity, so a viewer on a different screen of the same design or deck leaves the 1-5 minute idle cadence within one collab poll instead of waiting for the idle poll.
- 9ac3cc7: Require the Factory feedback skill to reply with each status reaction.
- d04dfdc: Fix Builder.io's managed storage provider returning 400 "No image specified" for `application/json` and `text/plain` chat attachments by routing those mimetypes through the signed-URL upload path instead of the legacy endpoint. Also normalize thrown provider upload errors to a 503 response instead of leaking the provider's raw status code.
- 9f1a191: Preserve CLI action values that begin with option syntax.
- b4285f5: Load service-principal grant enforcement only for service identities to reduce ordinary server startup work.
- Release all public npm packages with a patch version bump.
- 69b9fc6: Advertise each action's declared `mcpAnnotations` on every MCP catalog, not just the directory profile, so a Trash move or overwrite no longer reaches hosts as `destructiveHint: false`. Actions can also declare an optional `idempotentHint`.
- f823a43: Poll reads that stop at a resource event whose access check is still running now wait up to one second for that check, so the first event after the access cache expires is delivered in the same poll instead of one poll interval later.
- b4285f5: Preserve retryable service-principal authorization failures and audit denials across A2A, MCP resources, and sandbox child actions.
- 5c1bae5: Pass authenticated caller identity into generated HTTP action handlers so actions such as org service-token management receive their verified user and organization context.
- 13994d7: Persist explicit end timestamps for LLM trace spans and generation events.
- b4285f5: Derive service-principal denial audit scope from the service identity and document ready-watermark cursor advancement for empty OCSF pages.
- 1bffc30: Signing in from an emailed link no longer leaves the used `token`, `callbackURL`, and `newUserCallbackURL` in the address bar. Netlify copies a request's query string onto any redirect whose `Location` has none, so the bare redirect after a verified link landed on the page with the sign-in query still attached. When a browser navigation to a sign-in or OAuth callback would get a bare redirect, it now gets a small no-store HTML page that replaces itself with the clean destination, keeping every session cookie and the app's base path. This covers Better Auth callbacks, the new-user callback, Google OAuth completion, identity SSO, workspace connection OAuth, and MCP server OAuth. `queryEchoSafeRedirect` is exported from `@agent-native/core/server` for app-owned callbacks. API clients still get the redirect, and an expired or used link still lands with its `?error=` code.
- 758bdba: Keep Design waitlist submissions within the published Forms use-case options.
- Updated dependencies [c3feada]
- Updated dependencies
- Updated dependencies [bed3b01]
  - @agent-native/recap-cli@0.5.66
  - @agent-native/agentkit@0.204.0

## 0.203.1

### Patch Changes

- 005805a: Label a model swapped in because the engine default was unchecked as `provider-selection-fallback` instead of `default`, so logs and traces can tell it from the engine's own default.
- 005805a: Give lean hosted agent runs the `docs-search` tool their compact prompt tells the model to read skills with, and drop the skills summary from any prompt whose registry has no skill-read tool.
- 005805a: Make the agent's end-of-turn follow-up call cheap, keep the tools array stable and let tool-search load several tools in one step, and report honest tool error signatures.
- 005805a: Let a write action return a `_receipt` saying whether it changed anything and whether the change was verified, so the agent loop retries once or annotates the answer when the reply would claim more than the write proved.
- df89804: Style the email authentication link confirmation page to match the shared auth flow.
- ecfbb00: Preserve all app overrides when changing organization or personal model defaults, report the requested scope and effective app model separately, and keep reset-to-inherit explicit. App default changes preserve explicit chat and automation selections.
- 044bbd7: Stop `manage-jobs` create from replacing an existing job file, and record a `job-fields-dropped` audit event when a write to a `jobs/` file removes its frontmatter fields.
- Release all public npm packages with a patch version bump.
- dc2b350: Expose verified directory widget read scope to frontend actions for safe read-only embeds.
- d0fab3d: Add Design regression evidence and CI failure triage guidance to shipped feedback skills.
- Updated dependencies
  - @agent-native/agentkit@0.203.1
  - @agent-native/recap-cli@0.5.65

## 0.203.0

### Minor Changes

- 6b0f888: Show per-run provider or Builder credit costs in chat, and keep historical usage without billing metadata unclassified across usage dashboards.

### Patch Changes

- 3d573d7: Prevent duplicate chat output and bound custom transport snapshot persistence.
- 8ec67cc: Pass HTTP client disconnect signals to action run contexts so long-running actions can cancel upstream work.
- a3bda2e: Inline image data URLs now reach the agent as vision attachments instead of being mistaken for hosted file links.
- 5fbfe23: Register private widget reads from the MCP directory profile.
- 190fd73: Keep linked design-system guidance advisory when it is loaded from a style reference.
- 839bbf0: Use action-specific labels in embedded app headers.
- f00fe04: Fix event-triggered automation conditions failing with "No API key is available to evaluate this automation's condition" for owners whose only usable LLM credential is Builder Gateway or a non-Anthropic provider key. The condition evaluator now resolves its model through the same engine registry (`resolveEngine`) used by interactive chat and the automation's own run, instead of hardcoding a direct call to Anthropic's API with a raw provider key.
- d317d31: Keep model choices current and show the Builder.io included-services count immediately.
- a3bda2e: Deliver attached images with parameterized data URLs to agent vision paths.
- Release all public npm packages with a patch version bump.
- a676340: Keep MCP OAuth refresh grants valid until revoked instead of expiring them after inactivity.
- 61543b2: Keep optional service packages out of new scaffolds unless the project's own environment enables them. Show the supported docs-search syntax when no search argument is provided. Keep the app-creation guide out of generic starter skill bundles while retaining Dispatch and Factory workflows, and document the domain-app generation path in the Chat starter. Give each first-party scaffold its appropriate app-building skill set, add a build-an-app guide where it fits, and stop scaffold updates from restoring skills that were intentionally removed.

  Keep `agent-native typecheck` output focused on type errors instead of production deployment setup diagnostics emitted during React Router type generation.

  Remove the shadowed `doctor` script alias from fresh scaffolds and keep the explicit `agent-native:doctor` command.

- 53d886e: Treat malformed Builder credit usage responses as unavailable upstream data.
- b236a46: Keep Design Systems waitlist submissions in their own Builder Forms routing bucket.
- c9efc96: Keep email-change confirmation links scanner-safe and preserve configured app paths.
- a845ec7: Keep email sign-in and verification links usable when mail security scanners prefetch them.
- 03a0fbf: Stop offering Grok Code Fast and DeepSeek V4 Pro through Builder. Their upstream models were retired, so every request failed with a gateway internal error. Saved selections fall back to the default model.
- bf9d6f8: New apps scaffolded from first-party templates keep the `@agent-native/otel` startup plugin and install the published package. It stays a no-op until `OTEL_EXPORTER_OTLP_ENDPOINT` is set.
- 44bb794: Include authenticated read-only actions in scoped directory widget tickets when their profile explicitly permits them.
- 31e4e13: Serialize event-subscription refreshes so a snapshot taken before a concurrent define or delete can no longer unsubscribe the newer automation. An interleaved refresh could leave an event automation without a bus subscription, silently dropping every event it should have received until the next refresh or process restart.
- 87b11c5: Move the signup wave higher so it stays clear of marketing copy.
- de755c7: Keep signup wave backgrounds empty until the ocean is ready and position them clear of the marketing copy.
- 2aacdca: Include deployment and release failure checks in the factory feedback review skill.
- 3d573d7: Persist AgentKit thread snapshots as bounded deltas so long conversations do not exceed hosting request limits.
- 3d573d7: Persist sequence-advanced follow-up suggestions for completed runs and keep chat message counts aligned with the client when root replies mirror AgentKit messages, including folded continuations.
- 4738d38: Include completed tool calls and results in the next AgentKit turn so the agent can answer questions about its prior tool activity.
- 37b6513: Scope trigger condition cache entries to the classifier identity and reuse the background runner's resolved engine and model.
- a5a7182: Allow Design Systems waitlist signups to use the shared Builder waitlist route.
- f37033c: Persist opt-in prompt and response content on local LLM trace spans.
- 5360c60: Keep ChatGPT directory widgets reloadable with verified-user-only publication, app-only renewal, and resource-scoped reads.
- ed2afce: Rework the `turn-into-app` skill so generated apps open on a populated, domain-shaped surface instead of a stepper form: an archetype and named visual direction chosen before building, sample data shaped like the source, agent moments attached to the objects they act on, and a screenshot review loop before handoff. The skill body is leaner, with design guidance, source-brief recipes, and run/deploy detail moved into references.
- d06e6bc: Restore the full shared MCP App widget for directory profiles.
- Updated dependencies [3d573d7]
- Updated dependencies
- Updated dependencies [3d573d7]
- Updated dependencies [4738d38]
  - @agent-native/agentkit@0.203.0
  - @agent-native/recap-cli@0.5.64

## 0.202.0

### Minor Changes

- 123cf36: Add a session-authenticated Builder Gateway streaming endpoint for Desktop Code Agents.
- 2f7e590: Agent-loop OpenTelemetry spans now follow the GenAI semantic conventions: `agent.run`, `llm.call`, and `tool.call` become `invoke_agent`, `chat {model}`, and `execute_tool {tool}` with `gen_ai.*` attributes. A registered meter provider also receives `gen_ai.client.operation.duration`, `gen_ai.client.token.usage`, `agent_native.agent.runs`, and `agent_native.tool.calls`. Spans and metrics carry the engine as `gen_ai.provider.name`; on metrics, a model the engine does not list as supported is recorded as `_OTHER`.
- 6912f40: Report Core Web Vitals (TTFB, LCP, INP, CLS) once per page view as a `web_vitals` event keyed by React Router route template, mark them on session replays, and add the page's route template to `action.response`. Pages no manifest route matches send no route rather than a raw path, `web_vitals` never carries the page's `url` or `path`, a page loaded in a background tab sends no load, and a tab switch that measured nothing sends no page view. Session replay network events now carry `pageHidden: true` for requests made while the page was hidden. An `action.response` at or over `SLOW_ACTION_RESPONSE_MS` (1 s) that someone waited for (`isWaitedActionResponse`: the page stayed visible and the request wasn't cancelled) is also marked on the session replay as `agent-native.slow_request`, with its own duration, status, and outcome. Turn the capture off with `configureTracking({ webVitals: false })`.

### Patch Changes

- b22060c: Report why agent runs fail. `agent_run_outcome` now carries a `cause` (one of `AGENT_TROUBLE_CAUSES`) for a failed or interrupted run whose error code names one. It never carries the run's error message, and a code that is not an identifier, such as a sentence a route error set as its `data.code`, is sent as `unrecognized_code` (`agentErrorCodeForTelemetry`), so Analytics groups every other failure by its code. Stopped runs are reported unsampled under their own per-page cap, thumbs-up or thumbs-down feedback sends `agent_feedback_submitted` with the browser session, and every pageview carries `agent_signals: 1` so Analytics counts cancelled runs, thumbs-down, and quick backs only for sessions whose client reports them. Every pageview also carries a `page_load_id` that stays the same until the page reloads, so Analytics can tell a return to the previous page from a page another tab opened.

  A turn the server refuses at its start, such as a chat with no model connected (`AGENT_CHAT_AI_SETUP_REQUIRED`, now named `no_model_connected`), reports its outcome under the turn id the server recorded. Framework route errors now keep a thrown error's `data.code` as `code` in the JSON body; before, the client only saw the HTTP status, so a chat with no model connected read as `forbidden`. A provider error whose HTTP status sits on a wrapped cause, like the Ollama provider's `status_code`, is now classified as `http_<status>`, so it reads as `provider_error` and gets the same retry handling as any other provider's status. `agent_chat_stuck_detected` now fires once per run, and only while the stuck banner shows. A session replay's console errors now carry `exception: false` for a plain `console.error` and `exception: true` for an exception Monitoring captured, so Analytics can tell which errors could have become issues. A session replay network event for a request the browser cancelled because the page was navigating or reloading now carries `pageLeaving: true`, so Analytics doesn't read it as a network failure.

- c442bae: Record last touch beside first touch. The browser now keeps the latest visit that had a source (a `ref`, UTM tag or ad click id, a share link, or an outside referrer) in an `an_lt` cookie, and the signup event carries it as `last_touch_source`, `last_touch_ref`, `last_touch_via`, `last_touch_utm_*`, `last_touch_gclid`, `last_touch_msclkid`, `last_touch_vector_source`, `last_touch_referrer`, `last_touch_site_referrer`, `last_touch_path`, `last_touch_site_path`, and `last_touch_at`. As with first touch, `last_touch_path` is where the visitor entered the app, and `last_touch_site_path` is the marketing-site page a touch the site forwarded landed on. `last_touch_truncated: "true"` marks a last touch the browser had to trim to fit its cookie, or one dropped because both touches would overflow the signup handoff header, so first touch always survives. Magic-link signups carry last touch even when the browser has no first touch.

  First touch is still first-write-wins, except that a visit with no source no longer blocks the first one that has a source. Referrers from `*.agent-native.com`, local dev servers, and Google sign-in don't count as a source, for capture and for `referral_source` alike. `getLastTouchAttribution()` is exported from `@agent-native/core/client/analytics`. The marketing site forwards its own last touch to the apps as `last_*` params, including `last_landing_path`, with `last_at`, the time of that visit, and an older site visit no longer replaces a newer one the app already recorded.

- 053539c: The client replays a 401 or 403 for a minute only inside an embed, where it stops an expired embed token from setting off a retry storm. Outside an embed every read reaches the server, so a page shared with someone mid-session loads all of its reads as soon as access arrives instead of failing one of them with the earlier refusal. When a link's status turns `allowed`, `useResourceAccessGate` also forgets replayed refusals, so a tab that still holds an embed token after leaving the embed reads the page again instead of replaying the old refusal.
- 6c0c4ef: Hold sign-up until the org tables exist on a fresh database. Sign-up checks org sign-in policy inside its transaction, and a missing table failed it as "Enter a valid email address".
- 122d27a: Let a suggestion's author withdraw their own pending suggestion with comment access through `decide-resource-suggestion` (`decision: "withdrawn"`). A withdrawn suggestion gets the new `withdrawn` status, so it stays distinct from a reviewer's rejection. Accepting and rejecting still require edit access, and adapters' `coordinateDecision` now runs only for acceptance. Withdrawal skips the stale-base check, since withdrawing never applies the suggestion to the resource.
- 123cf36: Keep Builder setup CTAs on the shared account chooser with one-click activation.
- af9b97b: Fix chats with your own OpenAI or Anthropic key failing with 401 Unauthorized on hosts that inject a provider gateway URL (Netlify AI Gateway sets `OPENAI_BASE_URL` and `ANTHROPIC_BASE_URL` at runtime). A user, org, or workspace key now goes to the endpoint saved with it, or to the provider's official API; a deployment `OPENAI_BASE_URL` or `ANTHROPIC_BASE_URL` applies only to the deployment's own key.
- f649ae6: Agent-readable links are shorter. Scoped agent-access tokens (`signScopedAgentAccessToken`, `createScopedAgentAccessGrant`) now use a compact format that no longer embeds the resource id in the payload; the signature covers it instead. A Slides deck link drops from about 290 to about 205 characters and a password-protected Clips link from about 360 to about 185, so both fit under the 250-character URL limit of Anthropic's web fetch tool. `viewerEmail`, `agentLabel`, and the expiry are still signed into the token. `verifyScopedAgentAccessToken` accepts both formats, so links minted before the upgrade keep working until they expire. Failures for a token minted for a different resource now report `bad_signature` instead of `wrong_resource`. `signShortLivedToken` and `verifyShortLivedToken` are unchanged.
- 1ba0667: Add a `server-plugin-default-export` doctor guard that flags `server/plugins/` files with no default export, so `agent-native build` stops with a clear fix instead of failing later in the bundler with `[MISSING_EXPORT]`.
- dfff955: Drop settled mutations from the query cache as soon as no hook observes them, so they no longer keep a render's data alive for five minutes.
- 84e173d: Provider readiness preflights start a fresh status request instead of reusing an older in-flight probe.
- a9879f8: Status checks that get refreshed mid-request now return the fresh answer instead of reporting the server as unreachable, so chat no longer gets stuck on "Couldn't confirm AI is ready" with prompts waiting to send. Retry on that message now clears the stuck state.
- b22060c: `useLabState` now returns `refetch`, so a page can retry a Lab state that failed to load.
- Release all public npm packages with a patch version bump.
- b52ed3a: Bind cross-app MCP tokens to their endpoint, preserve verified user identity before organization fallback, and deduplicate organization-principal A2A submissions.
- 1313fe1: Allow directory MCP profiles to omit MCP App widgets.
- edc7f35: Shareable resources can take access requests. Set `accessRequests: true` on `registerShareableResource`, and a signed-in viewer who gets `denied` from `get-resource-access-status` sees `canRequest` and can call `request-resource-access` with an optional note. The owner and people shared directly as Admin, while their access still resolves, get an inbox notification and the `core.access-requested` email, which link to `/access-requests/<id>`; `approve-resource-access-request` grants through the same organization and recipient rules as `share-resource`, never lowers a stronger role, even one granted mid-approval, and emails the requester `core.access-granted`, returning `email` as `sent`, `skipped` (no email set up, or a test identity), or `failed`, while `decline-resource-access-request` records the decision without telling the requester, who can ask again after seven days. Requests are capped per requester and per owner each day, and asking again while a request is open notifies no one twice; a request whose send was cut off before anyone was told can be asked again, which sends it again under the same idempotency keys. `useResourceAccessGate` now offers `requestAccess` and checks the status every half minute while a request is open; `useAccessRequestReview` and `useResourceAccessRequests` read requests for review, the list returning the newest 50 with `hasMore`. Toolkit's `ResourceAccessScreen` takes a `request` prop for Request access with a note, `AccessRequestApprovalPage` is the review page an app mounts at `/access-requests/:requestId`, and the share panels of `ShareButton` and `ShareDialog` list pending requests with Allow and Decline for people who manage access.
- 053539c: Add `get-resource-access-status`, which tells an app what a link the viewer can't open should say: `denied` (it exists, but not for them), `missing`, `trashed` (only to people who could open it), `signed-out`, or `allowed`. It never returns the resource's title, owner, visibility, or workspace, and signed-out callers learn nothing about existence. Shareable resources can declare an `availability` rule, such as not being in the trash, which joins the lightweight access projection. Apps read the status with `useResourceAccessGate` from `@agent-native/core/client/sharing` and render Toolkit's `ResourceAccessScreen`. A registration's `canManageAccess` hook now always receives the whole row, including during lightweight access checks. A registration can also declare a `fallbackAccessContext: { columns, resolve }`, such as the authority a space lends its members, which the status uses when the viewer's own context can't open the resource. Its columns join the lightweight projection, so `resolve` gets the row already loaded; `resolveAccess` and the share actions don't read it.
- 3347175: Allow ChatGPT directory preflights from the documented OpenAI origins.
- 4522907: Keep a session in one replay recording when the user reloads or navigates while an upload is in flight. Previously the next page resent the last chunk's number, the server rejected it with HTTP 409, and the recorder restarted under a new recording, splitting the session in two. An upload too large to outlive the page is no longer started as the page hides or closes; its events stay queued for the next upload of a page that survives.
- dfff955: Session replay finds an iframe's closing head tag without copying the whole document, so large previews mount faster.
- 7109d2c: Compact agent-access tokens keep session-replay links within the API URL limit.
- c8fa837: Render hosted sign-in pages on the server, blur the signup form panel backdrop, and use the shared Calendar wave across signup pages and the homepage hero.
- fa322d4: Route explicit local chat handoffs through the ChatGPT MCP App host.
- a88e431: Recover exactly the automation runs a stopped worker left behind: settle every unfinished run past its liveness window instead of only the newest, leave a queued "Run now" dispatch alone while its claim lease is still valid, and finish a run only while the stored claim is unchanged from the one that was read. A queued run is no longer cancelled or overwritten before its worker starts, the stale run it hid behind is no longer left open, and a failed history write no longer stops the remaining runs from being settled.
- 8283661: Accepting a suggestion that can no longer be placed now fails with a 409 `suggestion_stale` error and leaves the suggestion pending, instead of returning success while marking it stale. A decision sent with an outdated `observedBase` now fails with `suggestion_conflict` without changing the suggestion, and a stale proposal member reports `suggestion_stale` too.
- e74a0f5: Correct widget metadata and resource handling for ChatGPT directory MCP profiles.
- Updated dependencies
  - @agent-native/agentkit@0.202.0
  - @agent-native/recap-cli@0.5.63

## 0.201.1

### Patch Changes

- 88908c5: Fix Builder OAuth origins and status checks for hosted previews, preserve signup errors when Sentry is unavailable, and bind organization A2A identities to verified membership.
- cc3c820: Explain Builder.io's included services in first-run onboarding and keep the list collapsed until expanded.
- 1aa53ac: Keep ChatGPT directory widget metadata and request diagnostics compatible with plugin review scans.
- Release all public npm packages with a patch version bump.
- 271c04f: Reload the app with a fresh shell when a deployed client chunk is missing.
- c3d9b35: Expose the chat-first app creation prompt and focused PTY server modules.
- b88b078: Declare the Tailwind typography plugin imported by the toolkit stylesheet and
  show a localized unsupported-file message in the shared composer. Keep Core's
  sync guard aligned with the Design and Slides tab variants already in main.
- Updated dependencies
  - @agent-native/agentkit@0.201.1
  - @agent-native/recap-cli@0.5.62

## 0.201.0

### Minor Changes

- af93f72: `useCollaborativeDoc` returns `flushUpdates()`, which resolves once every local edit has reached the server (or `false` when delivery failed), so a caller that also saves the same edit to SQL can send it through the document first and peers never apply the text twice. `SharedRichEditor` accepts `requestInitialSeed` and `onInitialSeedError`, so an editor that is not Content's can have the server seed an empty live document once instead of every client seeding its own copy; while that seed is pending the editor is read-only, and it does not emit an `update` for the editability change.
- af93f72: Actions can declare `changeResource(input, result)` so their `action` change event also reaches every collaborator who can read that resource, not only the actor. A collaborative editor that never adopts a newer snapshot because its lead peer was not notified now adopts it itself after a grace period, and a server-merged save is no longer mistaken for the editor's own echo.

### Patch Changes

- e7b80a1: Fix agent chat failing with "column auto_continue_of of relation agent_runs does not exist" on deployments that apply schema changes at release.
- 50ede47: Read agent SQL the way Postgres does before db-query, db-exec, and db-patch run it, and check in the transaction that every name resolves to the current user's scoped views. db-query now runs read-only. Adds `@agent-native/core/agent-sql` for apps that run agent-written SQL.

  Adds `readAgentSqlQuery()` and `rewriteAgentSqlQuerySources()` for supported SELECT/WITH source names and exact text spans, and strengthens refusal of functions and operators outside `pg_catalog`, unsafe built-ins, and PostgreSQL escape-string continuation.

  Adds `verifyAgentPostgresExpressions()` for routine, operator, and type-conversion resolution checks independently of source-view verification, so Analytics can reuse them in the same verified read-only transaction.

  Protects MCP client, authorization-code, refresh-token, connect-token, and device-code metadata from raw SQL reads, writes, and patches.

- 2e9fa5f: Continue an AgentKit chat turn automatically, in the same turn, when the server stopped it at its run time limit: at most three times per message, counted durably on the server, never after an error, stop, or credential or rate limit. Finished steps and cross-app delegations are reused instead of sent again, the chat shows a Resuming status with Stop still available, and past the cap the turn ends with Continue.
- 2e9fa5f: Fail an automatic chat continuation with a retryable error when the server cannot read the stopped turn's history or run journal, or finds the thread missing, empty, or without the stopped turn's prompt, instead of continuing from the browser's copy, which lacks finished tool results and could repeat them. Resumed continuations now send a bounded window of earlier turns while keeping the stopped turn's tool calls and results whole.
- 435a0c3: Background agent sessions (`startBackgroundAgentSession`) start again. Since the queued-message claim check, the agent-chat route rejected every background session with 409 "Queued message promotion claim expired", because a session sends its operation id as `queuedMessageId` without a queue claim. The route now recognizes a background session by its derived turn id and accepts it once, as before; a repeat of the same operation is still deduplicated, and queued chat messages still need a live claim.
- 1bbb9fa: Send first-party analytics events, sign-in and sign-up events, replay uploads, and server events from hosted beta apps to beta Analytics instead of production Analytics.
- 43694e6: Use Builder.io wording and one-click account activation across setup, recovery, voice, files, design, and Code Agents.
- d63fd6c: Report a finished chat run as no longer active while keeping it available for replay, keep a queued follow-up's promotion claim when a thread save lands at the same time so the follow-up is answered, and stop a stale mid-stream save from adding a duplicate reply to the stored thread.
- 7c73c56: Stop a reply saved mid-stream from coming back as a second, partial answer after a page reload replays the run.
- 6deab14: Restore a completed assistant reply into the existing message when its run snapshot still identifies it after a reload.
- 7c73c56: Generate chat titles on the engine and model the first prompt was sent with, and report a failed title call instead of returning an empty title.
- 263c8a9: Keep corrupt Lab choices isolated to their own state reads.
- af93f72: Collaborators editing different docs of one shared resource (two screens of a design, two slides of a deck) now keep each other's changes flowing: a resource-scoped action event from another tab or an agent boosts polling to 2.5 s for a minute when no realtime stream is connected, instead of falling back to the 1-5 minute idle cadence once presence on the same doc lapses. The history replayed by a tab's first poll does not count.
- af93f72: Poll every 2.5 s while another person is present on the same collaborative document and no realtime stream is connected (serverless), so their edits land in seconds instead of up to a minute. Lone tabs and tabs on a live stream or hosted gateway keep their existing cadence.
- 2e9fa5f: Add `deleteResolvedCredential` so a disconnect removes the credential the reader actually answers with, including a legacy `workspace` row, and refuses a member's removal of the organization's credential. `deleteCredential(key, { scope })` now clears every row that owner holds (secret, legacy setting, and legacy workspace/solo row), so a save that clears a value at its chosen scope never touches the other owner's.
- 0eb2bf4: Preserve embedded SVG fragment references when rewriting CSS resources for Design exports and route binary Design exports through the shared action client.
- 3a4824b: Exclude embed authentication metadata from generated worker GET action arguments.
- a1b03c0: Record `error.type="suspended"` on `agent_native.telemetry.flush_failures` when the flush timer fires well past its deadline, which means the runtime froze the process mid-flush rather than the export being slow.
- 60fb060: Allow Google Slides imports to include skipped slides so image placement stays aligned with the source deck.
- 5504605: Return the typed AI setup error when chat title generation is requested without a connected model.
- Release all public npm packages with a patch version bump.
- 5b81f5d: Keep MCP HTTP servers connected when automatic protocol-version negotiation falls back after a rejected probe.
- d63fd6c: Send action tools to the OpenAI Responses API as non-strict, so models can omit optional parameters instead of filling every one with a placeholder that validation rejects.
- 2e9fa5f: Owners and admins now run on their organization's credentials (Builder.io connection, model provider keys, and other keys) ahead of their own, which stay as the fallback; members keep their own first. Key saves default to the organization for owners and admins and ask who can use the key. When the role can't be read, every key form, Email included, says so with a retry instead of saving.
- 1fe679f: Keep external MCP action links as external URLs in desktop clients.
- c325b49: Return a typed conflict when a queued message disappears during claim.
- 3a4824b: Keep embed authorization query fields out of GET action arguments.
- f0cc093: Tag the scaffold Docs card and onboarding links to agent-native.com with `utm_source=app`, and publish the npm README with `utm_source=npm` links. `docsUrl()` takes a `source` option, and `campaign: null` leaves `utm_campaign` off; otherwise it still defaults to `docs`.
- a941a2e: Fix email/password sign-up hanging for about 45 seconds and returning 500 on serverless hosts. Better Auth's database handle now routes `getDbExec()` calls made inside its transaction onto that transaction, a database call that can never get the pool's only connection now fails immediately with `DbPoolSelfDeadlockError`, and on serverless a retry loop gives up before it can outlast the gateway.
- af93f72: Scope collaborator activity boosts to the resource open in the tab, and require resource ACL checks before org membership exposes resource change events.
- 3d6055f: Removed organization members lose org access through MCP OAuth and connect tokens on their next request. The MCP endpoint, the MCP OAuth token endpoint (code exchange and refresh), and bearer-authenticated framework action routes and recap uploads re-check that the token's user still belongs to its organization. If that check, the stored-org lookup for a connect token, or a connect token's revocation lookup cannot run, they answer a retryable 503 with `Retry-After` instead of a 401. A connect token whose revocation state can't be read was previously admitted. `@agent-native/core/server` exports `isCredentialMembershipUnavailable` so app routes that resolve bearer sessions themselves can give the same answer. The A2A endpoint no longer accepts MCP connect or OAuth tokens. A connect token with no stored row now runs Personal instead of taking its `org_domain` organization. `registerIdentityColumns` accepts a new `offboard: "revoke"` policy, and offboarding uses it to revoke a member's MCP refresh and connect tokens, and deletes their MCP authorization and device codes, instead of transferring them to the successor.

  Membership checks require readable organization metadata. The service-identity exemption requires an authenticated connect credential with a matching stored service kind, owner, and organization; human OAuth subjects with service-shaped email addresses still require live membership.

  New MCP authorization codes and refresh tokens retain their issuance owner binding in additive nullable columns. Unbound legacy grants and owner-binding mismatches fail with `invalid_grant`, without backfilling legacy owners. Intentional email rekeys update the issuance identity, while offboarding revokes or deletes grants and preserves the issuance binding. OAuth access tokens must carry `credential_version: 2`, so old OAuth access tokens are refused on rollout. Every existing OAuth connection must reconnect once, and pending old authorization codes must restart consent. Newly issued access tokens use their configured lifetime and live membership checks. Legacy A2A-format `mcp-connect` credentials and cross-app A2A tokens are unchanged by this cutover. Connections using old OAuth-format Connect tokens must reconnect too.

  Failed refresh-renewal writes return retryable HTTP 503 with `Retry-After: 5`. Renewals of revoked or deleted grants return `invalid_grant` when no row is updated. Neither failure mints an access token. The cutover uses additive schema preparation without a bulk grant revoke or delete.

  Human organization-bound OAuth and Connect issuance now shares a transactional membership lock with local offboarding. Authorization-code consumption and refresh-token creation commit together, and failed writes roll back consumption. Connect and device approval use the same boundary, so completed local offboarding cannot leave a newly issued grant behind. Remote membership-authority contracts are unchanged.

  Account-email rekeying acquires organization membership locks before scanning credentials, matching issuance and offboarding lock order. This prevents missed organization-bound grants and opposing grant/member lock acquisition during concurrent rekeying and issuance.

  Offboarding reads its credential-table catalog after acquiring membership locks, so the sweep includes first-time lazy table preparation completed by earlier issuance.

  Refresh renewal and access-token signing use the same issuance transaction. Signing errors roll back renewal, and a failed transaction returns no access token. Membership-denial cleanup pins the validated owner/binding pair, preserving valid grants renamed concurrently; unavailable revocation counts return a retryable failure.

  An account-email rekey records the old address as retired in its own transaction. MCP OAuth access and Connect tokens signed for that address before the rekey are refused, Personal ones included, and issuance refuses the address until an account registers it again. Rekey and every human credential issuance, Personal included, take a per-address transaction lock before any row lock, so issuance cannot write a grant for an address mid-rekey. Offboarding takes the same lock for the removed member, so a Personal grant issued during an account-wide offboarding is swept with the rest.

  Org service-token creation rechecks, under the membership lock offboarding takes, that its creator is still an owner or admin, and records the token in the same transaction. A creator removed or demoted after the action's role check gets 403; an unreadable check gets a retryable 503. The create, list, and revoke service-token actions also answer a retryable 503, instead of a 400 or 403, when their caller's role or organization lookup fails. A template without organization tables still gets 400 or 403.

- 1452a82: Scheduled integration recovery now dispatches recovered work to the deployment's own URL. Previously every recovery dispatch went to `localhost:3000` and failed, because the scheduled request carries no Host header. Integration tasks created more than 24 hours ago are no longer run, whether by recovery, as the next task in their thread, or as a multi-step campaign continuation, and they no longer hold up newer messages in that thread. Their rows are left as they are rather than answering long-stale messages.
- d63fd6c: Restore a chat sent inside a resource after reloading that resource, instead of opening an empty new chat.
- dff1e93: Raise a search index's target version before its migration installs change capture, so a build still running the previous version stops using the index instead of finishing a rebuild at that version. The migration also leaves capture alone when a newer version holds the index, and rebuilds the index when it finds capture was missing.
- dff1e93: Install search change capture again when a release changes its trigger SQL, so a database that recorded an earlier build's capture doesn't stay on the fallback search.
- dff1e93: Restart a search index rebuild that was still queueing rows or finishing when its index was discarded, instead of completing it without the writes made while change capture was missing.
- 8b599e7: Capture `site_referrer` and `site_landing_path` from an app's landing URL into first-touch attribution and record them on the signup event. The marketing site forwards them on app links, so a visitor who reached www.agent-native.com from GitHub, YouTube, or search keeps that source when they sign up in an app. A forwarded referrer derives `referral_source: "external"`, the same as a referrer the app saw itself.

  Add `captureAttribution()`, which stores the visitor's first touch right away instead of waiting for `configureTracking()`, for a page that reads it before tracking starts. Synthetic traffic is still skipped.

- 2e9fa5f: Exclude test identities from metrics and non-auth email on every deployment through one rule, `isTestIdentity` (reserved `.test`/`.invalid`/`.localhost`/`.example` domains, the `+autoz` QA marker, and `AGENT_NATIVE_TEST_IDENTITY_EMAILS`). `sendEmail()` now returns `{ status: "sent" | "suppressed" }`; auth mail passes `authCritical: true` and still reaches test identities. Test identities are dropped from `to`, `cc`, and `bcc` alike (each logged), a real `cc` recipient stands in for a test-identity `to` (a `bcc` recipient never does), and a send left with no `to` or `cc` recipient is suppressed; `sendEmail()` now also delivers `bcc`. The `/_agent-native/auth/session` response now carries a server-resolved `testIdentity` boolean, so browser analytics, session replay, and exception capture skip configured identities too without the configured list reaching the browser.
- 2e9fa5f: Flagged test-identity exceptions now carry the matched address as `test_identity_email`, so Agent-Native Analytics ingest can verify the identity instead of trusting a sender-set `test_identity` flag.
- Updated dependencies
- Updated dependencies [dd47e1b]
  - @agent-native/agentkit@0.201.0
  - @agent-native/recap-cli@0.5.61

## 0.200.0

### Minor Changes

- 53f0c01: Default direct Anthropic and OpenRouter connections to Claude Sonnet 5.5, align the Builder model picker with the current gateway catalog, and refresh model labels.
- 47c52cf: Add `registerObservabilityProvider()` to `@agent-native/core/server` so a host can hand core its OpenTelemetry tracer and meter providers. Core now records the unsampled `http.server.request.duration` histogram, measured at the response boundary, and the `agent_native.telemetry.flush_failures` counter, and force-flushes registered providers on the response hook with a 2-second cap so serverless exports are not lost; each provider's flush is awaited and counted on its own. `isServerlessRuntime()` is now exported from `@agent-native/core/server`. Scaffolded apps no longer carry a first-party template's workspace-only OpenTelemetry wiring.
- ba09465: Pass app client compatibility versions through to action routes and support an explicit cache-busted retry after a stale-client reload is canceled.

### Patch Changes

- 1f6a79d: An app action that shares a name with a code-execution tool, such as `list-data-programs`, now keeps that name. Previously the framework's version replaced it on every agent and MCP surface, which dropped the app's `mcpTool` exposure.
- 01131c3: Keep first-turn chat persistence reliable, record typed run failures, and expose chat readiness and signup attribution in analytics.
- 563e22a: Creating a Builder.io account from "Create and activate" or "Create Builder.io account" is now one `POST /_agent-native/builder/provision` request with no popup window, so popup blockers no longer stop it; only connecting an existing account opens Builder's sign-in window, and composer runtimes without the consent popover never create an account.
- 4f52c40: Builder.io asset uploads (signed URL, small-file, and upload-complete requests) now refresh the OAuth access token and retry once when refused with 401, instead of failing on a token that was revoked or rotated before its stated expiry. The retry only happens when the refresh produced a different token. `resolveOAuthCredentialAccess` gains a `forceRefresh` option that refreshes even a token with no stated expiry, and `resolveBuilderApiAuthorization`, `resolveBuilderRequestAuthorization`, `getBuilderOAuthSession`, and `getMcpOAuthAccessToken` pass it through.
- 10aa0e1: Add a core search index that apps opt into with `registerSearchableResource`, fed by a general resource change feed that captures every write with database triggers. Search answers from the index only when it is current and never polls, so it never wakes a sleeping database. A term too long for the index throws `SearchTermTooLongError`, which apps answer with their previous search. The query parser moves to `@agent-native/core/search-query`.
- 5c41297: Preserve verified request identity when recording completed agent runs.
- 891062d: Label `agent_native.telemetry.flush_failures` with `agent_native.telemetry.signal` (`metrics` or `traces`) so a timed-out or failed flush can be attributed to the export that caused it.
- da846cf: Keep the JWKS endpoint publishing the live signing key once an app's `jwks` table holds more than 100 rows, and stop minting a new key on every signature in that state.
- 1323e3a: Store the default template's `.env.example` and `_gitignore`, and the package's `.npmignore`, with LF line endings like the rest of the repo. No content change.
- 24f73c2: Keep Vite hot updates authenticated when a live Design frame has an opaque origin.
- Release all public npm packages with a patch version bump.
- 1f6a79d: Let apps limit `listVisibleMcpTools` and `callMcpTool` to servers whose URL belongs to a named provider, so a server that reuses another provider's tool names cannot receive its calls.
- 5113a23: Make follow-up queueing reliable, preserve each prompt's run options, and keep internal context out of user-visible text.
- 9a09590: Keep useful agent activity labels visible while a run is active.
- 8aae00f: Keep CLI commands running when the platform browser opener is unavailable.
- 2254122: Scope workspace navigation per app and preserve agent status lookup failures.
- 73c2373: A prompt refused for missing AI setup now keeps what its retry needs (references, model, engine, effort, request mode) and a refusal marker in the thread, so the setup card finds it after a reload; the server lets only one tab send the after-setup resend of a refused run. The composer's `onBeforeSubmit` receives the draft it is holding and the handle gains `getDraftSnapshot()`, so a host resumes only a draft that was not edited while connecting. An unreadable provider 403 during a key check is retryable instead of a rejected key, and a misconfigured Builder host is no longer reported as a credit-service outage.
- 73c2373: A refused prompt's refusal marker and retry context now survive a client thread save and reload, and the references stored with it are validated against the composer's bounded reference shape. The after-setup resend claim is released when the thread's run slot is busy and swept with a compare-and-delete, provider 408 and 425 answers during a key check are retryable, and the composer's draft snapshot tells apart a replaced attachment that has the same name and compares every field of each reference, so a held-back draft is resumed only when nothing it would submit changed.
- 73c2373: Answer chat turns the server refuses before a run starts (AI setup missing, no usable model credential) in the thread itself: the prompt and a typed failed run are persisted server-side, the chat shows the connect card with a retry, and the refused prompt is sent again once after Builder or a provider key is connected. Run lifecycle analytics now carry the canonical user id from the request context and count refused turns as `run_no_reply`.
- da846cf: Complete a chat reply that continued across several runs when the page was reloaded before the last continuation finished, instead of showing only the first half.
- 73c2373: `onAgentRunComplete` now receives `{ turnContinues }` so an observer can tell a finished turn from a run that handed off to a continuation run. The retry marker on a recovery message now survives a reload, so a refused prompt is sent again only once across cards, tabs, and reloads, and only AI-setup refusal cards are hidden once a later run starts.
- a2d1e33: Redact SQL bind parameters from error telemetry and server logs.
- 393d119: Mark tracked browser analytics events on session replay timelines. Each marker records only the event name; telemetry events such as page views and action responses stay unmarked.
- 4bee69d: Explain oversized agent chat requests and improve actionable failure recovery feedback.
- 29a6eef: Restore chat runs and return typed run-slot conflicts after a thread reload.
- 73c2373: Report Builder credit-service outages and unverifiable provider key checks as typed, retryable failures instead of generic 500s and "rejected key" 400s, and accept OpenAI project keys restricted from listing models.
- 73c2373: Persist first-touch utm_source, utm_medium, utm_campaign, utm_term, gclid, msclkid, vector_source, and referring host on the Better Auth user row at signup (additive nullable columns), for every signup path that carries browser attribution.
- Updated dependencies
- Updated dependencies [5113a23]
  - @agent-native/agentkit@0.200.0
  - @agent-native/recap-cli@0.5.60

## 0.199.0

### Minor Changes

- a80ad13: Add official Sign in with ChatGPT plan access for local open-source apps.
- 9e1dbd1: Add a curated MCP directory profile with explicit tool annotations, widget origins, and the OpenAI domain challenge route.

### Patch Changes

- 917578c: Tag internal AgentKit startup activities with stable IDs so clients can hide them without matching display text.
- 3f34a17: Keep active durable chat runs connected after repeated stream interruptions.
- 2a52597: Show Builder credit balance and quota in the sidebar for workspace admins.
- a77dfe9: Disable the remote MCP Apps bridge fallback for ChatGPT directory widgets, validate profiles against the request MCP action surface, keep dev-open requests on the sparse surface, resolve the configured owner through typed app config, and return a typed 503 for invalid profiles or widget origins.
- a1e74f5: Gate ChatGPT plan access behind an opt-in lab and simplify account management.
- a1e74f5: Count a connected ChatGPT plan as a model provider in Settings, offer its models as the default, and simplify the ChatGPT account row with a disconnect confirmation.
- 628a01f: Fix local Claude Code runs failing at startup with "Cannot read properties of undefined (reading 'userEmail')" when loading workspace MCP servers.
- 1ef02b8: Give local Claude Code runs the same workspace app MCP servers that Codex runs already receive, through a private `--mcp-config` file that is removed after the run. Both paths now reject MCP server IDs that normalize to the same key (for example `sales.prod` and `sales/prod`) instead of silently dropping one of them.
- e00c9c1: Actions that throw `FeatureNotConfiguredError` now return its message with a 400 status and `errorCode: "feature_not_configured"` instead of a generic "Internal server error".
- 44825d4: Preserve full structured results from read-only MCP tools in agent context.
- ebface7: Harden the boundaries behind the most-reported breakage. A closed chat stream now asks the server for the run's real state before the UI shows an outcome, and a user message sent during an active run waits instead of erroring. Sign-in state is one shared fact with one navigator, so reloads no longer flash to sign-in. Credential state is one typed value, so the credits banner and chat errors agree and activation can no longer replace an organization's Builder connection. Attachments resolve through one typed reference. Background automations record their real failure cause and pause after repeated identical failures instead of re-failing every tick. Error capture classifies and aggregates floods, groups one error into one issue, and filters third-party noise at one boundary. Tool-call errors keep a redacted reason, and human-in-the-loop pauses are no longer counted as errors. Expected action failures are typed 4xx responses, action hooks back off and stop on terminal errors, and a guard rejects new bare `throw new Error(...)` in actions. The shared command menu opens from the focused agent composer.
- Release all public npm packages with a patch version bump.
- 00518ee: Expose request-scoped secret prefetching through the server API so apps can batch credential lookups.
- d385f5a: Preserve the client asset directory when assembling a Netlify workspace app named `assets`.
- e47f4a2: Protect hosted serverless schema guards when `NODE_ENV=test` is set.
- d98fcf3: Validate raw MCP tool schemas with their declared or protocol-default JSON
  Schema dialect.
- 08d2811: Resolve the authenticated principal before building MCP configuration for Claude CLI runs, and reject inconsistent Builder credit quota totals.
- 452757b: Normalize changing provider cooldown countdowns so repeated tool failures trigger the shared stop guard.
- Updated dependencies
  - @agent-native/agentkit@0.199.0
  - @agent-native/recap-cli@0.5.59

## 0.198.8

### Patch Changes

- 5b37ae2: Expose app actions to dev-mode sub-agents.
- Release all public npm packages with a patch version bump.
- eca03a6: Keep optional migration codemods out of application build graphs.
- Updated dependencies
  - @agent-native/agentkit@0.198.8
  - @agent-native/recap-cli@0.5.58

## 0.198.7

### Patch Changes

- 1f2c8d5: Scope workspace dependency checks to Core apps, resolve Dispatch admin email settings through typed app config, and require Core 0.198.6 or newer for Dispatch.
- 3ba09b7: Stop an agent from retrying a typed provider rate-limit error in the same turn.
- 3ba09b7: Refresh chat readiness after a provider connection so chat unlocks immediately.
- Release all public npm packages with a patch version bump.
- 52d8c49: Include Drizzle ORM in generated app dependencies so production server bundles can resolve database modules.
- 3ba09b7: Copy complete Visual Edit instructions by default and show Builder.io for Builder credit connections.
- c3427be: `agent-native dev` no longer crashes in headless environments when no browser opener is installed. Workspace dev skips browser auto-open in CI, remote containers, and Linux without a display, and accepts `--no-open`.
- Updated dependencies
- Updated dependencies [3ba09b7]
  - @agent-native/agentkit@0.198.7
  - @agent-native/recap-cli@0.5.57

## 0.198.6

### Patch Changes

- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.198.6
  - @agent-native/recap-cli@0.5.56

## 0.198.5

### Patch Changes

- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.198.5
  - @agent-native/recap-cli@0.5.55

## 0.198.4

### Patch Changes

- 85a87e6: Split ChatFirst navigation from its pane bundle, preserve queued chat intent through provider preparation, and keep client-only SSR stubs constructible.
- 7a25922: Support Manual and Automatic Gong MCP OAuth registration.
- df67544: Keep icon upload validation and transfer errors visible in the shared picker, with localized feedback for unsupported image formats and failed uploads.
- c82ae28: Resolve migrated Labs choices against existing feature flag settings while preserving explicit Off and showing inherited mixed settings.
- Release all public npm packages with a patch version bump.
- df67544: Store uploaded icons in private blobs with scoped metadata and verified image reads.
- a24f1d7: Route raw database queries through the active Drizzle transaction.
- 20d3bb8: Restore typed workspace connection requests when chat resumes OAuth or a custom credential resolver finds no connection.
- Updated dependencies [85a87e6]
- Updated dependencies
- Updated dependencies [20d3bb8]
- Updated dependencies [be78352]
  - @agent-native/agentkit@0.198.4
  - @agent-native/recap-cli@0.5.54

## 0.198.3

### Patch Changes

- 8f82288: Scaffold configured feature dependencies and preserve long workspace URLs.
  Keep optional Playwright imports external to app bundles so builds do not require its optional Chromium dependency.
- e6de282: Export the shared free email provider domain set for SQL-backed visitor classification.
- 2384c2d: Apply every key in a fast burst to the `agent-native create` wizard in order, so typing ahead no longer toggles or picks a stale row.
- bc1a43e: Connecting from a terminal now lets people who belong to several organizations choose one, and gives an account without an organization its default one. Connection tokens created on the connect page use that organization too.
- 036c2c7: Tighten test-only assertions for the dev auth secret and the Dispatch auth plugin so they fail when the behavior they name breaks. No runtime change.
- fd833a4: Allow equivalent loopback hostnames when serving live-edit previews.
- Release all public npm packages with a patch version bump.
- 64eb041: Omit an empty framework route prefix from workspace child and runtime environments.
- ce1245c: Preserve queued chat intent through asynchronous preparation and resumed runtime streams.
- a202db4: Allow the deployed Slack app's signing secret to verify webhooks under the integration owner's credential context while preserving scoped overrides and synthetic-request isolation. Keep unreadable hosted credential stores from falling through to deployment credentials.
- e90dedc: Explain agent runs in the Observability dashboard: the Overview tab now summarizes spend, completion, and what the framework handled (parallel tool calls, recovered tool errors) with grouped "worth a look" findings, and the Conversations tab shows each prompt in plain language (what it did, which tools failed and why, what it cost per step) with the raw span trace one click away. Adds the `get-usage-insights` and `get-usage-run` actions.
- Updated dependencies [8f82288]
- Updated dependencies
- Updated dependencies [ce1245c]
  - @agent-native/recap-cli@0.5.53
  - @agent-native/agentkit@0.198.3

## 0.198.2

### Patch Changes

- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.198.2
  - @agent-native/recap-cli@0.5.52

## 0.198.1

### Patch Changes

- 0b127e9: Clear chat input immediately on submit and show the pending response status in the transcript.
- fc8fce1: Make MCP App chat bridges preserve host results and reject unsafe fallbacks.
- Release all public npm packages with a patch version bump.
- affa25c: Keep provider readiness checks quiet around chat composers.
- 905b078: Fix the `useSendToAgentChat` migration from Core's mixed chat subpath to Toolkit's composer UI. See the [Core UI migration guide](https://github.com/BuilderIO/agent-native/blob/main/packages/core/docs/content/upgrading-core-ui.mdx).
- bbd485b: The shared Vitest config (`@agent-native/core/vitest-config`) now allows 30 seconds per test instead of Vitest's 5-second default, so tests that boot PGlite or import a server bundle no longer time out when test workers use every core.
- Updated dependencies [0b127e9]
- Updated dependencies
  - @agent-native/agentkit@0.198.1
  - @agent-native/recap-cli@0.5.51

## 0.198.0

### Minor Changes

- 6392530: Expose shared MCP Apps through OpenAI global and thread entrypoints, and route app chat buttons through standard MCP model-context and message methods.
- afbee14: Move runtime-backed React surfaces and generated source corpus out of Core's default package path, and move AgentKit's React entrypoints to Toolkit in a breaking AgentKit release. Follow the [Core 0.198.0 upgrade guide](https://github.com/BuilderIO/agent-native/blob/main/packages/core/docs/content/upgrading-core-ui.mdx) when updating an existing app or consuming AgentKit directly.

### Patch Changes

- 9e370ee: Show app-specific settings immediately below Account in the settings navigation.
- e6a53e1: Preserve retryable state when a session lookup fails.
- 8853f61: Enable runtime skill discovery in the shared AgentKit composer so users can invoke exposed skills with `/`.
- 033463d: Restore how Builder.io connections were stored and read before the Settings redesign. Account activation from a prompt that doesn't name the organization connection saves the new account personally for every role again, so an owner or admin can no longer replace the organization's Builder account by activating from it. Every role runs on their own Builder connection first and the organization's second, as before.
- f580a07: Move the chat history revert control into the scrollable transcript.
- 39ddf59: Style the server-rendered auth fallback so the signup page does not flash unstyled content before hydration.
- 20cd76f: Fix Toolkit server builds when collaboration code imports `ySyncPluginKey`, and declare the docs app's optional database and source-map upload packages.
- 8853f61: Keep reasoning inside collapsed work history, align disclosure chevrons with their labels, and tighten progress spacing. Show elapsed time once on the work summary instead of repeating the full run duration on each thought.
- 8853f61: Render model-authored follow-up suggestions only for the latest successfully completed turn, retire stale suggestions across new turns and restores, and submit full suggestion prompts through normal context and permission checks. Keep initial empty-state starters separate from conversational follow-ups.

  Pass the active thread ID to fullscreen callbacks instead of a menu selection event.

- afbee14: Report moved stylesheet imports with Toolkit destinations and codemod guidance.
- 0744fc1: Align Better Auth packages so npm can resolve the Core CLI without legacy peer dependency flags.
- 8853f61: Let native chat agents author up to three contextual follow-up suggestions within the existing agent run, without a separate suggestion-generation service. Validate and publish quiet, run-scoped suggestion metadata only on successful completion; suppress it on interruption, pending approval, run-boundary continuation, or rejected responses. Independent harness runtimes without a structured follow-up contract do not synthesize suggestions.

  Evaluate follow-ups in the interactive run's shared instructions. Save suggestions and canonical run status in the existing thread snapshot on server completion, including when the client is disconnected. Clear stale suggestions on new submissions and unsuccessful turns, and preserve completed results and richer client progress during snapshot merges.

- 8853f61: Clear shared chat composers when AgentKit owns the recoverable user message instead of waiting for the agent request to start. Preserve newer drafts, explicit send failures, and queued-message acknowledgement timing without sending local callbacks to transports or persisted submissions.
- 8853f61: Show catalog integration badges throughout live and expanded agent activity, retaining provider identity while tools run and keeping activity from different providers in separate groups.
- 2267b42: Allow apps to redact additional URL query parameters from session replay at record time.
- Release all public npm packages with a patch version bump.
- d216480: Preserve MCP app chat delivery outcomes and prevent stale or duplicate submissions.
- 7552336: Use the durable sync cursor directly for release-owned serverless polls instead of rescanning external change markers.
- 8853f61: Collapse run activity by default, keep the latest active step visible, and group expanded history by purpose.
- 77cde08: Treat contentless pasted-text descriptors as display-only and report rejected queued chat sends.
- 8853f61: Keep fullscreen chat menu entries text-only without changing their current-thread handoff or navigation behavior.
- 8853f61: Keep context launchers disabled with the composer, expose the disabled textbox state to assistive technology, and hide chat suggestions until AI is ready.
- 8853f61: Complete omitted follow-up metadata once within the same agent run so contextual suggestions refresh after subsequent replies. Preserve deliberate empty decisions and completed answers, and report optional metadata failures without executing additional app actions.
- 8853f61: Align the shared + and @ launcher above the composer with searchable categories and optional descriptions. Reuse scoped mention discovery for registered resource and agent references, report failed searches, and reserve discovery results for each source so files cannot crowd out connected agents.
- 8853f61: Scope AgentKit capability caches and readiness checks to the current account, organization, and app; preserve visible cross-app MCP tools, invalidate changed integrations, and reject stale selections. Keep integration setup availability consistent across the legacy dialog and detail page, including app-scoped token fallbacks and supported managed OAuth flows.
- 8853f61: Expose per-thread composer context providers so apps can share their reference and integration menus across home, sidebar, and full-page chat while revalidating captured context before submission. Preserve bounded, identity-scoped selection metadata across surface handoffs and re-read reference content on remount.
- 8853f61: Connect AgentKit context menus to app-scoped provider credentials and currently available MCP tools.
- 8853f61: Show available integrations in a shared composer submenu with explicit connection setup, loading, and recovery states.
- 8853f61: Keep follow-up suggestion rendering owned by the Core chat host so completed turns show one row and hidden placement stays hidden, while standalone AgentKit retains its default suggestions.
- 20cd76f: Fix `agent-native doctor` so mixed-subpath imports report each symbol's actual Toolkit destination and the migration guide. Rewrite literal dynamic imports for whole-module moves. The [Core UI upgrade guide](https://github.com/BuilderIO/agent-native/blob/main/packages/core/docs/content/upgrading-core-ui.mdx) documents the codemod workflow.
- 8853f61: Preserve completed runs when history refresh or stream closure fails, honor resolved approvals during hydration, keep connection continuations responsive, and expose tool, approval, and cancellation failures. Reject retained attachments if standalone upload access is withdrawn instead of silently dropping files. Reset chat disclosures across threads, preserve host composer gates, recognize streamed provider arguments, and contain long transcript content. Integrate thread- and account-scoped app composer context with exact revalidation, active-surface checks, and accepted-only cleanup while preserving ambient context, composer mode instructions, and full menu defaults.
- fb7479a: Keep capability-backed embed reads working after optional account requests fail.
- 10287bf: Use the simple branded app format for default OG images instead of signup-page marketing copy.
- 2512b44: Add the animated signup wave to branded auth pages and improve mobile heading spacing.
- Updated dependencies [8853f61]
- Updated dependencies [8853f61]
- Updated dependencies [8853f61]
- Updated dependencies [8853f61]
- Updated dependencies
- Updated dependencies [8853f61]
- Updated dependencies [afbee14]
- Updated dependencies [8853f61]
  - @agent-native/agentkit@0.198.0
  - @agent-native/recap-cli@0.5.50

## 0.197.0

### Minor Changes

- b8845eb: Bound framework list reads and remove the vault-wide resync from process startup.
- 7032734: Add an Ink setup wizard to `agent-native create` with project previews and clear cancellation and help behavior.
- 8fd97ec: Let workspaces choose which hosted first-party apps they offer with `agent-native.builtinAgents` (`mode: "all" | "none" | "selected"`, `include`) in the root or standalone `package.json`. Dispatch's app list now follows that config instead of always adding the chat-first defaults, and local workspaces outside the framework repo link built-ins to their hosted URLs.
- 82ad87c: Move optional integration, ingestion, telemetry, and CLI packages out of Core's install-time dependency graph. Features now load peers on demand and report a typed install error when invoked without them. `initServerSentry` is now async and callers must await its `Promise<boolean>` result. Auth pages can use injected renderers, with a plain HTML fallback; without an injected renderer, the form is rendered after client hydration. Remove the decorative WebGPU ocean background from Core's auth and onboarding UI.
- 6d1b545: Make background sync opt-in and refresh local agent edits from the chat run stream.
- b8845eb: Remove `getAllSettings()` and `listSettingsByKeySegments()`; use `getSetting()` or `getSettings(keys)` when the required keys are known. Remove `CollabPluginOptions.resolveCollabDocumentId` and its whole-table lazy-seed lookup; use `resolveSourceIdFromCollabDocumentId` to map a collaboration document id to its keyed source row. These exported APIs are removed because they require table-wide reads.
- bee46b1: The redesigned Settings is now the only Settings for every app, with no feature flag. `SETTINGS_REDESIGN_FLAG` is deprecated and no longer registered; `useFeatureFlag` and `useFeatureFlagState` read it as on, so apps generated from older templates that still check it keep the redesigned layout.
- f12a2de: Add a speech-synthesis route: `POST /_agent-native/speak` turns text into
  `audio/mpeg` bytes through the request's own `OPENAI_API_KEY`, and
  `@agent-native/core/client/speak` exposes it to app code as `fetchSpeechClip`.

  It returns 400 with `reason: "no-provider"` when no key is configured, so a
  caller can fall back to the browser's speech synthesiser without mistaking an
  unconfigured app for a failing one. Every other refusal carries its own reason,
  and an empty 200 from the provider is reported as a failure rather than played
  as silence.

### Patch Changes

- c3a770e: Expose the model's tool-call ID in action run context so apps can correlate each invocation with its progress and results.
- b99ba49: Keep visitors on beta when they arrive there without a beta session.
- fa62fdf: Allow routes to skip first-run onboarding while keeping the session gate active.
- 4dae8b5: Allow Better Auth endpoints through the auth guard under a custom framework route prefix.
- f2e8ffe: Center empty chat composers correctly and make send buttons circular across shared chat surfaces.
- f396b49: Cast the scheduled failure-alert retry timestamp as `bigint` so PostgreSQL can run lease recovery on empty tables.
- 9e87b45: Align settings content widths and controls with the shared settings layout.
- 320d884: Report Builder-routed usage in Builder credits and show connected workspace credit balances to admins.
- 4dae8b5: Follow server-driven run continuations in the native chat runtime.
- c9129d5: Match the app shell backdrop to chat and square the open right-sidebar seam.
- 23c2487: Allow apps to opt out of built-in sign-in marketing pages.
- 4b0cea2: Report removed AgentKit chat imports in Doctor and include version-matched migration guides in diagnostics.
- c37bd18: Match chat sidebar surfaces to app navigation and reduce composer spacing.
- b6ce4c6: Deduplicate restored assistant messages when a server snapshot uses a new message ID.
- f12a2de: Export `isUniqueViolation` from `@agent-native/core/db`. Apps that let a
  partial unique index arbitrate a race — two schedulers allocating the same
  sequence number, say — otherwise have to re-implement the Postgres/SQLite
  error sniffing that `db/client.ts` already does.
- f12a2de: Require a session on `POST /_agent-native/speak`, and bound the request before
  it is parsed. The route previously enforced authentication only in production
  and otherwise resolved `OPENAI_API_KEY` anonymously, so an unauthenticated
  caller on any other deploy could spend its speech credits. It also parsed the
  whole body before checking the script length, and never bounded `instructions`.
  Callers that relied on anonymous synthesis now receive 401.

  An anonymous caller is answered with the `no-provider` result rather than 401,
  because that is the one reason the client starts browser speech: a no-login
  reader would otherwise hear nothing instead of the local voice. No provider key
  is resolved for them either way.

- 0ca16fe: Report `db-queries` and `db-connects` in Server-Timing alongside `db-ops`, so a request's SQL statement count can be read without counting pool connects as statements.
- 57e0a0f: Keep argument-dependent permission errors retryable, isolate terminal delegated-agent failures from parent turns, and alert on stale delegated tasks.
- 4af4f69: A production server build now refuses to run on local PGlite: `node .output/server/index.mjs`, `agent-native start`, and Docker need `DATABASE_URL` set to Postgres, just like a hosted function. For local development, use `pnpm dev`, which still runs on PGlite. Netlify, Vercel, and Lambda invocations are now detected without `NODE_ENV=production`, so a fresh Netlify site with no `DATABASE_URL` refuses sign-up with `HostedRuntimeLocalDatabaseError` instead of a PGlite install error; `netlify dev` and `vercel dev` still count as local. Instead of exiting at boot, a Node or Docker server without a database now skips its boot migrations with the same message and stays up. On every host, while a deploy is missing a setting that sign-in needs, the server answers every sign-in page, including an app's own `loginHtml`, with an uncached 503 setup page that names each one: `DATABASE_URL`, and `BETTER_AUTH_SECRET`, or `A2A_SECRET` in a workspace, where it also derives the auth secret. A workspace missing only `A2A_SECRET` still signs in, and the in-app notice names it. Apps with a custom `getSession` keep their own sign-in page. A sign-up or sign-in refused for a missing setting now says so instead of showing a generic failure. The `/_agent-native/ping?configuration=1` probe reports these from the same checks the refusals use, so it also recognizes app-prefixed database URLs and the workspace-derived auth secret. A hosted function or production server build now requires its auth secret even when `NODE_ENV` is `test` or `development`, matching the database refusal. The async A2A processor now decides from the same host markers, so a started production server build or a hosted function without `NODE_ENV` counts as production too, so a bare `node .output/server/index.mjs` or Docker server without `NODE_ENV` answers 503 until `A2A_SECRET` is set instead of accepting unsigned tasks, and the configuration probe names `A2A_SECRET` exactly when that happens. `netlify dev`, `netlify serve`, `vercel dev`, and `sam local` (`AWS_SAM_LOCAL=true`) count as local for the database, auth secret, and A2A checks, even with `NODE_ENV=production`.
- 1fd5c7a: Restore the searchable Dispatch app directory and localize its action labels.
- f12a2de: Export `NarrowContainerProvider` and `useInNarrowContainer` from
  `@agent-native/core/blocks`. Width-sensitive blocks (today `diff`) already
  choose a container-appropriate default inside `tabs` and `columns`; apps that
  render a borrowed block in their own narrow column — such as a Plan edition
  story — can now opt into the same behaviour instead of getting a split diff
  crushed into a half-width box.
- 7220a4d: Keep development hosting markers on the local runtime path.
- 19256a9: Refresh the retry cooldown after repeated automation identity failures so blocked jobs do not starve later scheduled jobs.
- 56d047a: De-duplicate Settings and Team button wrappers into shared PrimitiveButton and apply ghost hover resets conditionally so solid primary buttons preserve text-primary-foreground on hover.
- f2f6f43: Keep fresh triggers eligible while bounded stale Mail expiry leaves a backlog.
- 4a681b7: Let `ffmpeg-static` run its install script in generated projects, so the binary is actually downloaded and the deploy's ffmpeg bundling has something to copy. Also stop the workspace YAML merge from skipping an entry because its name appears in a different section.
- 023ee9b: Keep home chat visible while provider readiness is checked.
- 4969087: Add `callAgent` to `IntegrationsPluginOptions`. It defaults to `true`; set it to `false` to leave `call-agent` out of messaging turns, which matches what agent-chat's `workspaceApps` tool group already allows on the web. `call-agent` is in `DEFAULT_INITIAL_TOOL_NAMES`, so it is on every first request even when it is not in `initialToolNames`. A deployment that shares no A2A secret with the first-party apps therefore had messaging turns calling `analytics` or `content` and getting back `401 Invalid or expired A2A token`, when the app's own connection had the answer.
- 2197b46: Add `initialToolNames` to `IntegrationsPluginOptions`. Messaging turns sent every action the app passed in on their first request; an app with a large action surface can now name the tools to load up front, as it already does for agent-chat, and the rest stay discoverable through `tool-search`. Unset, the behaviour is unchanged.
- a8ec661: Load LaunchDarkly evaluation only when its action runs so unrelated app cold starts do not load the server SDK.
- 0a86389: First-run onboarding extensions can run before or after provider setup, contribute their steps to progress, and wait for completion before leaving. Manual setup skips capabilities already satisfied by sign-in, including Mail's Gmail connection.
- a826bbe: Align Mail's startup skeleton with its current inbox layout.
- 83f709e: Enforce recurring sweep deadlines, cancel abandoned Mail work, and stop notification fanout after a sweep aborts.
- df7e3ce: Keep stale mail events out of trigger selection when a sweep cannot check expiry.
- 3f9c125: Keep stale trigger expiry and terminal writes inside the background sweep budget.
- Release all public npm packages with a patch version bump.
- 5430f9c: Connecting an MCP client now gives an account without an organization its default one, so the connection is scoped to it. The consent page no longer offers Personal to people who belong to an organization.
- b8845eb: Scope MCP configuration and connections to the authenticated user and organization, and keep anonymous sessions out of MCP.
- 0ea21e5: Fix blank local visual-edit screens: the design bridge now adds the preview token to multi-line `import { … } from` clauses, such as Vite's pre-bundled dependency chunks.
- 61770e5: Route serverless database requests through Neon pooling, cap function pools at one connection, and record observed per-request query counts.
- ebf5f34: Avoid loading unrelated settings when enumerating MCP and scoped settings.
- 9c186fc: Add localized labels for trace eval promotion.
- c86c6fa: Read the session once per page load and lower the per-request auth cost. The session bootstrap, analytics, `useSession`, and the beta-lane probe now share one signed-in answer, and a focus or visibility change inside that 30-second lifetime re-reads it when it expires if the tab is still focused. The identity-rekey probe and the `active-org-id` preference are cached per process for 15 seconds and dropped on writes; the preference is also keyed by an httpOnly org-selection cookie that every org change made by the caller and every new session rotates, so that browser reads its current org on every instance. The legacy cookie path reads its user row once. Storage secrets are fetched in one batch, `file-upload/status` detects each provider once, and the onboarding summary is shared across the components that show it and, like the upload status, waits until startup reads have finished.
- 15d1110: Export and import a portable text resource pack (secrets redacted).
- 369632b: Promote a completed production trace into a CI eval case.
- b6ce4c6: Keep AgentKit approval continuation output in its canonical chat message instead of folding it into the server placeholder.
- 47985fe: Export the shared agent-engine readiness check for client-side submit preflights.
- c65d6a8: Limit cross-app discovery and delegation to requests that need peer-owned data or capabilities.
- f25679f: Load the built-in model catalog when a visible `AssistantChat` picker has no host-provided catalog.
- cfedd43: Ignore global sidebar events and preference updates while the Agent sidebar is disabled.
- 7032734: Clarify optional reply text in Observability eval promotion.
- cae86e4: Skip schema catalog probes and release-owned runtime migrations during hosted function requests, even when NODE_ENV is unset.
- 7342b95: Keep sign-in working inside Builder preview iframes: session, embed, and UI-capability cookies (and Better Auth's session cookie) now use `SameSite=None; Secure; Partitioned` when a dev server is served through Builder's HTTPS preview tunnel, and HTTPS detection lives in one shared helper.
- fa62fdf: Improve provider setup controls, status retry backoff, and suggestion contrast.
- 9071b38: Let command menu items take a stable `value`, so keyboard selection survives an item's text changing while it is shown.
- 7161ec2: Keep AgentKit runs active while a server-driven continuation starts.
- d2ba564: Keep agents from repeating completed mutations, stale reads, disabled features, or oversized discovery searches, and let them summarize cleanly when a loop is stopped.
- b8845eb: Scope ownable reads and writes to their authorized user, organization, or share.
- 9e35bba: Add core observability labels for promoting traces into evals.
- b8845eb: Bound automation trigger claims to the scoped FIFO head.
- 5430f9c: Switching organizations without an organization no longer leaves the account outside its organization; the request now keeps the current one.
- 58fe222: Expose the existing per-user Jev credential lookup to server actions so template features can use a saved key without a separate configuration path.
- 0e8e6f8: Clarify the required-text prompt when promoting trace evaluations.
- 734137b: Persist notification channel and sent-event completion so idempotent sweep retries do not replay deliveries.
- 4dae8b5: Preserve chat attachments while keeping pending selection tab-scoped and non-blocking.
- 92020c0: Let apps replace the markup and copy of framework emails with `overrideTransactionalEmail(id, render)`, returning HTML or a React element from typed props. This covers verify signup, reset password, magic link, both email-change emails, organization invites, Builder credit limit, and the resource-shared notification. The resource-shared notification is now in the transactional email catalog as `core.resource-shared`. Catalog definitions accept an optional `previewAsync`, and the new `renderTransactionalEmailPreviewAsync` renders it so overridden framework emails preview with the app's design. `preview` and `renderTransactionalEmailPreview` keep their synchronous contracts.
- 09b3645: Link the visual-edit skill to its worked usage guide.
- 8d5f335: Run the esbuild JavaScript launcher through Node so production builds work on Windows.
- 90048ab: New workspaces skip the 24-hour install delay for every `@agent-native` package, so a same-day framework publish no longer blocks `pnpm install`.
- Updated dependencies [f2e8ffe]
- Updated dependencies [023ee9b]
- Updated dependencies [47985fe]
- Updated dependencies
- Updated dependencies [82ad87c]
- Updated dependencies [57e0a0f]
- Updated dependencies [fa62fdf]
- Updated dependencies [82ad87c]
  - @agent-native/agentkit@0.5.1
  - @agent-native/toolkit@0.23.1
  - @agent-native/recap-cli@0.5.49

## 0.196.0

### Minor Changes

- a20f0b4: Add the redesigned Settings shell behind the `settings-redesign` feature flag: a page registry (`defineSettingsPage`, `registerSettingsPages`, `SETTINGS_PAGE_IDS`), Account, Connections, Agent, Organization, and app groups with role-gated pages, search, a sticky header, and a mobile drawer. `SettingsTabsPage` waits for the flag behind a layout-matching skeleton and bridges today's props and tabs into the new pages, so templates keep working unchanged. Also adds `useFeatureFlagState`, which tells a flag that is still loading apart from one that evaluated off.
- a20f0b4: Settings links keep working in the redesigned Settings (`settings-redesign` flag). One redirect table (`@agent-native/core/navigation`) maps today's tab ids, nested ids, section hashes, `#secrets:KEY`, `?section=`, and `agent-panel:open-settings` sections onto the new pages, and the shell rewrites a legacy URL to the page's own path while keeping its query. `buildSettingsRoute(page, sub?)` builds page routes (the old `a:b:c` form and base-path argument still work), `buildSettingsEntryRoute` is exported, and today's Settings opens the closest tab for a new page id. Search indexes translated rows from core's sections, flashes the row it opens, and hides owner and admin pages from members. The shell records the open page in the tab-scoped `settings-view` application state, the agent sees it as `settingsPage` in `<current-url>`, and a new `open-settings-page` tool opens any page. With the flag on, `/extensions` opens the app's Extensions page (or its General page when it has none), Mail's `/team` opens Members, and `/settings/integrations/secrets/KEY` opens API keys on that key. `buildSettingsRoute` keeps a secret key's case (`integrations:secrets:OPENAI_API_KEY` is `/settings/integrations/secrets/OPENAI_API_KEY`), so the Voice section's key links open that key with the flag on or off. With the flag on or off, a settings request dispatched with only a hash (run recovery's agent limits, the composer's model link) opens that section instead of the Agent overview.
- a20f0b4: Turn `OrgSwitcher` into an account menu (also exported as `AccountMenu`). The button shows the signed-in person's photo, name, and current organization. The menu lists organizations, invitations, domain matches, and Create organization, then Settings (with the `⌘,` hint), Usage, a "Get apps and extensions" drill-in when `utilityLinks` are passed, and Log out. Invite member, Organization settings, Profile, and the Tools header leave the menu, and Log out leaves Settings › Account. `settingsPath` and `profilePath` are deprecated and ignored.
- a20f0b4: Cmd+, (Ctrl+, off macOS) opens Settings from any page, including inside inputs, and every command menu has a Settings command showing the shortcut. The agent panel's options menu links to Settings > Integrations. New exports from `@agent-native/core/client/navigation`: `useSettingsShortcut`, `SettingsShortcut`, `openSettingsPage`, `isSettingsShortcutEvent`, `isSettingsRoutePath`, `settingsPagePath`, and `OPEN_SETTINGS_PAGE_EVENT`.
- a20f0b4: Provider keys are now checked by asking the provider which models they reach. Add the `check-provider-key` action (`{ provider, key?, baseUrl?, scope? }`) and the `fetchProviderModels` client helper that calls it, for OpenRouter, Ollama, Anthropic, OpenAI and OpenAI-compatible gateways, Google Gemini, Groq, Mistral, and Cohere. A failed check returns `ok: false` with a `code` (`rejected`, `wrong-provider`, `missing-key`, `invalid-endpoint`, `unreachable`, `provider-error`) and a reason such as "This looks like an Anthropic key." or "Groq keys start with gsk\_.". A key with another provider's prefix is refused before it is sent anywhere. A saved key is only checked against its saved endpoint (`baseUrl` without `key` is a 400), and checking the organization's key (`scope: "org"`) is for owners and admins (403 otherwise).

  Saving a provider key through `/_agent-native/agent-engine/api-key` now runs the same check for every provider, not only OpenRouter, and refuses a rejected key (400) or one it couldn't verify (502), with the `code` in the response.

  A key its provider rejected during a chat now shows as rejected instead of silently being skipped: `GET /_agent-native/secrets` reports `status: "invalid"` with `rejectedAt`, and `manage-agent-engine` `list` reports `credentialRejected` and `credentialRejectedAt`, until a call with the key succeeds or it is replaced.

- a20f0b4: Add "Restrict personal API keys", an organization setting owners and admins change with the new `manage-provider-key-policy` action. While it is on, members' own model provider keys and personal Builder.io connection are skipped by every credential resolver (their chats use organization providers), members can't save new personal provider keys or connect a personal Builder.io account, and a chat with no usable key says "Owners and admins restricted personal API keys." Owners and admins keep their own keys, nothing is deleted, and turning it off restores members' keys. Reading the setting as an owner or admin lists each affected member and the providers that stop, and every change is audited.
- a20f0b4: Builder.io connections are now explicit: the organization's and a member's personal connection. Builder status reports `grants` (OAuth grants and stored key pairs, told apart by `kind`), `effective`, and `canConnect`; `/builder/connect?scope=org|personal` and `/builder/disconnect` with `{ scope }` act on one connection, with owner/admin enforced for the organization's. `useBuilderConnectFlow` exposes the new fields and `start({ scope })`, and `BuilderConnectionMenu` and `BuilderConnectCard` take a `scope`, so a member riding the organization's connection no longer sees a Reconnect that would shadow it.
- a20f0b4: Each model provider now keeps the models its owner checked, and only checked models appear in the chat model picker and the default-model select. A selection is stored at the same scope as the provider's key: a member's personal key uses their own selection, and the organization's selection belongs to owners and admins. With nothing checked, a provider shows its recommended models as before.
  - New actions: `get-provider-models` (read the selection per provider and scope, with the recommended models) and `manage-provider-models` (`set` or `reset`; `scope: "org"` needs an owner or admin and is refused with 403 otherwise). Organization changes are recorded in the organization audit trail.
  - `manage-agent-engine` `list` reports each engine's `supportedModels` as the models the picker offers, plus `recommendedModels` and `modelSelection` (`default`, `selected`, or `unreadable`). `/_agent-native/agent-model-defaults` offers the organization's checked models.
  - Connecting Builder.io no longer hides other providers' models: providers with their own key show next to the Builder.io models. Builder.io model groups are labeled with a "· Builder.io" suffix ("OpenAI · Builder.io") so they read apart from a group on the provider's own key. Groq, Mistral, and Cohere show once they have a key, and Ollama shows once its models are checked.
  - A chat already on an unchecked model keeps running on it. When nothing picked a model and the engine's default is unchecked, chats use the first checked model.
  - `MultiTabAssistantChat` builds its model list with the same loader as `useChatModels`, so it now also swaps in Ollama's installed models.

- a20f0b4: With the `settings-redesign` flag on, Settings › Model shows Organization providers (the organization's Builder.io connection and keys), Personal providers (a member's own Builder.io connection and keys, and the ChatGPT subscription while its lab is on), and Organization settings (Default model, Restrict personal API keys with a confirm that lists affected members, and Max iterations). Members see organization providers, the default model, and max iterations read-only. A key its provider rejected shows in red with Replace key, and a member's personal key reads "Not used while personal API keys are restricted." with Remove while the restriction is on.
  - New `ProviderDialog` (from `@agent-native/core/client/settings`) is the one writer for a provider key, with `add`, `manage`, and `add-from-service` modes: it checks a pasted key (or Ollama endpoint) by listing the models it reaches, lists them as checkboxes, takes an optional OpenAI endpoint URL, sets who can use the key, and removes a provider after a confirm that lists what stops. Chat recovery and Clips' AI setup open it with the flag on. `AgentProviderSetupForm` is deprecated and keeps working for one release.
  - New read-only action `list-model-providers`: each provider's organization and personal key (masked; members see only that an organization key exists), its endpoint, when its provider rejected it, whether personal API keys are restricted for the caller, and the stored default model.
  - Settings search finds the Model page's rows (Default model, Max iterations, Restrict personal API keys, the provider groups, and each provider by name). Run recovery's Settings link opens Max iterations by its section instead of setting the URL hash.
  - `list-model-providers` also reads legacy workspace rows the credential resolver uses (the organization's `workspace` row, and the caller's pre-organization solo row), marked `legacyWorkspaceRow`, so a key that powers chats never lists as absent. Removing a provider through `DELETE /_agent-native/agent-engine/api-key` deletes the matching legacy row too, so a removed key stops working.
  - The Add provider dialog offers a provider whose key was rejected as Replace key at that key's scope, so chat recovery can replace a rejected personal or organization key. With nothing new to add, it offers the saved keys as explicit replaces instead of silently overwriting one.
  - On the Model page, model counts and the Default model show placeholders while models load, and a failed read shows "Couldn't load this setting." with Try again instead of reading as no models. Background agents and rows a template adds to the Agent overview (`agentAdditionalContent`) stay on the Model page until their own pages land.

- a20f0b4: With the `settings-redesign` flag on, Settings › Agent › Instructions, Memory, Skills, and Files list resources in Personal, {Org name}, and From Dispatch groups (Memory adds a Learnings group instead of From Dispatch). The organization group is read only for members, and From Dispatch is read only with an All apps chip and an Open Dispatch link in workspace apps. Instructions adds your personal AGENTS.md from a dialog, Memory adds a memory or a learning, Skills has an Add skill menu (Describe it to the agent, Upload a skill file), and Files has an Add file menu (Upload file, Create file); owners and admins get the same add menu on the organization group. Each row has Open, Download for text files, and Remove behind a confirm dialog. `ResourcesPanel` takes `settingsGroups` and `openResourceRef` for these pages. With the flag on or off, resource trees refetch after agent writes, so a memory or skill the agent saves appears without a reload, and a member opening an organization resource gets the read-only editor.
- a20f0b4: With the `settings-redesign` flag on, Settings › Agent › Sub-agents lists every agent the main agent can delegate to, each once: {Org} apps (first-party and workspace apps with their reachability and URL), External agents, and Custom agents. Owners and admins get a Connect agent directory dialog (Microsoft Foundry, Gemini Enterprise, Anthropic Managed Agents, or any A2A agent by URL, plus a Global A2A Registry link) and an Edit or Remove menu on each agent; members see the list read only and can add personal custom agents by describing them to the agent or writing them. `?connect=` deep links and legacy Connected agents, Agent directory, and Remote agents links open this page. `AgentsSection.tsx` now exports `useRemoteAgents`, `AgentAddForm`, `AgentEditForm`, and `readAgentConnectRequest`. With the flag on or off, the connected agents list refetches after agent writes and says when it could not load instead of showing an empty list, and a peer's register-back link opens its Connected agents list.
- a20f0b4: Registered and ad-hoc secrets now report `usedFor` (what each key powers, per app and feature) and `managedBy` (the Settings page that owns a key). Add the `preview-secret-removal` action to preview what stops or switches when a key is removed, including model picker and default model effects. Deleting a managed key (Builder.io credentials, S3 storage fields, channel tokens, calendar tokens) from the secrets routes now returns 409 naming its owner unless the owner surface passes `?managedBy=<id>`.

  API keys now shows managed keys read-only with their owner, and each channel under Integrations can remove its stored credentials.

- a20f0b4: With the `settings-redesign` flag on, Settings › API keys shows Your keys (each "{mask} · Used by {feature}"), Organization keys for owners and admins, and Managed by integrations (collapsed behind "Show N keys"; read-only, each linking to the page that owns it, with calendar tokens only while Meetings is on). A model provider key's Manage opens the provider dialog; other keys offer Test, Replace value, and Delete key. Add key takes a name, value, and who can use it (members are locked to Just me). Delete key lists what stops, per app and feature, before it deletes.
  - New read-only action `list-api-keys`: every saved key the credential resolver can use for the caller, including legacy `solo:<email>` and organization `workspace` rows, with its mask, what uses it, its model provider, its owner page when another page manages it, and whether the caller can replace, delete, or test it. Members never see organization keys, and managed organization keys list without a mask. It also lists registered keys nobody has saved yet.
  - New action `delete-api-key { name, scope, storedScope }` deletes exactly one listed row. It refuses managed and Vault-synced keys, needs an owner or admin for organization keys, is audited, and fails with 404 when nothing was removed.
  - New client helpers `saveApiKeyValue` and `testSavedApiKey` wrap the secrets routes, so key values never pass through an action.
  - Automation webhook signing secrets (`automation-webhook:*`) are now managed by Automations, so API keys lists them read-only and the secrets delete routes refuse them. The storage manager's route is now `infra`, the Infrastructure page id.
  - The voice input settings link to a missing key opens Settings › API keys instead of Integrations. A model provider key (Gemini, OpenAI, Groq) opens the provider dialog for that provider; any other key opens Add key with its name.

- a20f0b4: With the `settings-redesign` flag on, Settings › Integrations shows Builder.io first (under Recommended until it's connected, then under Connected), connected MCP servers, and the catalog by category with four tools each and "See more". Messaging channels and the Email row are no longer on this page. Builder.io has its own page at `/settings/integrations/builder` with the organization and personal connections, what Builder.io powers, and a disconnect confirmation that lists what stops working, including whether the default model switches to another provider or chats stop. Settings search finds every catalog tool and Builder.io. The legacy Integrations panel no longer keeps the Recommended badge on Builder.io once it's connected. New `manage-builder-connection` action: the agent and the page read the organization and personal Builder.io connections and the default model's dependence on Builder.io, and disconnect either one, with the organization connection limited to owners and admins on the server.
- a20f0b4: Add the {App} › Channels page to the redesigned Settings (behind the `settings-redesign` flag): Slack, Google Docs, Telegram, WhatsApp, Discord, Microsoft Teams, and Email, each with its state, a page with the adapter's own required variables, the webhook URL to copy, and setup that only owners and admins can run. Owners and admins save, replace, and remove a channel's credentials there in any app, stored as the organization's workspace secrets, so a template no longer has to declare channel keys. New core actions `list-messaging-channels` and `manage-messaging-channel` (`save-credentials`, `enable`, `disable`, `remove-credentials`, `register-webhook`) back the page, so the agent can set up and switch channels too; the `/integrations/:platform/enable|disable|setup` routes share the same operations. `EnvKeyConfig` gains `deploymentOnly` for keys the runtime reads only from the environment, which Google Docs' service account key sets. Google Docs joins the channel catalog. Apps can add their own settings to a channel's page with `registerChannelSettingsExtensions`, and Clips shows its Slack link previews there. The old Integrations panel now lists the variables each adapter reports instead of a hardcoded set, which listed the wrong WhatsApp keys and missed Telegram's webhook secret. Dispatch's Messaging page uses the shared channel helpers from core.
- a20f0b4: Owners and admins can pick the provider for Voice input, Image generation, and Embeddings with the new `manage-service-providers` action (org setting `service-providers`). Batch voice transcription tries the organization's choice first when the user's own provider is auto, then the usual Builder.io, Gemini, Groq, OpenAI order. Embeddings no longer turn off when several providers are available: `defaultEmbeddingFamily` uses the organization's choice, or Builder.io, then Gemini, Cohere, and Voyage, and `resolveDefaultEmbeddingFamily()` applies it for the current request. `/_agent-native/voice-providers/status` reports the choice as `orgProvider`.
- a20f0b4: Add one S3-compatible file storage form (`StorageSettingsForm`) used by Settings, the onboarding checklist, and templates, backed by the new `get-file-storage` and `manage-file-storage` actions. Saving and clearing storage now requires an organization owner or admin on the server, and Clear credentials asks for confirmation before it deletes every saved storage key. Onboarding steps can declare a `kind: "file-storage"` method, and upload providers that serve files without a public URL set `publicBaseUrlOptional: true`.
- a20f0b4: With the `settings-redesign` flag on, Settings › Organization › Infrastructure is a real page for owners and admins: Builder.io setup, the services and who powers each (AI model, file storage, Voice input, Image generation, Embeddings, and the Builder.io-only services), and the read-only environment (database, hosting and every app's address, required variables). Choosing a service's provider updates its row before the server answers and rolls back on failure. The new `get-infrastructure-status` action (owners and admins, `orgAdministration` group) reports the database provider and host, the hosting platform and app addresses, which deploy variables are set (never their values), and the app profile's Required/Recommended tags; `resolveDeployPlatform()` and `getInfrastructureStatus()` are exported from `@agent-native/core/server`. Background agents move from the bridged Model page to Infrastructure's Services list.
- a20f0b4: Audit log: organization owners and admins can read their organization's settings and admin trail. A new `admins` visibility makes an event readable by the org's owners and admins (and its owner), never by other members; `private` events stay with their owner, admins included. `list-audit-events` and `export-audit-events` take `scope: "organization"` (owners and admins only, 403 otherwise) plus `app`, `beforeMs`, and `offset` filters, and `list-audit-events` returns `hasMore` and `nextOffset`. Every event now records the app that wrote it in a new nullable `app` column. A thrown 401 or 403 is recorded as a `denied` attempt instead of an `error`. Default model changes, app member and permission roles, workspace app access, and file storage are now `admins` events (they were `org` events every member could read), and org member role changes and Builder.io connect and disconnect are now recorded (org-scoped connections as `admins` events, personal ones as `private`). New helpers `orgAdminAudit` and `recordOrgAdminAuditEvent` in `@agent-native/core/audit` record other settings changes the same way.
- a20f0b4: Settings gets an Audit log page for organization owners and admins, behind the `settings-redesign` flag. It lists the organization's settings and admin changes newest first, filters by time range and app, shows the Agent as the actor when the agent made the change, marks refused attempts, pages with "Show N more", and opens each event's details. `list-audit-events` accepts `includeApps: true` to also return the app ids with events in the scope.
- a20f0b4: `get-usage-metrics` now covers every app by default and takes an `app` filter (`"all"`, `"current"`, or an app key). Results add a per-app breakdown (`byApp`) that sums to the totals, the apps with usage (`apps`), `appScope`, and `currentAppKey`. The deprecated `appId` parameter still filters to one app, and today's Usage settings tab still shows the current app.
- a20f0b4: Add the redesigned Settings › Usage page behind the `settings-redesign` flag: Overview and Activity tabs, range, app, and Everyone / Just you filters, metric tiles, a usage history chart by feature, app, or model, top chats, top people, your alerts with an edit dialog, and tool and model call charts. Amounts read as Builder.io credits when the agent runs on Builder.io and as estimated dollars otherwise. `get-usage-metrics` now also returns `dailyBy` (the daily history split by feature, app, model, and surface), `byUser`, `topChats`, and `toolCalls`.
- a20f0b4: Add the Organization General, Members, Authentication, and Apps pages to the redesigned Settings (behind the `settings-redesign` flag), exported as `OrgGeneralPage`, `OrgMembersPage` (takes `appRoles`), `OrgAuthenticationPage`, and `OrgAppsPage` from `@agent-native/core/client/org`. `GET /_agent-native/org/me` now returns `signInMethods` (email and password, Google, GitHub) to owners and admins, and the new `list-sign-in-methods` action gives the agent the same view.

  Permission change: the cross-app (A2A) secret is now owner-only on the server. Admins get a 403 from reveal, set, and sync, and `org/me` omits `a2aSecretSet` for them, matching the UI. `canManageOrgDomain` now allows admins, matching the server, which already let admins set email domain auto-join. New `canManageOrgA2ASecret` helper. The legacy `auth` settings section now opens Organization › Authentication.

- a20f0b4: Split Account into Profile, Preferences, and Security pages behind the `settings-redesign` flag. Profile has the photo, an inline name field, and a Change email dialog; Preferences has Interface language, Timezone, and the Voice transcription picker (moved off the Agent page); Security has Add or Change password and two-factor dialogs plus separate Request a copy and Request deletion rows. Every row has a search entry. `AccountSettingsCard` keeps working for the old Settings and now shares the pages' request logic. The compact voice picker now reports a failed read or save instead of showing Batch as the saved choice.
- a20f0b4: Build the app's group in the redesigned Settings (behind `settings-redesign`): a General page with Agent › Default model (owners and admins change it, members see it read-only), the app's own groups, and This browser › Demo mode, with app areas as tabs; Notifications when the app passes it; Automations with the viewer's real role, a member footnote, and New automation in the header; MCP server with an about line and an Integrations footnote; Creative context and What's new with header chips; and Labs as one group named after the app. `SettingsTabsPage` gains `generalGroups`, `appAreas`, `notifications`, `notificationsSearchEntries`, and `mcpAbout`, which also render as today's tabs with the flag off. Labs now show each lab's `defaultEnabled` while loading and when `get-labs` fails (with an error line), and hide labs the server didn't register; `useLab` and `useLabState` accept a lab definition to use its default until the server answers. Flag-off Settings' Automations tab now shows members "You can manage automations you created." The `agent-model-defaults` route reports the organization's default as `orgDefault`.
- a20f0b4: First-run "Choose your setup" and Settings › Organization › Infrastructure now read one list of shared services, `WORKSPACE_SERVICES` (exported from `@agent-native/core/onboarding`): AI model, file uploads and storage, Voice input, Image generation, Embeddings, and the Builder.io-only Design system intelligence, Background agents, and Browser automation. App profiles tag each of these capabilities with its `service` id (and `builderOnly` for the Builder.io-only ones), Infrastructure's Required/Recommended tags come from those ids, and the first-run Builder.io card lists them from the profile instead of a fixed list, so "Connected agents" and "Hosting and deployment", which Builder.io doesn't provide, are gone and Assets' Video generation shows as Builder.io-powered. The Email delivery onboarding step no longer saves `RESEND_API_KEY` or `SENDGRID_API_KEY`: it explains the host variables, and it's hidden when the deployment already provides email. With the `settings-redesign` flag on, "Skip and configure manually" opens Agent › Model for everyone, where the no-provider empty state adds a provider key in one click.
- 108074a: Standardize full-page AgentKit chat homes and restore the Dispatch workspace app launcher.
- 56a0c5b: Export a reusable Builder credit notice so sidebars can place it above their footer divider.

### Patch Changes

- 80a16c4: Show delegated task progress as compact chat cards.
- a20f0b4: Deleting a provider key from Settings › API keys no longer removes a Vault-synced or managed endpoint or older key name saved beside it, so the provider keeps working until Vault syncs again.
- 490b16a: Preserve assistant text in order with tool calls and results when resuming an approved chat action.
- c636eb2: Keep the active chat tab visible in the tab strip.
- 65fd4ed: Notify users when a Builder credits-limit error stops a run and surface live credit exhaustion beside the organization switcher.
- 80a16c4: Show Mail rule changes with the filter icon and render successful automation changes as focused chat cards.
- d898975: Restore hosted app signup pages with app descriptions and inline Learn more links.
- e4c71b1: Show automation failure reasons, classify missing MCP tools, and email owners once per failure streak with one-click unsubscribe.
- e1ef371: Improve light-mode auth form contrast and hide the redundant manual cross-app sign-in button on canonical hosted apps.
- 7af9d3f: Refine AgentKit activity labels, approval details, and shared action cards.
- a20f0b4: Owners and admins who activate a new Builder.io account now connect it for the organization, matching how they connect an existing account. Members still activate personally.
- 8a9a428: Use Builder's active quota to report credit exhaustion and identify its daily or monthly period.
- a20f0b4: Owners and admins run on their organization's Builder.io connection first, whether it's an OAuth grant or a key pair, so a personal connection kept from before a promotion no longer shadows it. Their own connection stays the fallback when the organization has none.
- a20f0b4: The Builder.io OAuth callback decides where a connection is saved from the connector's current role in the organization the flow started in, so a promotion, demotion, restriction change, or organization switch during sign-in can't leave a personal grant that shadows the organization's connection or skips the personal API key restriction. The personal API key restriction view reads every member's Builder.io grant in a few batched queries instead of one per member.
- 6175ad8: Keep MCP-only actions available on external MCP routes.
- a20f0b4: In dev, a connection reset from a server-side socket now returns an error response and is logged, instead of closing the browser's request with an empty response.
- a20f0b4: In Vite dev, framework responses close their connection to Nitro's worker, so a burst of requests no longer fails with `read ECONNRESET` when the worker drops idle keep-alive sockets.
- 65fd4ed: Persist event automation deliveries in a FIFO queue with bounded retries and a terminal failure state; expose an awaited event bus API for durable acceptance.
- 7c22552: Export `emailQuote` from `@agent-native/core/server` so templates can quote user-authored notes in notification emails.
- a20f0b4: Previewing first-run onboarding with `?onboarding=preview` now ends when "Skip and configure manually" opens Settings, so the preview no longer covers the Settings page it opened.
- 80a16c4: Show successful preference and appearance updates as compact chat cards.
- a20f0b4: Return the JSON error from framework routes that fail after reading the request body instead of leaving the client waiting, and stop voice transcription from cancelling its provider call once the audio upload has been read.
- a20f0b4: Owners and admins can invite members when email isn't configured. The invite dialog says invites won't be emailed, and the confirmation says the invite was saved unless the server reports the email went out. `canInviteOrgMembers(role)` now checks only the role; drop any second `emailConfigured` argument.
- Release all public npm packages with a patch version bump.
- e7685e8: Clarify the Builder monthly credit limit label.
- a20f0b4: Fix member offboarding and email-change rekey on migrated app databases. Apps declare their own identity columns with `registerIdentityColumns()` from `@agent-native/core/org`, share tables made by `createSharesTable()` are recognized by shape, Better Auth sessions keyed by `user_id` are revoked, and org member routes log the underlying failure instead of discarding it.
- a20f0b4: Removing a member lets you hand their data to anyone in the organization through a searchable picker, not only people on the loaded page, and member search drops the previous query's results as soon as you type. The invite form sends every valid address when one row is malformed, and flags that row inline instead of blocking the submit. Invites with no app role picked no longer send an app id the server rejects.
- e783ff4: Preserve display-only attachment markers when chat submissions use serialized attachment metadata.
- c26c809: Keep first-run onboarding in control until its startup screen is ready.
- a20f0b4: Email changes and member offboarding now also rewrite `author_email` on Content suggestion proposals and their creation records, instead of refusing to run because those columns had no identity policy.
- c786d97: Remove the Personal choice from the account menu and resolve accounts that picked it back to their organization, so connecting Builder.io works again.
- 80a16c4: Show successful share and visibility changes as compact chat cards.
- a20f0b4: Route warmup no longer prefetches `.data` for paths the server answers itself (`/mcp`, `/.well-known`, `/api`, `/assets`, and the framework namespace), so links such as the MCP Connect page stop logging 404s.
- ddcd0b0: Make legacy session revocation authoritative across server instances and prevent caching authenticated session responses.
- a20f0b4: Settings' "Back to {App}" returns to the page you came from even when the agent panel is closed. The return path used to be recorded only while the panel was mounted.
- a20f0b4: Settings › Model and Settings › Infrastructure lead with Builder.io as the recommended setup. With no provider, the Model empty state offers Connect Builder.io as its primary action and Add provider as the secondary one, and the header returns to Add provider once a provider is set up. Infrastructure heads the page with a Recommended Builder.io row, and Builder.io-only services are marked "Builder.io only" with a Connect Builder.io action in place.
- a20f0b4: The scaffolded `agent-native-toolkit` skill now says Settings is not a sidebar item: it opens from the account menu and ⌘, (Ctrl+, elsewhere), and apps keep the `/settings` route.
- a20f0b4: Save model provider keys at the scope the caller picks. Members save personal keys instead of getting a 403, an owner's or admin's organization key no longer deletes their personal key for that provider, and removing a key takes the same `scope`.
- a20f0b4: Security: the default model (the `agent-engine` setting) is now stored per organization, and only organization owners and admins can change or clear it. Before, it was one row for the whole deployment that any signed-in user could change or delete. `manage-agent-engine` `set` refuses members with a 403 (`default_model_admin_required`), `/_agent-native/agent-engine/disconnect` requires owner or admin, and both record audit events (target type `agent-default-model`), including refused attempts. A signed-in user with no organization keeps their own default. The old deployment-wide row is still read as a fallback for one release, so existing deployments keep their default until each organization saves its own. Saving a provider key can now pick that provider as the default in the same request (`defaultModel` on `saveAgentEngineProviderSettings`), so Settings no longer needs a separate Apply step. `manage-agent-engine` `list` reports `canUpdateDefault` and `defaultSource`.
- a20f0b4: One Google Gemini key now powers chat models, voice input, embeddings, and image generation. Settings registers and writes `GOOGLE_GENERATIVE_AI_API_KEY`; keys saved under the older `GEMINI_API_KEY` name keep working everywhere, and removing the Gemini key removes it under both names. New `resolveGeminiApiKey()`, `resolveSecretWithAliases()`, and `readGeminiDeployCredentialEnv()` in `@agent-native/core/server`, and `GEMINI_API_KEY` / `secretKeyNames()` in `@agent-native/core/secrets`.

  An older `GEMINI_API_KEY` row saved at another scope, such as Brain's workspace key, now appears with the custom keys so owners and admins can remove it, and `DELETE /_agent-native/secrets/adhoc/:name` accepts `?scope=user|workspace` to remove the listed row rather than a same-named personal one.

- a20f0b4: Split `TeamPage` into reusable Organization sections (`OrgGeneralSection`, `MembersSection`, `GroupsSection`, `AuthenticationSection`, `AppsAccessSection`) exported from `@agent-native/core/client/org`. The Team page renders exactly as before.
- a20f0b4: In the redesigned Settings (behind `settings-redesign`), a link to today's tab for an app area, such as `/settings/alerts`, now opens that area on the app's General page (`/settings/app/alerts`) instead of falling back to Profile.
- a20f0b4: Export `ReadOnlySettingValue` from `@agent-native/core/client/settings`, so a template's own Settings rows can show members a value with a lock and a tooltip saying who can change it.
- a20f0b4: New apps scaffolded from the default template open the redesigned Settings full height when `settings-redesign` is on, without their own Back link, title, or language card (the shell has Back to {App}, and core Preferences owns the interface language), and gain a `settings.$.tsx` splat route so `/settings/<page>` links resolve. With the flag off the scaffold's Settings page is unchanged.
- a20f0b4: The scaffolded apps' agent-native-toolkit, context-awareness, and secrets skills describe the redesigned Settings: its page ids and groups, `buildSettingsRoute` links, the `settings-view` application state, and the `open-settings-page` tool.
- a20f0b4: Polish the redesigned Settings › Agent pages (Model, Instructions, Memory, Skills, Files, Sub-agents). Empty groups now show a guided empty state with the action that fills them, and Model starts a workspace with no provider at "Add a model provider" with Add provider and Connect Builder.io. Page, row, and group-heading actions use the toolkit button sizes and variants, rows share one trailing edge, and scope tags are outline badges. Dialogs submit with Enter, stay disabled until valid, show a spinner and a "Saving"-style label while working, and keep a failed save open with the server's message. The sub-agent connect and edit forms use labeled toolkit fields.
- a20f0b4: Settings polish follow-ups:
  - `@agent-native/core/client/settings` now exports `KeyValueDialog` (with `KeyValueDialogMode` and `KeyValueDialogProps`) and the `ApiKeyEntry` and `ApiKeysListing` types, so an app page can add or replace a key in place instead of sending people to Settings › API keys.
  - `NewKeyMenu` takes `size` (`xs`, `sm`, or `default`) and `variant` props and no longer restyles its trigger; `triggerClassName` is for layout only. The default is `xs` secondary, the group heading action size. The sub-agent dialog's credential picker uses the dialog control size, and the Dispatch Vault's New button uses `size="default"` instead of size classes.
  - The custom integration dialog shows "Connecting…" and "Testing…" beside the spinner while a connect or test runs.
  - Removed catalog keys that nothing reads anymore: `agentChat.settings.storage.missing`, `agentChat.settings.storage.missingPublicUrl`, `agentChat.settingsOrg.invite.close`, `agentChat.settingsShell.account.newEmailPlaceholder`, and `agentChat.settingsSubAgents.browseDirectory`.

- a20f0b4: Only the organization owner can invite admins: `POST /_agent-native/org/invitations` now refuses an admin's `role: "admin"` invite with a 403, and in the bulk shape lists each such entry under `failed`. A signed-in user with no organization reads `get-infrastructure-status` and sees Organization › Authentication, Apps, Infrastructure, and Audit log only on a single-tenant self-hosted deployment; `/_agent-native/org/me` reports this as `soloDeploymentAdmin`. `fetchProviderModels` now calls the `check-provider-key` action. The Invite members dialog, Email domain auto-join, Shared secret, and Workspace URL rows are localized, and the default scaffold's home page shows the account menu, which holds Log out.
- a20f0b4: With the `settings-redesign` flag on, each catalog integration opens its own Settings page at `/settings/integrations/<id>` instead of a full-screen dialog. The page keeps the Settings sidebar, shows "Integrations › {logo} {name}" in the header with its Connect, Add access token, or Set up action, and has the brand-tinted example prompts (clicking one asks the agent), what it does and what the agent can see, a callout when a provider or admin has to act first, and Connection and Information groups. Connecting stays on the page: OAuth opens in a popup, a token in a dialog, and provider setup in the connect dialog. Browser Back and the breadcrumb return to Integrations, a reload of the page works, and an unknown id shows a not-found state under the breadcrumb. Old Integrations links for a channel go to its Channels page. Channels rows and pages now show each service's brand logo, and channel pages gain the prompts hero, Developer and Category rows, and a copyable webhook URL; Slack's page is the app's Slack settings plus Agent in Slack, with Set up on its row. Builder.io's page shows its logo in the breadcrumb.
- a20f0b4: Settings search fields (the sidebar search, Integrations, Members, and the group people picker) and the MCP integration dialog use the toolkit `InputGroup` instead of hand-positioned icons. The MCP integration dialog now uses toolkit form controls with inline URL validation. What's new uses a secondary button to expand older updates, dialog close buttons are labeled Close, and the local-schedules notice wraps its environment variable on narrow screens.
- c9a1253: Suppress expected Vite import-analysis warnings when loading runtime Agent-Native configuration files.
- bb56060: Run background agent turns as the member who submitted the turn.
- 9199a7f: Standardize chat home suggestions and restore the compact Dispatch app grid.
- f10632d: Let expanded organization pickers fill sidebar footer space.
- 3ac7f50: Match signup Learn more link color to its description in dark and light themes.
- 355870c: Preserve retryable HTTP status on transient Google OAuth refresh failures.
- a20f0b4: Move the toolkit's Button, Switch, Select, and Input to shadcn new-york-v4 sizing. Buttons are 36px by default and 32px at `sm`, with new `xs`, `icon-xs`, `icon-sm`, and `icon-lg` sizes. `outline` is now the v4 bordered outline (`border bg-background shadow-xs`, with `bg-input/30` in dark mode) instead of an accent fill, and a new `outline-destructive` variant (outline with red text) marks destructive row actions; it maps to the design-system `danger` intent with `outline` emphasis. Switch is 32x18 with a `size` prop (`sm` is 24x14), SelectTrigger and Input take `size="sm" | "default"` (32px or 36px), Toggle is 36px (`sm` 32px), and TabsList is 36px. Alert sets `text-sm` on the root, so titles are 14px, and AlertDescription uses relaxed leading. Adds the shadcn `InputGroup` (`InputGroupAddon`, `InputGroupInput`, `InputGroupButton`, `InputGroupText`, `InputGroupTextarea`) for fields with icons or inline actions. Dispatch's local Button, Switch, Input, Tabs, Toggle, and AlertDialog now re-export the toolkit's, so its tabs and toggles follow the same heights and its confirm dialogs stack above toolkit dialogs. The Dispatch app search matches the 32px toolbar buttons beside it. Settings row, retry, and group-heading buttons use `outline` instead of `secondary`; dialog Cancel buttons stay `secondary`.
- 4b62043: Stop deduping `@tabler/icons-react` in app builds so the toolkit icon catalog resolves the Tabler version it was generated from, instead of failing with `MISSING_EXPORT` when the app installs a newer Tabler that renamed icons.
- a20f0b4: The integrations catalog and the custom integration dialog are translated into every built-in locale. The `mcpIntegrations` strings now load from the Core chat catalogs, like `contextXray`, instead of rendering English in every language.
- Updated dependencies [7af9d3f]
- Updated dependencies
- Updated dependencies [230c5f0]
- Updated dependencies [108074a]
- Updated dependencies [a20f0b4]
  - @agent-native/agentkit@0.5.0
  - @agent-native/recap-cli@0.5.48
  - @agent-native/toolkit@0.23.0

## 0.195.0

### Minor Changes

- 5c48dff: Render action changes as grouped, persistent in-chat cards.
- 01329c3: Add automatic personal memory recall and simple personalization settings.

### Patch Changes

- 55c9666: Expose provider logo identities for model selectors through the shared resource catalog.
- 880740b: Match attached Connect AI card spacing and stacking across chat surfaces.
- 8d96fa6: Include bounded action images in MCP tool results without exposing binary data in text or structured content.
- 247c699: Refine the Human Review rollup into a compact, divided list.
- 8f246ad: Allow budgeted action keepalive requests to use PUT as well as POST.
- 55c9666: Expose configured chat model groups and an opt-in explicit recovery state for unavailable stored model selections.
- 5c48dff: Queue approval edit prompts safely and keep saved Mail and Calendar action cards readable.
- 29969ab: Clarify agent summary controls and queued feedback in Human Review.
- 32ce77a: Improve Human Review search and clarify the summary regeneration action.
- Release all public npm packages with a patch version bump.
- aa8193d: Keep OAuth popups navigable from app pages and the MCP sign-in form. Framework pages now send `Cross-Origin-Opener-Policy: same-origin-allow-popups`, so a popup opened on the inert waiting page is no longer severed from its opener and left blank with an "allow popups" error. Validated embed-session responses keep `same-origin`.
- 55c9666: Document the approved inline background-conversation pattern for object-owned AI surfaces, share stable receipt identity across clients and scoped servers, and authorize explicit loading of the exact protected background thread without adding it to ordinary scoped history.
- 9fbf637: Include all grouped-run feedback in Human Review rollups.
- f261320: Keep provider setup retries compact so connected chat surfaces preserve balanced spacing.
- f47133b: Refine shared action cards for Calendar scheduling and Mail drafts.
- d1db66e: Preserve approved action arguments and failed tool-result status when resuming an in-app agent call.
- 9fbf637: Group recurring automation runs in Human Review by resource and search prompt and outcome text.
- 5b7f665: Add breathing room between the file-storage prompt and its connection options.
- 5c48dff: Keep completed action cards visible while related actions run and let users deny approvals without starting a revision prompt.
- Updated dependencies [880740b]
- Updated dependencies [55c9666]
- Updated dependencies [55c9666]
- Updated dependencies
  - @agent-native/toolkit@0.22.3
  - @agent-native/agentkit@0.4.1
  - @agent-native/recap-cli@0.5.47

## 0.194.0

### Minor Changes

- d462819: Move framework chat surfaces to AgentKit while preserving chat history, recovery, context, attachments, model selection, runs, and message actions. This removes the old assistant-ui transcript and stream owners, the `AssistantChat.createAdapter` prop, the public `AssistantMessageActionBar` export, and the adapter APIs `createAgentChatAdapter`, `createCodeAgentChatAdapter`, `createAgentChatRuntimeAdapter`, `codeAgentTranscriptEventsToContent`, and `codeAgentTranscriptHasPendingApproval`, plus their adapter-only options and event types. Use AgentKit `runtime` or `createTransport` for custom chat implementations.
- 21055c8: Add durable suggestion proposals with independently reviewable members and atomic decisions for an exact observed member set.

### Patch Changes

- 797b3e2: Commit one initial collaborative XmlFragment seed atomically and return the winning Yjs state to concurrent editors.
- 7ecd4d7: Bound API key settings reads so stalled requests show an error with a retry option.
- b863d1f: Use stable-ref router links in sidebar tooltips and menus.
- a902062: Isolate first-party auth sessions and clear lingering embed identities on logout.
- b0b63b4: Trace Undici in Node server builds so SSRF dispatchers load in deployed functions.
- 214d5f3: Give human-review votes and summary actions immediate, accessible feedback.
- fdb196d: Restore Chat's missing model provider recovery and attachment-preserving retry.
- e76947b: Return safe, source-specific Figma errors and preserve composer feedback for failed context operations.
- Release all public npm packages with a patch version bump.
- adc7497: Anchor storage setup to upload controls and keep it hidden until an upload is requested.
- 467eb06: Register a configured workspace app when its organization owner first opens it.
- fce2dc1: Keep organization app-access recovery controls available when a workspace app is disabled.
- b0760e2: Keep action widgets visible when transcript text is truncated, preserve full widget results through ledger recovery, add the missing release ledger columns, log framework request errors that escape Nitro's Vite middleware, and treat incoming read resets as client disconnects during development.
- adc7497: Show storage setup only after a user requests a file upload.
- b0760e2: Render action chat widgets in AgentKit history with their stored inputs and results. Let actions select successful calls and project the bounded result fields needed to restore each widget.
- 57d1d39: Show Human Review thread owners' email addresses and open linked designs in the editor.
- ed3801e: Remove nonessential source comments.
- 9ec2f7e: Include the workspace app id in Google OAuth state so the root callback relay can return to the initiating app.
- 8362ebb: Support app-shaped loading skeletons for built-in app layouts.
- a17945a: Recover interrupted write tool results before retrying side effects.
- a050521: Preserve queued resource uploads when checking storage availability fails.
- 77acfd8: Keep organization-scoped observability previews from resolving user credentials.
- e7b6fcc: Share a joined quick-copy control, People/Agents tabs, and agent destinations between Content and Clips.
- Updated dependencies [d462819]
- Updated dependencies [797b3e2]
- Updated dependencies [e76947b]
- Updated dependencies
- Updated dependencies [adc7497]
- Updated dependencies [797b3e2]
- Updated dependencies [ed3801e]
- Updated dependencies [e7b6fcc]
- Updated dependencies [e76947b]
- Updated dependencies [2397f94]
  - @agent-native/agentkit@0.4.0
  - @agent-native/toolkit@0.22.2
  - @agent-native/recap-cli@0.5.46

## 0.193.0

### Minor Changes

- 7e8a10a: Gate chat until an LLM provider is ready and show setup choices when file storage is missing.

### Patch Changes

- cbf8a52: Use the local workspace app ACL when no Dispatch directory is mounted.
- 9328cc4: Give API key provider buttons a soft background and comfortable spacing.
- Release all public npm packages with a patch version bump.
- 8700be3: Report Slides file storage readiness and omit absent AgentKit runtime run IDs.
- c625807: Remove external-link markers from internal settings navigation.
- 7582194: Tighten local development sign-in spacing and collapse account options by default.
- a6b2eaa: Forward typed action cooldowns through HTTP Retry-After headers.
- 2a87449: Make human review responsive and clearer, add search and artifact filtering, and allow the configured super-organization's admins to review other organizations without cross-tenant writes.
- 0f78444: Remove framing around API key provider logos.
- 8791318: Preserve canonical identity in analytics and align Clips completion events with recording attempts.
- d12f203: Human review runs are easier to scan, and expanded details have a clear boundary.
- d52c9a0: Use TypeSafe AI's Jev logo in API key settings.
- af54bfd: Clarify usage trends with a labeled value axis and group repeated recent prompts by occurrence.
- Updated dependencies [7e8a10a]
- Updated dependencies
  - @agent-native/toolkit@0.22.1
  - @agent-native/agentkit@0.3.1
  - @agent-native/recap-cli@0.5.45

## 0.192.0

### Minor Changes

- ef74b99: Expose Builder referral links and show eligible invite prompts in credit usage and limit cards.
- dbb10d5: Remove the split auth marketing UI and route app entry pages through the shared sign-in flow.
- 39a89d0: Add bounded composer reference contracts and authenticated cross-app reference reads for Design and Slides, preserving receiver-owned access checks and explicit failures.
- 39a89d0: Add declarative context dialogs for URL attachment and paginated multi-selection, with validation, cancellation, batch callbacks, and localized shared controls. Expose the additive picker configuration through AgentKit while preserving existing submenu pickers.

  Add read-only website composer source requests and the server-side readComposerWebsiteSource helper. Website references retain bounded extraction status, warnings, rendering provenance, and explicit truncation, while failed extraction remains an error.

- da924dd: Improve public share previews and recover Calendar bookings safely after Zoom outcomes.

### Patch Changes

- 05a2561: Persist localhost bridge tokens only after the bridge successfully binds and authenticates.
- 05a2561: Keep visual-edit bridge credentials paired across repeated app opens and explain how to recover when a running bridge has a different token.
- 251bd76: Do not treat deployment fallback credentials as a completed Builder OAuth connection.
- 3e2cecb: Use the cataloged Agent Chat key for the Observability expand label.
- 7eb9cbb: Scope provider credentials to their endpoints, coalesce workspace app access checks, and support desktop authenticator sign-in.
- d9f5334: Include chat turn IDs in running events so app chrome can track overlapping turns.
- 39a89d0: Allow localized search placeholders for composer context categories and reuse the standard upload label for the first context-menu action.
- 39a89d0: Add connected cascading composer context menus with declarative search, list, link, loading, error, retry, and pagination behavior, plus persistent footer actions for existing links or modal workflows. Apps register authorized data loaders or local choices instead of rebuilding picker views. Allow host file-staging adapters through PromptComposer and AgentKitComposer while preserving shared upload controls and attachment chips, with an opt-out from ordinary text-file inlining when the host already extracts those files. Document scope resets and source-version refreshes, with localized defaults in every supported locale.
- 39a89d0: Add opt-in hierarchical composer context menus, attachment status and recovery controls, bounded immutable context snapshots, and a shared quick-start submission handle. AgentKit awaits a beforeSend hook and carries the same context metadata through immediate and queued submissions. Composer drafts, files, and context can be staged before provider setup while submission remains gated; hosts can use `submissionDisabled` without disabling staging.
- b3d823e: Use the Agent Chat catalog key for the observability expand label.
- Release all public npm packages with a patch version bump.
- 516469d: Keep existing-account mode selected when a Builder connection attempt fails.
- 3df50a1: Allow apps to disable raw browser-session tools with `frameworkTools.browserSessions`.
- 3df50a1: Show one recent usage prompt per chat turn.
- 39a89d0: Add shared prompt-home layout, controlled template/recent library tabs, and template cards with semantic design-system controls, native link slots, and explicit loading, empty, and error states. Include home geometry in Toolkit styles and the app-shell ejection unit, with localized component documentation.
- 39a89d0: Add a shared semantic template preview dialog with an inset viewport size, responsive thumbnail rail, keyboard selection, explicit loading/error/empty states, and app-owned rendered content. Align template menus beside captions, reveal them on hover or keyboard focus while keeping them visible on touch devices, and preserve direct primary activation and consistent card dimensions.
- 51ea25f: Prevent concurrent or unreadable memory-index updates from silently dropping entries.
- Updated dependencies [dbb10d5]
- Updated dependencies [39a89d0]
- Updated dependencies [39a89d0]
- Updated dependencies [39a89d0]
- Updated dependencies [39a89d0]
- Updated dependencies
- Updated dependencies [39a89d0]
- Updated dependencies [39a89d0]
- Updated dependencies [39a89d0]
  - @agent-native/toolkit@0.22.0
  - @agent-native/agentkit@0.3.0
  - @agent-native/recap-cli@0.5.44

## 0.191.0

### Minor Changes

- 6ff4d47: Export the CDN-safe upstream status mapper for Builder-backed JSON routes.

### Patch Changes

- 6ff4d47: Include Android's resizing visual viewport policy in the default app shell.
- 8aee298: Revoke Better Auth sessions and clear stale cookie scopes on logout.
- caf68f7: Fit real Design and Slides canvases inside Human Review previews.
- Release all public npm packages with a patch version bump.
- 6ea2df9: Use the existing localized expand label in observability review previews.
- 6ff4d47: Private blob providers can resolve credentials from request context.
- 51ea6c2: Align assistant message feedback and backend actions into separate groups.
- 04b3a91: Bound first-run onboarding summary loads so a stalled response cannot leave the setup screen on its skeleton indefinitely.
- 6ff4d47: Apply safe request handling to SSRF-safe cross-origin redirects.
- 6ff4d47: Open links in AgentChat messages in a new tab.
- 6ff4d47: Stop agent turns after three tool errors that repeat across changing arguments.
- 6ff4d47: Render OAuth account ownership conflicts as safe, readable callback errors.
- Updated dependencies
- Updated dependencies [6ff4d47]
  - @agent-native/agentkit@0.2.13
  - @agent-native/recap-cli@0.5.43
  - @agent-native/toolkit@0.21.3

## 0.190.0

### Minor Changes

- 0c3cac4: Allow app-owned handlers to run in the signed recurring-job sweep, and respect explicit AgentSidebar placement, open-state, and shortcut settings.
- 946b570: Add a share success callback to the shared resource sharing control.
- e5583a2: Add real Design and Slides previews to human-review rollups.

### Patch Changes

- 9de280f: Add the floating copy button to the annotated-code block (commented/walkthrough code snippets), matching the standard code block.
- b412854: Include the SSRF dispatcher runtime dependency in serverless bundles.
- 98a7a33: Use bounded thread context to select relevant Jev tools, memories, and app references before the first model response.
- 28fe02e: Show the Builder connect choice above the model menu and New Deck dialog.
- 81695b5: Keep hosted-harness chat on the app's configured sidebar side.
- bd4b018: Keep the dev React Router browser manifest relative for same-origin requests, so client-side navigation works behind dev proxies that rewrite the Host header.
- 01660b0: Show a Builder subscription link when AI credit limits stop a chat run.
- cd72523: Join server tracking events to the authenticated request identity when the explicit user matches it.
- e2f6175: Fix the expand label in Human Review thread details.
- Release all public npm packages with a patch version bump.
- 2ba6541: Link Custom keys to API settings and keep the composer surface opaque.
- 5087a2c: Expose the recurring background-jobs switch through typed runtime configuration.
- c8d264d: Remove Cloudflare Pages from workspace deploy and the standalone build. `agent-native deploy` now defaults to Netlify and accepts only `netlify` or `vercel`. `NITRO_PRESET=cloudflare_pages` fails like any unsupported preset. Standalone Cloudflare Workers stays on `cloudflare_module`.
- 790e245: Render first-party app social preview images with the sign-in page's Geist branding, headline, and open-source badge; label share cards with the full product name, site name, and URL; version the image URL from the sign-in copy so edits refresh cached previews automatically; and keep `Cross-Origin-Resource-Policy: cross-origin` on OG image responses so browser-rendered link previews no longer show a broken image.
- Updated dependencies
- Updated dependencies [2ba6541]
  - @agent-native/agentkit@0.2.12
  - @agent-native/recap-cli@0.5.42
  - @agent-native/toolkit@0.21.2

## 0.189.0

### Minor Changes

- debfb07: Add a primary Continue with Agent-Native action to hosted sign-in pages.
- d261070: Add per-message and beginning-of-chat revert controls for autosaved resources.

### Patch Changes

- Release all public npm packages with a patch version bump.
- 34822ca: Improve the mobile login and signup layout.
- 08b601f: Integration logos now use each brand's current official mark. Figma, GitLab, Cloudflare, PayPal, Supabase, Neon, Asana, Canva, Intercom, Netlify, Zapier, Notion, HubSpot, Stripe, Linear, Sentry, and GitHub replace single-color glyphs or retired versions; FullStory, PostHog, monday.com, and Grafana replace stand-in, outdated, or 16px favicon icons; and the Jira entry and Jira API key tile show Jira's mark instead of the Atlassian triangle. Intercom, Linear, Netlify, and Sentry now invert in dark mode like the other dark marks, and Notion no longer does because its official block carries its own white face.
- Updated dependencies
  - @agent-native/agentkit@0.2.11
  - @agent-native/recap-cli@0.5.41
  - @agent-native/toolkit@0.21.1

## 0.188.0

### Minor Changes

- 9b9c28d: Add LaunchDarkly flag support: `@agent-native/core/launchdarkly` for server code, `@agent-native/core/client/launchdarkly` for browser hooks (`useLaunchDarklyFlag`, `useLaunchDarklyFlags`), and the auto-mounted `get-launchdarkly-flags` action. Configure with the `LAUNCHDARKLY_SDK_KEY` environment variable; every read fails closed to its caller-supplied default when unconfigured, unreachable, or slow.
- 7045f6f: Use Builder-managed embeddings and video generation through an existing Builder connection.
- 556f777: Show Builder workspace credit balances and daily or monthly plan usage in Usage settings.
- 21fdd86: Add the shared serializable icon contract and reusable resource icon picker.
- 21fdd86: Add persistent workspace icons with organization-admin updates, optimistic client integration, switcher and settings rendering, and cross-app identity revision propagation.

### Patch Changes

- 1795ecc: Rotate sessions after two-factor changes, filter resolved action surfaces by `initialToolNames`, preserve rich MCP chat submits, and retain device-flow catalog scope.
- 7e1176b: Scope local visual-edit handoffs to the requested design.
- b839826: Expand human review inline with saved Design previews, full thread history, and quick feedback actions.
- f2bc8d1: Report exact Builder gateway credit usage in usage metrics and link credit-limit errors to Builder's subscription page.
- dbb860c: Backfill safely attributable observability runs and bound organization review reads.
- 3afa6be: Propagate canonical Better Auth IDs to authenticated tracking events.
- e645755: Fail release migrations when the database role cannot apply schema changes.
- 4917d34: Refresh the Builder model catalog and display current versions in the chat picker.
- 14124f8: Keep the DOCX parser dependency discoverable in serverless builds.
- dbb860c: Expose admin-scoped observability review actions
- 8fe9fc4: Stop writing the first-run onboarding eligibility marker for apps whose first-run onboarding is positively known to be off at build time (e.g. Plan), so "completed ÷ eligible" onboarding metrics no longer include rows that can never complete. Apps where the build couldn't resolve the mode keep writing the marker, matching today's behavior.
- 70e612f: Raise the default delegated agent-loop token budget (used by cross-app A2A calls and same-app `ask_app` MCP calls) from 750,000 to 5,000,000 input tokens. The old value was too low for tool-heavy apps and could trip `run-input-token-budget` on every multi-step turn regardless of task size.
- 3866afe: Restart supervised dev servers that remain alive while serving persistent server errors.
- 7e1176b: Preserve startup app state while first-run onboarding eligibility resolves and report unreadable onboarding cookies.
- 61a856b: Close three remaining gaps in the hosted-database guard (refuses to silently open ephemeral PGlite when `DATABASE_URL` is missing on a real deployment): Cloudflare Pages' generated worker entry now sets `globalThis.__env__` like the Module/Workers entry already did, a production Node/Docker server now refuses PGlite too, detected via a process-local marker set the first time the real Nitro app wires up its H3 routes rather than an env-var heuristic that would misfire during builds, and Better Auth's database adapter setup now calls the same guard, so signup/login fail with `HostedRuntimeLocalDatabaseError` instead of attempting PGlite. Also exempts migration-authorized runtimes (`withMigrationRuntime()`) from the guard, since a durable background worker can be a real hosted invocation and is allowed to touch PGlite there.
- bdd0a03: Fix the hosted tools-only harness being silently unavailable in production for apps that only set `harness` in `agent-native.config.ts` (Chat, Mail, Analytics, Calendar). `loadHostedHarnessConfig` read that file from disk at request time, but a deployed serverless function never ships `agent-native.config.ts`/`agent-native.json`, so the read resolved to "not configured" instead of the app's actual setting. The setting is now resolved once at build time from the same app config the client bundle uses and embedded into the server bundle; the disk read remains as a fallback for dev servers and `agent-native start`, where the config file is actually present.
- fe7e5d8: Hide empty human-review preview placeholders.
- 451cb34: Hide human-review thumbnails when the list has no renderable preview content.
- Release all public npm packages with a patch version bump.
- 83dffad: Keep deployment environment credentials out of API key settings and disable hosted model-provider key fallback.
- c2a760f: Emit `invite_sent` and `invite_accepted` tracking events for the org invite lifecycle, so referral/virality reporting can see team growth. Register the telemetry with the request's `waitUntil` (or a bounded wait when no request is reachable) so a serverless runtime can't freeze the function before the event ships.
- 67b921b: Show an organization loading placeholder in every app sidebar while organization data loads.
- 5cd90b0: Remove the close button from first-run onboarding.
- ac01083: Align PDF attachment limits with their serialized message budget.
- dbb4504: Stop connect flows from waiting after an OAuth popup is cancelled.
- 3afa6be: Keep tab-scoped agent chat state tied to its tab while identity resolves and let replay capture continue until explicitly stopped or capped by configuration.
- 7e1176b: Authenticate local visual-edit bridge registration and pending handoffs with a design-scoped capability.
- 3afa6be: Track replay upload quota pauses and oversized-event drops with bounded reason metadata so incomplete recordings can be diagnosed without capturing replay content.
- 3afa6be: Remove the default replay duration cap while preserving configured limits and safely stopping at Analytics' per-recording chunk ceiling.
- 3afa6be: Track first-run onboarding abandonment so setup drop-off is distinguishable from a completed or dismissed flow.
- a15d38f: Keep app-driven continuations in their original chat, reopening closed tabs and waiting for delivery confirmation. `useGuidedQuestionFlow` also exposes `refetchPendingQuestion` so a caller can force a fresh check instead of racing the reactive app-state read before dropping run correlation.
- 74fc788: Keep an explicit PGlite database URL in test processes ahead of inherited hosted database aliases for runtime, migration, and Drizzle configuration.
- 185e25d: Move the auth page Learn more link beside the marketing copy and show a GitHub icon on the open-source project link.
- b5efaf9: Show captured trace span details and open full conversations from observability.
- Updated dependencies [21fdd86]
- Updated dependencies [4917d34]
- Updated dependencies
- Updated dependencies [ac01083]
- Updated dependencies [21fdd86]
- Updated dependencies [185e25d]
  - @agent-native/toolkit@0.21.0
  - @agent-native/agentkit@0.2.10
  - @agent-native/recap-cli@0.5.40

## 0.187.0

### Minor Changes

- 48387db: Add `anonymousApplicationState` to `createCoreRoutesPlugin`. When enabled, `/_agent-native/application-state` scopes a request without a session to the `anonymousOwner` the app resolves, instead of answering 401, so a guest chat's navigation, URL and composer preference sync works for anonymous visitors. Off by default.
- 68a89eb: Route Jev requests through enabled Builder spaces and allow direct Jev keys, while keeping Jev-only Mail features hidden when unavailable.

### Patch Changes

- 07a6277: Record a tool call interrupted by a run abort as an interrupted (unknown) outcome instead of a failure, so a resumed chunk goes through the ledger recovery and interruption budget rather than re-dispatching a write that may already have happened.
- 97d8280: Make review comment and reply submissions safe to retry without duplicate comments or notifications.
- 212d1b3: Preserve temporary credential lookup failures when discovering embedding providers.
- 92d3374: Keep bring-your-own chat runtimes running past the periodic in-run save. The save no longer forces the live assistant message to complete, so external-runtime turns longer than five seconds stop reporting as stopped and their in-flight tool calls are no longer marked interrupted.
- 039d52c: Add an opt-in directory page for multi-app workspace deployments.
- 69fac98: Keep the core composer runtime adapters stable across re-renders, so composer effects keyed on them (such as the voice button's `voice-input-preference` read) no longer re-run and refetch on every render.
- ee516e2: First-run "Choose your setup" screen now shows separate "Create Builder.io account" and "Sign in with Builder.io account" buttons instead of a consent popover.
- a10ae73: Avoid showing the same failed-turn error in both chat text and its recovery notice.
- 15e304f: Flatten a tool input schema with a top-level `anyOf`/`oneOf`/`allOf` into one object schema before it reaches the provider. An action whose Zod schema is a union compiled to a root `anyOf`, which the AI SDK engines forwarded unchanged and Anthropic rejects for the whole request; the native Anthropic translator dropped the composition and left the model with no parameters. Both translators now merge every branch's properties at the root. The root and each composition are conjuncts: a property declared more than once across them, or across `allOf` branches, becomes an `allOf` of its variants, while `anyOf`/`oneOf` branches that declare a property differently give an `anyOf`. `required` is the intersection over `anyOf`/`oneOf` branches and the union over `allOf`; `additionalProperties: false` survives when every `anyOf`/`oneOf` branch or any `allOf` branch declares it, and `patternProperties`, `propertyNames`, `minProperties` and `maxProperties` carry over where they combine exactly. Branch keywords a flat root cannot express are dropped, so the flattened schema over-approximates the action's own schema, which still validates the call.
- a10ae73: Invalid user share recipients now return a client error instead of a server error.
- a10ae73: Keep Google sign-in timeout errors user-facing across all locales.
- 11208d2: Let Jev skip irrelevant tool and skill prefetch candidates, and expose the existing per-user Jev credential lookup to server actions.
- 30aa31d: Honor an explicit `AGENT_CHAT_DURABLE_BACKGROUND=true` (with `A2A_SECRET`) on long-lived Node servers that carry no hosted-platform marker, and add `AGENT_NATIVE_SELF_DISPATCH_URL` so a deployment can send its self-dispatches over loopback instead of through its public edge.
- ee70391: Resolve workspace databases from each app's isolated runtime URL.
- 9a22c5b: Abort action response parsing when the request is cancelled.
- Release all public npm packages with a patch version bump.
- 1b15104: Replace the free-text "Set domain" flow on the Team page with a single one-click "Enable for @domain" button, since the server only ever accepts the owner's own eligible domain.
- ddabced: Preserve in-flight integration campaigns and A2A continuation identities when durable dispatch is temporarily unavailable, while retaining explicit rollout cancellation.
- c3c47f1: Render saved app outputs inline in a simpler thumbs-first human review feed.
- eb6523c: Allow deployments to override the maximum connections in each framework database pool.
- eb6523c: Constrain AI SDK provider requests to their configured endpoint origins.
- fe9609c: Secure and document the tab-free visual-edit handoff for coding agents.
- 34ad348: `ShareDialog` no longer loads resource shares or the org member list while it is closed. Hosts that mount one closed dialog per list row (such as every Slides deck card) were firing one `/_agent-native/org/members` request per row on page load. `useShareQuery` accepts an optional `enabled` argument.
- 1b889ff: Add `withShareLinkAttribution` to `@agent-native/core/client/sharing` — a small shared helper for tagging a minted public share URL with `ref`/`via` viral-attribution params.
- 7e014ff: Carry `approvedToolCalls` through `agent-chat:submit` to the run config, so an app that resumes a paused `needsApproval` call from the browser has its grant consumed instead of the model asking for approval again. The resume is sent as a hidden protocol continuation. Inside a Builder frame or an MCP App embed the resume stays with the app's own chat, which owns the paused run; neither Builder's chat nor the MCP host's chat can carry the keys.
- 45ad5f3: Keep root-only workspace apps at their root after sign-in. The app runtime now reads its home path from the workspace manifest entry (the same `/` the launcher already links to), so the root auth handoff no longer redirects signed-in visitors to a `/home` route the app never defined.
- Updated dependencies
  - @agent-native/agentkit@0.2.9
  - @agent-native/recap-cli@0.5.39
  - @agent-native/toolkit@0.20.9

## 0.186.0

### Minor Changes

- 6ce7517: Let users choose an installer group, then install all or a selected subset.

### Patch Changes

- 69ecbfb: Derive Builder design-system readiness from the indexed document count instead of the drifting `builderStatus` field. `hydrateBuilderDesignSystemReference` now reads `docCount` from `/design-systems/v1/:id?includeDocumentCount=true`, and a count that cannot be read fails loudly instead of being reported as zero. Adds `fetchBuilderDesignSystemDocumentCount` and `isBuilderDesignSystemReadyByCount`.
- e383d8d: Fix user-controlled Labs toggles by exposing the mutation through the shared action HTTP surface and sharing registrations across development module instances.
- 67cf8bb: Expose lazy-chunk recovery helpers and the AgentSidebar entrypoint for deferred app surfaces.
- Release all public npm packages with a patch version bump.
- be380fa: Allow Ollama endpoints on the local network (not just localhost), fetch real installed models instead of a static suggestion list everywhere Ollama models are shown, and silently strip a copy-pasted `/v1` suffix from Ollama addresses.
- Updated dependencies
  - @agent-native/agentkit@0.2.8
  - @agent-native/recap-cli@0.5.38
  - @agent-native/toolkit@0.20.8

## 0.185.0

### Minor Changes

- c0d9e4b: Add `fetchBuilderDesignSystemTierLimit`, `designSystemTierUpgradeUrl`, `assertBuilderDesignSystemCodeIndexingAllowed`, and the `@agent-native/core/client/design-system-tier-limit` helpers so apps can show a design-system plan/tier cap and an upgrade link before create, surface the same information from a 402 on the create/index call, and enforce the Enterprise-only code/GitHub indexing entitlement server-side (not just in the UI).

### Patch Changes

- 5ffb783: Cut action latency and false failures across apps: batch per-user profile and
  feature-flag settings reads into one query; on production serverless runtimes,
  answer the app-origin SSE route with 204 for current clients (a held stream
  there forced a cold container per connection) and report a `poll-live`
  capability so sync consumers keep their normal cadence over `/poll`; stop
  `refetchInterval` polling after a 401; skip feature-flag and labs queries until
  the session is authenticated; attribute `http.response` telemetry to the app;
  and add cold-start, hidden-page, and timeout fields to `action.response`.
- d5f0a95: Start apps with an app-shaped skeleton while session data loads immediately.
- 2427195: Add Claude Opus 5.5 and GPT-6 Sol/Luna to direct API model selection.
- e7ccf40: Workspace agents now confirm a new app is actually served at `/<app-id>` before reporting it created, name the host's run/dev command when the preview isn't running the workspace gateway, and grant "admin" through app roles instead of hardcoding an email in an auth hook.
- e7ccf40: Fix sign-up/sign-in bouncing back to the sign-in page when an app is served behind an https proxy with no configured public URL (e.g. a Builder Code cloud dev container rendered in the Builder editor iframe): Better Auth's session cookie and its origin/CSRF allowlist are now evaluated per request instead of once at boot, so a proxied https request gets a cross-site-safe cookie and is trusted as same-origin.
- 0289143: Defer provider setup UI and load core locale messages on demand.
- 8f27701: Dev servers now watch files for apps checked out inside a `.claude/` (or other normally ignored) directory, such as `.claude/worktrees/*`. The default watch ignores are matched below the app root instead of against its ancestors, which previously disabled HMR entirely for those checkouts.
- 8f27701: Map Figma's LINEAR_BURN blend mode to `multiply` instead of `plus-darker`, which Chromium does not support and silently drew as normal blending.
- f6e9555: Fix direct Jev tool prefetch requests and add a repeatable live selection eval.
- 3c865d5: Lazy-load the agent sidebar and changelog command-menu surfaces so app layouts can hydrate before chat UI.
- Release all public npm packages with a patch version bump.
- 8c954cd: Route mounted workspace root data requests through app paths on Netlify and Vercel.
- 3d5741f: Single-key `getSetting` reads throw again on a corrupt stored value instead of reporting it as missing; batched `getSettings` reads still isolate a corrupt key.
- 86e35d8: Share first-run onboarding completion across configured sibling app domains.
- 70f20c0: Fix mounted React Router root data requests.
- 6806425: Tighten the first-run setup cards: both columns now list only required, recommended, and Builder-only capabilities, and each manual row is a single-line name instead of a wrapped key description.
- ae65b08: Preserve mounted React Router root data redirects.
- Updated dependencies [2427195]
- Updated dependencies [d43305d]
- Updated dependencies
  - @agent-native/toolkit@0.20.7
  - @agent-native/agentkit@0.2.7
  - @agent-native/recap-cli@0.5.37

## 0.184.0

### Minor Changes

- 113944d: Add a `reasoningEffort` field to job/automation frontmatter, the background automation runner, `automations/service.ts`, `list-automations`, and the `manage-jobs` tool, so a scheduled automation can request an explicit reasoning effort instead of always inheriting the model's default.
- 71f6bbd: Add an opt-in ChatGPT subscription lab for experimental Codex engine access.
- 113944d: Stop forcing `reasoning_effort: "none"` for GPT reasoning models (Luna/Terra/Sol) with tools on the Builder gateway. That guard was based on a Chat Completions rejection actually observed on a different engine/proxy; the Builder gateway has always routed these models through OpenAI's Responses API, which accepts reasoning effort alongside tools — confirmed via a live gateway request. The requested effort is now forwarded unconditionally.
- 7e74d2a: Add a human review loop for inspecting agent asks and answers, recording feedback, and drafting instruction updates for review.

### Patch Changes

- 3f2a2fb: Allow users to enter a custom role when selecting Other during onboarding.
- 00d6183: Keep local-development sign-in options collapsed until a user expands them.
- f447d33: Keep externally hosted React Router and TanStack Query runtimes in prebuilt serverless SSR bundles.
- 2055930: Keep hosted Google sign-in popups navigable across the provider redirect.
- aaf9958: Preserve Google Analytics custom browser events when Google Tag Manager is configured.
- 97385a2: Keep production SSR builds on one Core/React singleton graph and make serverless size checks ignore platform-selected Resvg binaries.
- 6595223: Keep public framework route context out of application server bundles.
- Release all public npm packages with a patch version bump.
- e973e00: Move the auth form to the top of the page on small screens and hide the learn-more link there.
- facaeaa: Reconnect expired Streamable HTTP MCP sessions and replay the failed request once.
- 45c137b: Ship the external React runtime required by serverless SSR chunks.
- 865cac6: Ship react-dom, react-router, and @tanstack/react-query alongside the external React runtime required by serverless SSR chunks, so the deployed function and the prebuilt route chunks resolve one shared instance of each instead of two.
- 1cab0d0: Keep production SSR React Router imports external and resolve them from the consuming app so serverless route hooks share the ServerRouter context.
- Updated dependencies
- Updated dependencies [e973e00]
  - @agent-native/agentkit@0.2.6
  - @agent-native/recap-cli@0.5.36
  - @agent-native/toolkit@0.20.6

## 0.183.0

### Minor Changes

- 1aaaa25: Add `runtime.frameworkRoutePrefix` (`AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX`) so a deployment can serve framework routes under a public namespace other than `/_agent-native`. Route registration keeps the internal name; the public prefix is translated once at the request boundary, and every URL the framework hands out (client requests, sign-in and OAuth callbacks, magic links, self-dispatch, deploy adapter routing) is built with the configured prefix. Unset, nothing changes.
- 01f4ecb: Add optional Jev-powered tool and skill prefetching, Builder proxy support, and TypeSafe API-key setup.
- a1e550b: Add UI-only GDPR and CCPA privacy request controls and hide account-level destructive actions from agents.
- 1f4c3eb: Unify branded sign-in and sign-up pages around a shared two-panel layout with the existing WebGL visual on the left.

### Patch Changes

- 8896610: Add sampling metadata to browser action response telemetry.
- 7123aff: Document single-app and workspace output-audit flows and reject stale prototype/canvas plan writes before persistence.
- 93d3a58: Keep AgentKit chat streams causally ordered across refreshes and settle streamed work when runs complete, fail, or cancel.
- 5773315: Let non-Builder visitors open template alpha badges to share feedback about active development.
- d956241: Use the compact Connect action and brighter primary badge for the featured Builder.io integration row.
- 3aff346: Preserve the Builder existing-account login fallback across server runtime boundaries.
- e89db81: Keep Builder.io in the integrations grid and remove its connection-readiness label.
- 58ab3d6: Emit canonical lowercase `snake_case` aliases for legacy tracking event names while retaining the original events for dashboard migration.
- 03a95c4: Keep embedded URL-backed Design previews available under COEP and carry auto-layout structure moves through the guarded source handoff.
- 183547e: Allow canvas consumers to paint pinch-zoom frames imperatively and commit the final zoom after the gesture settles.
- 1c19d3b: Keep direct shared-resource access working in embedded deployments without org membership tables.
- 3e27c13: Keep Design URL preview connections reliable through focused React edits and hot reload.
- 8057255: Isolate Dispatch "All apps" workspace resources per organization so one organization's edits no longer overwrite what another organization's agents read.
- 6fbbdc3: Enable Builder-managed Jev in production behind an Agent-Native rollout flag and rename its onboarding capability to Decision model.
- 8b48456: Preserve first-run onboarding after a new-user magic-link redirect.
- 2655b30: Treat the mounted deployment root marker as the app root so auth handoff works on unified Vercel deployments, keep trusted server asset references paired with preview client artifacts, and add opt-in TOTP authentication with QR setup and backup codes.
- 6c59bb1: Fix Slack integration runs so deployment bot credentials are selected safely, verified Slack identities retain their user context, local app delegation reaches sibling apps, structured Content intake cannot silently drop supplied fields, and progress streams complete without leaving threads stuck as working.
- aae373c: Keep the Node package entry server-safe while preserving root server exports, so headless CLI apps load without a React installation while auth pages still render when used.
- 4167cef: Keep OAuth waiting popups navigable until the provider sign-in page opens.
- 49172c7: Expose pending visual edits through the paired local Design bridge so a coding agent can retrieve the handoff without the Design tab.
- Release all public npm packages with a patch version bump.
- 2655b30: Brand MCP OAuth client registration with app identity and support authorization-server metadata hints.
- 694d6b4: Add session-linked onboarding role outcomes and bounded action failure telemetry.
- 5adca82: Align the featured integration recommendation badge beside the provider name and tighten its size.
- 301be50: Route Google OAuth completion back to the correct Agent-Native desktop release channel.
- 85c432a: fix organization member search by display name
- f8969ca: Keep chat attachment chips readable and removable when filenames or MIME types are long.
- 9aa4fec: Show share-dialog titles when link tabs are present and avoid a redundant single Link tab.
- 15ec2fb: Keep chat lifecycle state and queue rows clear of stale UI overlap, and reserve space for the share dialog close control.
- 49172c7: Keep the local Design visual-edit bridge paired with its connection across daemon restarts.
- a40f522: Add weighted server action telemetry and mirror timing events into OpenTelemetry.
- 93d3a58: Settle AgentKit assistant messages at terminal boundaries and preserve queue mutation intent across overlapping requests.
- f1de62e: Show expired or invalid email verification links on the sign-in recovery state.
- 8d2276f: Keep the remaining chat tab visible after another tab is closed.
- 22b54e6: Allow signed-out visual-edit embeds to reach capability-scoped frontend actions so URL-backed source reads and writes can verify their embed token.
- e0745b9: Read new user emails on Better Auth's active transaction during sign-up, and let users expand notification details in the bell menu.
- 62816b1: Keep WebMCP registration working in browsers without `Object.hasOwn`.
- 80429c7: Let apps translate chat tool row labels. Rows previously derived their label from the action name itself (`get-case` read "get case"), which no catalog could reach, so every non-English app showed English action names. Rows now read `agentChat.toolLabels.<action>` when the app defines it, and the derived name stays the fallback. The same lookup covers the shared conversation renderer and the live activity status line, which previously showed the stored English "Running <action>" regardless of locale. Core's own catalogs gain `activity.reasoning` and `status.runningTool` in every built-in locale.
- 412dbf5: Make hosted visual editing open from a signed-out browser with a reliable local bridge handoff.
- Updated dependencies [93d3a58]
- Updated dependencies [93d3a58]
- Updated dependencies [93d3a58]
- Updated dependencies [58b0779]
- Updated dependencies [3ecc476]
- Updated dependencies
- Updated dependencies [15ec2fb]
- Updated dependencies [93d3a58]
  - @agent-native/agentkit@0.2.5
  - @agent-native/toolkit@0.20.5
  - @agent-native/recap-cli@0.5.35

## 0.182.1

### Patch Changes

- ffafd84: Add `compileUserRegex`, `testUserRegex`, and `analyzeRegexSource` to
  `@agent-native/core/shared` for evaluating regular expressions that come from an
  agent or an end user rather than from source.

  `new RegExp(source).test(value)` is not a bounded operation, and JavaScript has
  no way to time a match out once V8 is inside it. A pattern an LLM routinely
  writes to mean "at least two words" — `^([A-Za-z]+\s?)+$` — is 17 characters,
  compiles cleanly, and backtracks exponentially: a 26-character non-matching
  value already costs ~750 ms and the cost doubles with every further character.
  Stored on a form field it froze the respondent's tab and, because the same
  pattern was re-checked on submit, the request handler's event loop with it.
  Capping the input length does not help, because the blowup is reached well
  inside any sane cap.

  `analyzeRegexSource` recognises the ambiguity signatures that cause
  super-linear backtracking (nested and adjacent overlapping repetition, nullable
  parts under an unbounded repeat, overlapping single-atom alternatives) and
  refuses those patterns instead of running them. Patterns it clears are still
  evaluated against a capped input. `testUserRegex` returns a tri-state result so
  "did not match" and "was not evaluated" stay distinguishable — collapsing the
  second into the first is how an unenforceable rule silently becomes an
  enforced-looking one.

- c40c9e0: Prevent Builder connect popups from racing their refreshed signed URL navigation.
- 4dcc031: Let the agent render the Builder connect card on the first request in local
  dev. `connect-builder` is registered in every registry that receives the
  browser tools, but its name reached the first-request tool list only through
  the hosted-only handoff, so a local `npx` app answered "connect Builder for me"
  with no tool and no chip while the composer and setup card still offered
  "Connect Builder.io".
- 5ede9f7: Keep editor recovery bases stable and combine non-overlapping concurrent edits before asking the user to recover a draft.
  Keep optional Node SQLite cache code from breaking Cloudflare Pages bundles.
- b6857ea: Improve Design review comments with reactions, filtering, reopen and undo controls, image attachments, mentions, and movable canvas pins.
- d157801: `pnpm action db-query` now forwards to the running local dev server instead
  of failing when PGlite's single-process lock is already held by `pnpm dev`.
  The forwarded query runs through the same validation and row scoping as the
  in-process path, using the caller's resolved identity, and falls back to
  opening the database directly when no dev server is running or a custom
  `--db` directory is given.
- 88b143c: Fix chat stream replay, stop-state, and historical tool activity status.
- 07ff903: Prevent duplicate workspace user group names, keep failed group deletions visible until they can be retried, and keep headless scaffolds installable against the published Amplitude dependency set.
- 166b6cd: Use generated LLM titles for chat tabs instead of displaying the full prompt.
- 34054a0: Lazy-seed collaborative documents on first access instead of scanning source tables during every serverless cold start.
- Release all public npm packages with a patch version bump.
- c884b5c: Align first-run onboarding capability requirements and recommendations across apps.
- d3a010a: Limit Sentry source-map cleanup to files emitted by the current Vite build, preserve maps shipped with bundled dependencies, and bind uploads to the build ID embedded in the resolved client bundle.
- 092e16a: Make image upload actions retryable and clean up provider objects after interrupted browser imports.
- 75b8639: Prevent aborted WebMCP mutations from running after approval is shown.
- 7587d7e: Remove the chat streaming cursor and prevent completed responses from replaying
  their reveal animation when a new message is submitted.
- f463754: Keep keyboard @ mentions in the comment composer and preserve selected mentions through Design draft and reply submissions.
- 29f4316: Keep fresh multi-app workspace scaffolds on the verified Sentry bundler plugin version and supported pnpm release so installs do not resolve unavailable registry tarballs or ignore workspace policy. Keep generated shadcn guidance honest about which lint configuration is present.
- 2b387a1: Serialize same-database boot migrations so authentication cannot race schema setup.
- c503f47: Keep concurrent chat submissions on one durable thread head and retry transient thread saves so newer user turns remain visible and ordered.
- Updated dependencies [5ede9f7]
- Updated dependencies
- Updated dependencies [ffafd84]
- Updated dependencies [424d0cd]
  - @agent-native/toolkit@0.20.4
  - @agent-native/agentkit@0.2.4
  - @agent-native/recap-cli@0.5.34

## 0.182.0

### Minor Changes

- 0b6c132: Add an Agent directory for connecting hosted and A2A agent backends.

### Patch Changes

- 9e54751: Add a shared per-app status map (`getAppStatus`) and drive the sidebar header
  badge from it, so an app moves from Alpha to Beta by flipping one entry.
- 04d0b20: Add the `alg` and `crv` columns Better Auth 1.7 writes on every minted JWKS key, to both the Drizzle auth schema and the framework release migrations. Without them the Drizzle adapter rejected the key mint that runs on the first `/get-session`, so an app on core 0.180.0 with no signing key yet failed every session check. The framework health report now checks the two columns as well.
- 421910f: Return deterministic client errors for disabled Creative Context and preserve the singular app-role setter for existing integrations.
- 116c315: Keep embedded Design editor agent chat aligned with the shared sidebar and use concise OpenAI model labels.
- Release all public npm packages with a patch version bump.
- edd959b: Open OAuth popups on an inert same-origin HTTP page so embedded browsers can apply their normal popup security policy before the provider redirect.
- 280a620: Persist the auto-generated local development auth secret in `<app>/.agent-native/dev-auth-secret` (mode 0600, created exclusively, reused across restarts, never written into env files) so local sign-in sessions and the auto-created dev account survive dev-server restarts, and make the workspace dev gateway print its root directory, the real per-app URLs, and an explicit notice when its requested port is already in use.
- 8f24597: Keep review comment actions and attachments in one compact composer row.
- Updated dependencies [901376b]
- Updated dependencies [b35949b]
- Updated dependencies [116c315]
- Updated dependencies
  - @agent-native/agentkit@0.2.3
  - @agent-native/toolkit@0.20.3
  - @agent-native/recap-cli@0.5.33

## 0.181.0

### Minor Changes

- d9a1665: Add an A2A handler adapter for Anthropic Managed Agents sessions, streaming, and tool approval events.
- 99e1584: Add admin-managed app roles, permission overrides, explainable action access, member offboarding, workspace application access controls, and the labs Connect Apps foundation.

  The migration replaces the single-role `app_member_roles` unique index with an
  additive role-aware index; the old index is dropped only so one member can hold
  multiple declared roles, and no assignment data is removed.

- b6f79af: Expand the shared review surface with parity for threaded commenting, filtering, reactions, editing, unread state, and stable links.
- f33e146: Add isolated background agent sessions with stable thread identity, durable status and cancellation, and an explicit open-and-prefill handoff into full chat.
- e4188ac: Add status filtering and client-only thread links to review panels.
- 99e1584: Expose the opt-in labs flag for the Connect Apps surface.
- 99e1584: Save custom provider credentials at organization scope, preserve explicit BYOK model IDs, and polish the Team page role and permission controls.

### Patch Changes

- f47c171: Treat a reasonless Anthropic 403 as provider load-shedding instead of a rejected
  credential. The Anthropic engine tagged every HTTP status `http_<status>`, so an
  empty-body `403 status code (no body)` ended the turn on its first occurrence,
  discarded the partial answer, and told the reader to reconnect a provider key
  that was working. The Builder gateway engine and the AI SDK lane already
  classified that exact wording as transient; the Anthropic engine now shares the
  same predicate, so the run retries with backoff and a turn that stays refused
  reports a retryable sentence rather than a bare HTTP status echo. A 403 that
  carries a real reason still keeps `http_403` and the credential lane.
- 7d1d04b: Verify an attachment's bytes against its declared media type before building a
  provider image or document block. A browser labels a file from its extension,
  so a screenshot saved as `.jpg` holding PNG bytes, an SVG exported as `.png`, a
  cut-short upload, or a DOCX named `.pdf` are all ordinary user files — and each
  one made the gateway reject the entire request with `code: invalid_request` and
  an opaque error ID, killing every sibling attachment and the user's prompt with
  it. An image whose bytes are a different supported format is now relabelled so
  it works, and an attachment that decodes to nothing usable degrades to a text
  note naming the real problem instead of ending the turn.

  Validation asks each file about itself rather than trusting a magic number:
  base64 must be canonical (a spliced space or a line break decodes fine in
  Node but is rejected by the provider), a PNG must carry its IHDR chunk, and
  JPEG, WebP, GIF, PNG, and PDF payloads must reach their own declared end.

- f433634: Translate a password-protected PDF attachment rejection from the model provider into a clear, actionable chat message instead of the raw provider error envelope.
- 3ad9d88: Fix cross-app delegation reporting an unresolvable target as remote downtime.
  `findAgent` matched a handle exactly, so `agent="plans"` missed the `plan` app
  even though the Plan app labels itself "Plans" in its own sidebar, nav state,
  and skills — twelve of thirteen first-party apps had the same latent miss in one
  grammatical number or the other. `findAgent` now also resolves the singular or
  plural variant, and refuses to guess when two agents differ only by a trailing
  "s". When a target still cannot be resolved, `call-agent` now throws a typed
  `agent_not_found` failure, logs it, and emits `$a2a_invocation` telemetry
  instead of returning an `Error: ...` string that the agent loop scored as a
  successful tool call and the model retold as "The Plans app is temporarily
  unavailable."
- 326d4cf: Correct the `renderEmail` `paragraphs` doc comment: the strings are injected verbatim, not escaped, so callers must wrap user-supplied values in `emailStrong`/`emailQuote`.
- 737735c: Fix the shared agent-chat error card (`RunErrorRecoveryCard`) letting long,
  unbroken error text (such as raw provider JSON payloads) overflow past the
  card's bounds in the side-panel chat. The message paragraph now wraps with
  `break-words`/`whitespace-pre-wrap` and the card allows itself to shrink with
  `min-w-0`, matching the wrapping already used by the inline turn-marker error
  detail. This is the one shared component every template's AI side panel
  (Mail, Calendar, and others) renders run errors through.
- bd9b451: Infer a root home route for workspace apps that do not define a `/home` route, and keep local and autonomous app discovery aligned with the deployed registry.
- 329857e: Keep a newly created chat tab mounted and selected immediately across shared chat surfaces.
- 097ff5c: Start approved Plan implementations as fresh Act-mode turns while preserving scoped action permissions.
- c4e6de8: Fix Google sign-in inside an embedded iframe (e.g. the Design app's local visual-edit canvas): when the popup flow fails to open, the redirect fallback now checks for any iframe embedding instead of only Builder's own preview iframe, avoiding the same-frame redirect that Google always rejects with a 403 for framed requests.
- a1c5cbf: Prevent route loading indicators from staying visible indefinitely when a client-side navigation stalls.
- Release all public npm packages with a patch version bump.
- 9c18df9: Stop offering a Connect button for MCP servers whose authorization server
  cannot register a client, and stop rendering the failure as raw JSON. GitHub's
  authorization server (`https://github.com/login/oauth`) advertises no
  `registration_endpoint` and no Client ID Metadata Documents, so every
  `Connect GitHub` click ran dynamic client registration that could not succeed
  and painted `{"error":"This MCP server could not start OAuth..."}` across the
  OAuth popup.

  The GitHub catalog entry now uses a personal access token on the
  `Authorization` header, which is the connection its remote endpoint actually
  accepts. Independently of GitHub, an OAuth start that dies for want of a
  registerable client is now a distinct, non-retryable failure that names the
  authorization server and the token alternative, and every refusal in the MCP
  OAuth start and callback routes renders as a page for the browser that opened
  it instead of a JSON body.

- 9b3b448: Add `sseMaxDurationMs` to cap how long the SSE endpoint holds a stream open, so a serverless deployment can close cleanly before its platform's function ceiling. Unset by default; existing behavior is unchanged. A zero, negative, or non-finite value throws when the plugin is created instead of silently disabling the cap.
- 2663b3f: Track onboarding integration intent and connection outcome events.
- 273ea7c: Pair trusted PR preview Functions with the exact client asset artifact and React Router server manifest used by the preview.
- c238a61: Limit Sentry source-map cleanup to files emitted by the current Vite build so source maps shipped with bundled dependencies remain intact.
- d5687c6: Derive the dev action discovery origin from the URL Vite actually prints instead of
  hardcoding `127.0.0.1`, so the printed URL, `dev-server.json`, and every CLI/agent
  open path share one canonical dev origin (localhost on the default all-interfaces
  bind). Unauthenticated loopback `/_agent-native/*` requests in dev now get a
  one-line response hint naming the canonical origin versus the label being visited,
  instead of a silent 401 storm followed by a redirect to sign-in. Production and
  non-loopback requests keep the bare 401.
- c7c31f0: Stop the session replay recorder from retry-storming an over-quota analytics
  ingest key. A 429 now parks uploads for the window the server names in
  `Retry-After` and ends the recording when that window outlasts the session,
  instead of re-sending the rejected batch on every flush tick while the live
  event queue grows unbounded.
- b278bc7: Fix agent runs that ended as "Interrupted before this finished reporting" plus
  "The agent stopped without sending a final message" when nothing had actually
  gone wrong. Both are what the client renders when a run's SSE stream closes
  with no terminal frame, and two paths could do that. The SQL (cross-isolate)
  subscription treated any non-`running` run it did not have a branch for as a
  finished turn: a missing `agent_runs` row — pruned by retention, not yet
  committed, or read from a lagging replica — and any unrecognized `status` value
  both fell through to a silent `controller.close()`. The in-memory subscription
  closed the same way on reconnect during the window where `run.status` has
  flipped to `completed` but the completion callback has not yet emitted the
  terminal event.

  A subscriber now always leaves with a terminal frame. A missing row is retried
  for a grace period before being reported, so an ordinary startup race no longer
  ends the turn; after that it reports the typed, recoverable
  `run_record_missing`, and an unrecognized status reports `unknown_run_status`.
  A terminal-event lookup that fails to read reports `run_terminal_lookup_failed`
  rather than either of those, so "we looked and there is nothing" stays separable
  from "we could not look". All three prefer the run's real persisted terminal
  event when one exists and are captured for triage, and none auto-continues: the
  outcome is unknown, so an automatic re-POST could replay side effects that
  already landed. They surface with a manual Retry instead. The in-memory path
  waits briefly for the producer's real terminal event instead of closing, replays
  a buffered terminal event when the subscriber's cursor is already past it, and
  fails loudly if the event never arrives.

- 473ba31: Shorten shared account menus by keeping workspace apps and agent management in Settings.
- f644ac1: Forward `showModelSelector` through `AgentSidebar` so apps can hide the composer's model and effort picker in the sidebar, as they already can in `AgentChatSurface`.
- 02608a4: Make generated Chat scaffolds use a consistent package manager and expose the
  default hello action through external MCP.
- d8cf2ae: Make visual-edit source handoffs report forwarded action results reliably, preserve pending-edit visibility across editor sessions, and support direct inspection of each onboarding preview step.
- 7e34269: Fix WhatsApp webhook verification for h3 v2 and shared GET challenge requests.
- Updated dependencies
- Updated dependencies [c9cb7de]
  - @agent-native/agentkit@0.2.2
  - @agent-native/recap-cli@0.5.32
  - @agent-native/toolkit@0.20.2

## 0.180.0

### Minor Changes

- 0d80d8d: Support multiple app roles per organization member, invitation role pre-assignment, and organization-admin-editable app permission mappings.

  The additive migration drops only the prior unique index on `(org_id, app_id, LOWER(email))` and replaces it with one including `role`; it does not change or delete assignment rows.

  The new array-based client fields are additive for this minor release: `role`, `myRole`, and the deprecated `useSetAppMemberRole` adapter remain available while callers migrate to `roles`, `myRoles`, and `useSetAppMemberRoles`.

- 24ed917: Add a default-off Creative Context lab and keep What's new in its own settings group.
- 629b2cb: Document hosted A2A peer connection metadata and provider-specific authentication guidance for Foundry and Gemini Enterprise.
- 0d80d8d: Add a transactional per-app email identity rekey CLI with collision checks, session revocation, and an append-only audit event.
- ebc94a0: Use AI SDK Harness native host subscription authentication for built-in harness adapters and remove the local Codex auth-file copy path. This intentional breaking 0.x release requires removing existing `codexCliAuth` configuration and the `CodexCliAuthConfig` import; supported native subscription credentials are resolved on the host by the upstream harness adapter.
- 0d80d8d: Support administered workspaces with invite-only signup, bootstrap administrators,
  organization-scoped provider keys, optional SSO and SCIM provisioning, and
  admin-managed access policy configuration.

  The access policy is configured through `AUTH_SIGNUP`, `ORG_CREATION`,
  `AUTO_CREATE_DEFAULT_ORG`, and the comma-separated `AUTH_BOOTSTRAP_ADMINS`
  environment variables. These values are now schema-validated at startup;
  unrecognized boolean values fail fast instead of being treated as `true`.
  `AUTH_SSO` and `AUTH_SCIM` opt into the Better Auth 1.7.4 SSO/SCIM adapters.
  The optional adapter graph is excluded from builds when those flags are off;
  the serverless baselines record only the measured residual of up to 0.4 MiB
  from the Better Auth 1.6.28 to 1.7.4 core upgrade.
  The per-app `agent-native identity rekey --from --to` command provides the
  supported email migration path and revokes active sessions after a successful
  transaction.

- 8115012: Carry bounded, server-resolved action scope through agent chat runs and durable continuations.

### Patch Changes

- 25dc407: Show CLI action help before loading application data or running an action.
- 993c0ec: Restore Google sign-in compatibility with Better Auth 1.7's internal account-key adapter.
- 9f08f5d: Fix "Connect Builder.io" doing nothing when it is clicked before the first Builder status read lands. `BuilderConnectPopover` rendered an ordinary enabled-looking trigger for the whole duration of that read, then discarded any click that arrived during it — on a cold serverless instance that window is seconds long, which is exactly when a brand-new signup reaches the Connect AI step. The trigger now holds the intent, marks itself `aria-busy`, and opens the provisioning consent choice as soon as the capability resolves. It never replays the intent into `flow.start()`, because that reaches `window.open` and browsers only permit it inside the click that asked for it; when the resolved capability has no consent choice to show, the intent is released and the now-resolved trigger answers the next click synchronously.

  `useBuilderConnectFlow` also exposes `statusReadSettledCount`, which increments whenever a status read settles regardless of outcome. `statusResolved` alone cannot bound a caller waiting on a read: a second failure leaves it `false` with no observable change, so a queued click keyed on it would wait forever. `retry()` now returns whether a read actually started, so a caller cannot wait on a disabled flow that will never read. The composer runtime adapter contract (`ComposerBuilderConnectFlow`) declares `retry` alongside it, so a non-core runtime can supply it and get the same behavior in `TiptapComposer`.

- d837fda: Fix "Create and activate" in the Builder.io free-credits onboarding step showing a Cloudflare "Bad gateway" page instead of the real failure. When Builder account provisioning failed, `/_agent-native/builder/connect` answered with its rendered error page under HTTP 502. Cloudflare replaces an origin 502/504 body with its own branded gateway page, so neither the human-readable reason nor the `builder-connect-error` BroadcastChannel handoff ever reached the browser — the popup showed a bare gateway error and the opener's polling loop kept spinning with no retry path.

  Upstream Builder failures in this flow now report `BUILDER_UPSTREAM_FAILURE_STATUS` (503), which CDNs pass through intact. `sendBuilderPopupErrorPage` is now the one way to emit a connect/callback popup error page and clamps 502/504 via `cdnSafeOriginStatus`, so a future call site cannot reintroduce a status the CDN swallows. The preview-relay callback and the Builder waitlist route carried the same defect and are fixed with it.

- f25256e: Keep Builder design-system indexing working for workspaces connected through Builder OAuth. Builder's `/design-systems/v1` routes still reject OAuth bearer tokens with `403 route_not_enabled`, so those calls now retry once with the workspace's Builder private key, and report an actionable failure naming the local `create-design-system` fallback when no key exists.
- e315691: Add `callActionWithRetry` for imperative client reads whose failure the UI has
  to render as a state. It applies the same transient-failure budget
  `useActionQuery` already uses, so a gateway blip against a cold backend no
  longer settles a page on an error over data that is about to arrive, while a
  deterministic refusal (400/403/404/409/500) and a timeout still surface on the
  first attempt.
- 7823ad0: Let nested command-menu dialogs dismiss before their parent dialog.
- 7823ad0: Allow command menus to label their input and compose custom content around the shared listbox with `renderContent` and `renderList`.
- b11c437: Show a calm credits limit message with a direct upgrade link.
- 1a6739c: Fix the Chat message feedback (upvote/downvote) icons only looking "selected"
  after a click instead of confirming the vote was applied. The vote was already
  submitted to the backend, but the buttons had no `aria-pressed`, no distinct
  post-submit confirmation state, and no accessible announcement. `ThumbsFeedback`
  now sets `aria-pressed` on both buttons, briefly pops the icon and announces
  "Feedback submitted" through a polite live region once the request succeeds,
  and ignores a stale response from an earlier vote if the user already switched
  directions before it resolved.
- 1bcd993: Tie the agent chat streaming caret to whether the run is actually live, so it no longer keeps blinking after a turn finishes or disappears while the agent is still working.
- 8ff0e18: `ORG_CREATION=closed` no longer falls back to letting the first authenticated user create the canonical organization when `AUTH_BOOTSTRAP_ADMINS` is unset or empty. Organization creation is now refused with a 403 until at least one verified bootstrap admin is configured and signs in.
- 25dc407: Make collaborative text and JSON seeding conditional on the state row still being absent, so a concurrent first writer is preserved.
- 8115012: Allow app routing for safe inline Markdown links so comment suggestion receipts preserve the active workspace.
- 8115012: Keep suggestion validation and feature flag reads on the active database transaction to avoid stalled local suggestion creation.
- 5b75762: Condense the turn-into-app skill guidance while preserving its scaffold failure safeguards.
- 09bcc96: Give a tool that stops on a missing integration something to click. `connectRequiredResult()` from `@agent-native/core/shared` is the shared shape a gated tool spreads into its own result, and chat renders a Connect control by matching that shape rather than by knowing the tool's name, so a newly gated tool gets the affordance without an allow-list entry.

  Dispatch app creation was the reported case: every Builder authorization failure collapsed into the transient `builder-error` reason ("try again in a moment") even when the real cause was a disconnected Builder account, so the agent narrated a dead end and the `builder-not-connected` Connect control that the create-app popover and `NewWorkspaceAppFlow` already implement could never render. `startWorkspaceAppCreation` (and `remix-workspace-template` through it) now classifies a missing Builder connection as `builder-not-connected` with a connect action attached, and keeps an unreadable credential store as its own retryable `credential-store-unavailable` reason.

  Because the renderer matches by shape, a card can arrive from an MCP server or a remote A2A agent, so the contract only accepts a root-relative path or an absolute http(s) URL as a connect target and drops anything else before it reaches an `href`.

  A Builder API call that comes back 401 now raises a `builder_not_connected` contract error instead of a plain one, so a credential revoked upstream also reaches the Connect action rather than retry prose. A 403 stays an ordinary error, since Builder also returns it for a Space membership problem where reconnecting is the wrong advice.

  The blocker card asks for a reconnect rather than showing a Connected badge, because Builder can revoke a credential upstream without that landing in the local connection status.

- 08324bc: Rework Content's overview docs page into the same format used by the Calendar and Chat docs rework: a "Try it out now" card linking to the live content.agent-native.com app, a "What it replaces" Comparison with explicit Before/After columns instead of a plain bullet list, and a Get started section that points to the Developer Guide's quick start. Also anchors the Developer Guide's Quick start heading so the overview page can deep-link to it, and retitles template-content-local-files.mdx to "Content: Local Folder Sources" to match the "<App>: <Page>" naming every other Content/Calendar/Chat sub-page uses. English source only — the locale translations for template-content.mdx and template-content-local-files.mdx still need a matching follow-up pass.
- 0932c87: Let command-menu consumers yield editable Cmd+K collisions to the focused editor.
- 54fcc27: Make sign-out discoverable from account settings and the command menu.
- e32e1d5: Show on filter and sort triggers when the list they control is narrowed, via the new `FilterTriggerIndicator` primitive.
- e16d172: Fix the "Share" item in the agent chat sidebar overflow menu silently doing
  nothing. It used the `requestAnimationFrame` overlay-open handoff by default,
  which races with the dropdown menu's own close/focus-restore cycle for a
  freshly-mounted popover — the same failure mode fixed for "All chats" in
  #4644. Share now uses the `"timeout"` handoff timing so the share popover
  reliably opens.
- cd5cc80: Claim ownerless organization-visible workspace apps for the first active organization.
- 0e42cd0: Allow Content's ProseMirror clipboard serializer import in SSR-stubbed builds.
- 0ab0047: Harden hosted A2A probing and workspace-origin credential requests.
- a57a72b: Bound Neon Drizzle transaction acquisition and keep hosted workspace registry authorization failures visible instead of silently falling back to an incomplete local app list.
- d7881ca: Prefill the Settings → Integrations search from the `q` URL parameter, so deep links can land with the relevant integration already filtered into view.
- 533fa38: Keep Google Calendar OAuth consent isolated from previously granted scopes for other Google services.
- acd9245: Fix the sign-in entry subtitle promising a create-account control that the view
  never renders. The magic-link entry view, the desktop identity gate, and the
  mobile sign-in sheet all hide the Create account / Sign in tabs because one
  email field both registers and signs in, so the subtitle now attaches both
  outcomes to the visible continue action instead of advertising a separate step.
- a5beff9: Command menus can clear their query before closing and customize focus restoration when Escape dismisses the menu.
- 3ae3a81: Fix the shared settings sidebar rendering the "automation" tab group in
  lowercase instead of "Automation", matching the Title Case convention used by
  the other group labels (Personal, Integrations, Workspace, Agent).
- Release all public npm packages with a patch version bump.
- ebb9680: Route path-inserted OAuth discovery to the matching workspace app.
- a228418: Replace the raw gateway apology and bare `invalid_request` code in chat errors with actionable copy. The gateway's internal-error envelope is now recognized by its own shape on every stop lane, and a malformed-request rejection caused by an attachment says which formats the model reads instead of quoting a provider wire field. The raw sentence and its error id stay in the error details.
- 14372c1: Rework the Apps → Plans docs (Visual Plans, Reviewing and Commenting on Plans, Events and Automations, Local-Files Mode and Desktop Sync, Extending Plan, Plan plugin and marketplace, PR Visual Recap) into the same focused format used by the Calendar and Content docs reworks: a What it replaces Comparison with explicit Before/After columns, a Steps walkthrough for Get started and Quick start, Callouts for warnings and gotchas instead of buried prose, and "&" replaced with "and" in titles and link text per Google's style guidance. Also retranslates the ar-SA, de-DE, es-ES, fr-FR, hi-IN, ja-JP, ko-KR, pt-BR, zh-CN, and zh-TW locale versions of template-plan.mdx, plan-plugin.mdx, and pr-visual-recap.mdx to match, and records the intentionally-untranslated wireframe mockup and code-comment strings in the i18n localized-docs baseline. template-plan-review-workflow.mdx, template-plan-automations.mdx, template-plan-local-and-desktop.mdx, and template-plan-developers.mdx have no locale mirrors at all — that gap is pre-existing, consistent with the same note made for other developer-guide pages during the Calendar and Chat docs reworks.
- 25dc407: Keep modified K shortcuts available to app commands instead of opening the command palette.
- aa7d7cb: Improve organization switching and member-group creation controls.
- 25dc407: Allow org queries to stay disabled for anonymous surfaces.
- 25dc407: Restore unsent chat drafts without fetching nonexistent server threads or losing composer text. Resume normal hydration after the server confirms the conversation.
- 25dc407: Retry unacknowledged collaboration updates without dropping concurrent edits or duplicating content, and resume failed teardown updates when the same editor reconnects.
- 6ba23d3: Show a tooltip on every icon in the collapsed app sidebar rail. Sidebar link components now forward refs and unknown props, so the tooltip triggers around nav links, nav groups, and the brand mark actually attach, and the compact org switcher uses the shared tooltip instead of a native `title`.
- 1233458: Use beta Dispatch SSO for Google sign-in from immutable Netlify deploy previews.
- 15cfe9d: Fix automations getting permanently stuck in the "Running" state and blocking
  every future run with "The automation is already running. No delivery was
  confirmed." The shared `lastStatus: running` lock is used by scheduled,
  event-triggered, and manual-only automations alike, but the periodic sweep
  that resets a stuck lock past the shared timeout only ever ran for
  cron-scheduled automations. Event-triggered and manual-only automations (for
  example a Slack automation with no cron schedule) fell through that
  schedule-only skip and never got the automatic reset, so a crashed or
  recycled worker left them locked indefinitely unless a matching event
  happened to arrive or someone retried manually after the timeout window.

  The sweep now runs for every automation resource on every scheduler tick,
  regardless of trigger type, and no longer touches the automation's run
  history when its own reset write loses a race to a concurrently-started run.

- 883a8b0: Stop a turn that ends on a failed tool call from reporting itself as a finished
  answer. The run manager treated only a _successful_ trailing tool result as an
  unfinished turn, so whether a run continued depended on whether some earlier
  call in the same turn happened to succeed. A turn whose tail was a failure
  terminated as a plain `done`, and the client could render only "The agent
  stopped after these actions ... without sending a final message" — the tool's
  real error, an expired handoff URL or a missing provider credential, never
  reached the user, and asking the agent to continue by hand was the only way to
  see it.

  A failed tool result now counts as an unfinished turn, so the run continues and
  the model reads and reports the error the way it does for any mid-turn failure.
  When a turn still ends there, the chat names the action that failed and quotes
  its error instead of pointing at the tool card.

- 5b75762: Support passing validated file and URL attachments to Builder workspace app creation runs.
- Updated dependencies [9f08f5d]
- Updated dependencies [cd40555]
- Updated dependencies [1f43d89]
- Updated dependencies [25dc407]
- Updated dependencies [e32e1d5]
- Updated dependencies
- Updated dependencies [657bba1]
- Updated dependencies [25dc407]
- Updated dependencies [6ba23d3]
  - @agent-native/toolkit@0.20.1
  - @agent-native/agentkit@0.2.1
  - @agent-native/recap-cli@0.5.31

## 0.179.0

### Minor Changes

- d3df729: Allow scoped page WebMCP capabilities to survive action discovery for signed-out visual-edit sessions.
- bd3e96e: Allow apps to choose the default state for user labs.

### Patch Changes

- 210c7d0: **Breaking (pre-1.0):** AgentKit protocol v2 intentionally rejects v1-only
  peers because the AG-UI envelope is not wire-compatible with the original
  Builder envelope. Upgrade the AgentKit client and server together, then rerun
  transport conformance before deploying a custom adapter. The deprecated
  `resolveApproval` API remains only as a source-compatibility bridge after both
  peers are on v2.

  Carry AgentKit runs over the AG-UI wire format instead of a Builder-only
  envelope. Overlapping events map onto native AG-UI event types, and the
  Builder-specific events travel as a versioned typed extension profile over
  `CUSTOM`, so a stock AG-UI client can read the stream while AgentKit consumers
  still receive fully typed domain events. Sequencing, replay cursors, and profile
  version negotiation are defined as explicit extensions because AG-UI specifies
  none of them. Approvals now use AG-UI's interrupt model: the Core transport
  exposes `resumeRun` with `resume` entries in place of `resolveApproval`. An
  approval interrupt terminally closes its protocol run, and `resumeRun` returns
  the distinct replacement run that carries the resolution and continued work.

- 210c7d0: Integrate AgentKit with Core through a formal adapter and
  first-party Agent-Native transport. Preserve replayable rich runtime events,
  action, context, access, audit, and trace metadata; expose truthful capability
  states and explicit failures; and support durable history, approvals, queue
  persistence, follow-up promotion, and streaming without a second runtime or
  thread store. Connect blocked runs to Core's trusted MCP catalog through typed
  connection requests and OAuth-safe continuation targets. Make generated Chat
  the production reference surface with a
  persistent composer, agent-authored suggestions, compact activity disclosures,
  workspace controls, stable follow-up streaming, and scaffolded local package
  resolution. Preoptimize compiled AgentKit Chat dependencies while preserving
  source-linked workspace HMR so generated apps remain responsive on cold,
  resource-constrained development hosts.
- 210c7d0: Introduce AgentKit as one public package with subpath exports for the protocol,
  headless client, HTTP transport, transport conformance, and React runtime
  (`@agent-native/agentkit`, `/protocol`, `/http`, `/conformance`, `/react`, and
  `/react/*`), where the root and `/http` entries stay React-free; a
  versioned, provider-neutral protocol; validated messages, runs, capabilities,
  approvals, activities, smart objects, uploads, actions, participants, tasks,
  custom content, and durable thread snapshots; and typed compatibility,
  cancellation, and error semantics. Add the headless client, resumable HTTP and
  SSE adapters, executable transport conformance, and composable React provider,
  hooks, slots, registries, semantic UI, safe streamed Markdown, run recovery,
  host-aware copy confirmation, capability-gated feedback and forking with
  visible mutation state, and durable queued-message promotion.
  Add typed, replay-safe contextual connection requests with host-controlled
  setup, retry, decline, and resumable-run handling.
  Choice prompts now offer a focused custom response by default, preserve that
  answer separately from predefined option ids across transports, and let hosts
  disable the affordance for deliberately constrained workflows.
  Completed activity groups now collapse to a duration-aware “Worked for…” row
  while preserving their expandable action history.
  Execution segments now settle at the first visible assistant output rather than
  the terminal run event, so response streaming time is not counted as working
  time and hidden reasoning does not prematurely end the work phase.
  Active execution segments now expose a duration-aware “Working for…” spine and
  cluster consecutive equivalent default tool activity without discarding trace
  detail or overriding host renderers.
  The entire chat frame now owns transcript scrolling while the inner transcript
  retains its constrained reading measure, so wheel input works from either gutter.
  Activity traces now share a protocol-level semantic taxonomy, render distinct
  icons for searches, reads, edits, commands, checks, MCP calls, connections,
  navigation, delegation, and approvals, and give the run-level work spine its own
  identity instead of presenting every operation as a generic tool.
  Run startup now becomes active before the first streamed event arrives, keeping
  rapid follow-ups in the durable queue instead of launching overlapping runs.
  Transcript following ignores queue-only state churn, follows queue-driven
  viewport resizing, distinguishes programmatic scrolls from deliberate history
  navigation, and avoids redundant scroll writes during sustained streamed
  output.
  Chat shells can now preserve accepted AgentKit runs across thread navigation,
  observe typed per-thread lifecycle state in surrounding chrome, show background
  activity in rails, and surface a newly submitted conversation before durable
  history catches up.
  Host chrome now distinguishes active execution from the pre-response working
  phase, so progress indicators settle when visible assistant output begins while
  queueing and cancellation remain active through the terminal event.
  Core and AgentKit now share one animation-frame-paced streaming primitive with
  adaptive backlog draining, incremental grapheme segmentation, reduced-motion
  support, background-tab catch-up, and stable memoized Markdown blocks, avoiding
  chunk dumps and whole-response reparsing during long answers.
- 210c7d0: Ship AgentKit as one package with subpath exports for the protocol, headless
  client, HTTP transport, conformance harness, and React runtime. The root and
  `/http` entries stay React-free, and an import-graph test fails with the
  offending file and specifier if that regresses.

  Gate capability-dependent UI on descriptors instead of the boolean projection.
  A capability the backend never reported is now `unknown` rather than
  indistinguishable from one it denied, `degraded` renders and surfaces its
  reason, and `unavailable` renders disabled, so a control is never offered that
  the client will reject or hidden when it would have worked.

  Report the four stream integrity failures a host cannot otherwise see —
  sequence gaps, duplicate events, runs that end without a terminal event, and
  queued follow-ups that are never promoted — through `onIntegrityReport`, which
  Agent-Native surfaces wire with `createAgentKitIntegrityReporter(surface)`.

  Remove the aliases that shipped a second way to do the same thing: `resumeRun`,
  `AgentThreadState.activeRunId`, `AgentTransport.getCapabilities`, the `error`
  render slot, and the thread scope's `resume`. Use `resubscribeRun`,
  `activeRunIds`, `discoverCapabilities`, `connectionError`, and `resubscribe`.

  Report `resumableRuns` as unsupported rather than degraded on the Agent-Native
  adapter. Replay is process-local and bounded by `x-run-replay-retention`;
  restart-safe resumption needs a durable event transport the adapter does not
  own.

- 32e7cf9: Keep branded sign-in cards clear of product screenshots on wide screens.
- 00c536f: Label the signed-out beta environment switcher as Beta.
- 8d144b8: Stop the automatic beta lane redirect from stranding a visitor on beta's sign-in page. Sessions are per-host, so signing in on a production host and being moved to beta produced a sign-in dead end; the automatic redirect is now marked as such, and beta undoes it once per tab when no beta session exists. Also corrects the Factory template's declared production URL, which pointed at a Netlify alias instead of its real production host.
- 8f4591e: The Design localhost bridge now proxies a live frame's navigation to the app's root path instead of answering it with the bridge's own control-plane manifest, so a router redirect or home link inside a visual-edit screen no longer replaces the app with JSON.
- 62b3489: The Design localhost bridge no longer exits when a proxied WebSocket connection is reset by the browser or the dev server; the daemon used to die with `read ECONNRESET` minutes after a visual-edit frame reloaded.
- 32e7cf9: Make the LLM connection step easier to find in the Getting Started guide.
- 32e7cf9: Limit queued chat image previews to four so large reference sets do not overwhelm the chat window.
- ecffde0: Make provider authorization failures actionable in chat.
- 06b904e: Reset the Connect Builder.io button after the auth popup is closed or cancelled without confirming credentials, instead of leaving it spinning until the 5-minute timeout. A short grace window still lets a slow-but-real confirmation land, and the button is retryable (or Custom keys is usable) without a page reload.
- bd3e96e: Return Builder design-system name conflicts as actionable 409 action errors.
- 64e6346: Add a reusable, action-backed executable suggestion lifecycle for reviewable resources.
- 8d657e0: Prevent duplicate completed-turn execution, keep dev checkpoints scoped to agent-edited paths, and harden eval and workspace runtime defaults.
- 29e7423: Center branded sign-in cards and match the homepage wave contrast.
- c7688dd: Give the chat-first rail one owner for active state so exactly one entry ever
  reads as active. `activeAppId` alone could not distinguish "no surface resolved
  yet" from "a nav surface is active with no app selected", so every app icon kept
  its in-color active treatment whenever Search Chats, Scheduled, Integrations, or
  New chat owned the main area. Search Chats was worse: it rendered outside the
  tablist with hover-only styling and no `ChatFirstPrimaryTab` member, so it could
  never show an active state at all.

  `ChatFirstPrimaryTab` now includes `search`, `ChatFirstAppsRail` accepts
  `activeTab`, and both the rail and the primary navigation derive their
  active/inactive presentation from the shared `chatFirstActiveSurface`,
  `chatFirstAppIconState`, and `chatFirstNavTabActive` helpers.

- 50c4f9e: Agent chat reliability: a bare HTTP 403 from the model gateway ("403 status code (no body)" / "Forbidden" with no structured code) is now classified as a transient provider rejection that is retried with backoff and never shown as a rejected credential; a turn takes at most one rate-limit-driven continuation and then ends with a clear `provider_rate_limited` error instead of chaining identical requests for minutes; sustained 429/529/transient-403 on the primary model falls back once to a sibling model; a continuation chunk re-fetching a read-only tool whose result was trimmed from context no longer counts toward the identical-call breaker; stale-run recovery is capped at three successors per turn and preserves the successor worker's last diagnostic stage.
- 5c40943: Clarify that Slack Event API webhook integrations require Socket Mode to be off.
- 333f6db: Clear stale Builder connect states when a callback attempt fails, so restarting the connection recovers instead of staying ambiguous forever.
- bd3e96e: Show a connection label instead of an unavailable model in the composer.
- b83d472: Clarify the difference between live voice chat and message dictation.
- 74ed644: Fix collapsed sidebar alpha badges overflowing their compact rail.
- 875f793: Fix three reported Content defects at their shared boundaries.

  `findConnectedMcpServersForProvider()` (new, from `@agent-native/core/mcp-client`)
  resolves the remote MCP servers a user or org has saved for one catalog
  provider, so an app-level status action can stop answering "not connected" for a
  provider that Settings shows connected. Any app that keeps its own provider
  credential registry alongside the MCP catalog had the same latent conflation.
  The provider host table moved to `@agent-native/core/shared/mcp-provider-hosts`
  so a server path can match provider URLs without importing the inlined logo data
  from the client catalog.

  `TaskListPasteNormalization` (new, from `@agent-native/toolkit/editor`) rewrites
  foreign checkbox-list HTML into the canonical `data-type="taskList"` shape
  before the schema parses it, so pasting a checklist from Notion or GitHub keeps
  its checkboxes instead of degrading to plain bullets. It is registered
  automatically whenever the shared editor factory's `tasks` feature is on.

  The shared block drag handle no longer opens its menu in the top-left corner of
  the window. `getBoundingClientRect()` answers an all-zero rect rather than null
  for a hidden, detached, or unlaid-out element, so the previous null-check never
  fired for the case that actually happens and the zero rect clamped the menu to
  the viewport padding. The menu now walks grip, block, and editor candidates and
  declines to open when none of them is laid out.

- 876ff38: Defer non-visible startup reads past first paint and gate pre-auth localization calls. Adds an opt-in `useAfterPaint`/`scheduleAfterPaint` client primitive and adopts it at the agent-engine status, MCP servers, Builder status, onboarding, and slot-install mount points. The onboarding dialog's three mount reads (`steps`, `dismissed`, `profile`) compose into one `/_agent-native/onboarding/summary` request, and the localization preference read plus the localization app-state write no longer fire without a session, which removes the signed-out 401 console errors on first visits.
- 97564cd: Add reusable AppSidebar in toolkit and core, support top-left configurable alpha badges, and update app layouts to match the new sidebar design.
- 71e22e1: Add canonical cross-app and lifecycle tracking signals across templates.
- 5a4f3e2: Limit database pressure health checks to the current database.
- e55a78b: `pnpm action <name>` now forwards to an already-running local dev server over loopback instead of opening the (single-process) local database itself, so it no longer fails with a PGlite process-lock error while `pnpm dev` is running.
- 022289f: Stop the fixed local `dev` environment badge from intercepting clicks on app chrome beneath it.
- d8bc438: Make the sign-in marketing panel readable in the light color scheme. The app name, tagline, description and feature list kept their dark-body colors, so apps that show the text panel rendered the copy at 1.09:1 contrast and looked empty.
- 53c4bf9: Keep standalone prompt composers full-width inside centered flex layouts.
- 316c901: Avoid grouping database pressure queries by a truncated prefix.
- a7a45a8: Fix Google sign-in being permanently blocked for cross-app SSO users with "This email has an unverified password account." JIT provisioning creates an unusable password credential plus an inert `agent-native` identity link, and the account-claim guard counted its own link as a competing third-party claim. The promote-to-Google path now accepts it (real third-party accounts are still refused), and an authority-verified federated identity is recorded as verified so pending invitations and domain auto-join are no longer withheld.
- c5a90f2: Preserve ordered and unordered lists in Markdown comment renders.
- 210c7d0: Use the fetchable SSR wrapper for Nitro's Vite development service.
- 4515fe2: Ensure generated workspaces can install node-pty on Linux by supplying its node-gyp build dependency.
- 64e6346: Keep transaction-scoped framework and app database reads on the active local PGlite transaction so review actions cannot stall the database.
- 048bbe1: Stop the usage dashboard from reporting zero spend for the signed-in user when usage rows carry no organization id. `token_usage.org_id` is filled from the request context, so recurring jobs, automations, and every row written before that column was populated are NULL, and the org-equality read filter hid them from a query already narrowed to that user. Unattributed rows are admitted only for the viewer's own usage; workspace roll-ups and admin-selected members keep strict organization equality, so unattributed spend is never claimed for an organization that cannot be shown to own it.
- 64e6346: Expose explicit collaborative document sync receipts for fresh server catch-up requests.
- b9bda76: Prevent repeated transient inline submissions, allow inline frames to shrink to content, route workspace apps to their authenticated homes, preserve sibling-app navigation from chat handoffs, and coalesce active-run cursor updates.
- 458f2c3: Let an attached photo work as chat context with no file storage configured,
  and stop reporting an unconfigured-storage condition as a size problem.

  The inline attachment cap was a single 1,048,576-char budget derived from
  OpenAI's `file_url` limit, but it was applied to image parts too. Images ride
  `image_url` / `image.source.base64`, where the ceiling is 5 MB (Anthropic) to
  20 MB (OpenAI), so any ordinary phone photo blew a limit that did not apply to
  it, was dropped before reaching the model, and came back as "too large to send
  inline for vision analysis". At the same time the pre-upload step told the
  agent to open the storage setup card, so one attached photo produced two
  unrelated and contradictory explanations, neither of which was true.

  The image and file budgets are now separate and live in one module, the
  model-visible placeholders quote the actual limit instead of leaving the model
  to invent one, and a missing storage provider is reported as a missing durable
  URL rather than an unreadable or oversized attachment. Attachments that are
  readable inline this turn now say so explicitly, and the storage card is only
  requested when an attachment genuinely could not be read.

- 587297c: Use GPT-Live as the default realtime voice transport with delegated app tools.
- f17362f: Clear framework auth cookies from the CHIPS partition they were set in, so logout cannot leave a live session cookie behind, and re-resolve the client session when a request comes back 401 instead of painting a generic load error.
- Release all public npm packages with a patch version bump.
- 27c0d16: Show an agent integration as connected as soon as the user returns from its
  OAuth authorization. The callback redirects the popup rather than the window
  that opened it, and the shared QueryClient deliberately disables
  `refetchOnWindowFocus`, so the integrations list kept rendering "Connect" for
  an integration that was already connected until the page was reloaded. The
  `["mcp-servers"]` query now revalidates on focus, visibility, and connection
  completion for as long as the server will still accept that authorization,
  which covers every OAuth connector in the catalog rather than one provider.

  Rename the Builder Publish connector to "Builder.io Publish". Onboarding
  connects a Builder.io _account_ for model credits one screen before the
  integrations picker, and a row labelled plain "Builder.io" with a "Connect"
  button read as that account having failed to connect.

- 4b12f1c: Explain the real constraint when an MCP OAuth connection uses the wrong scope, and stop offering a personal connection for workspace-only integrations like Builder.io.
- 4515fe2: Settings gets a top-level API keys tab for every app, with a provider-tile empty state and a "+ New" menu that searches the keys the app declares or adds a custom one; the Integrations tab becomes one alphabetical provider list (MCP, messaging platforms, and Email together) with Builder.io featured at the top, and the two tabs link to each other. The Dispatch Vault uses the same "+ New" key picker. OpenRouter, Google Gemini, Groq, Mistral, and Cohere keys are registered so they appear wherever keys are added.
- c45df09: Fix `open_app` embeds so a bare `view` resolves through the app's own open-route resolver instead of a synthesized `/<view>` path, which 404'd both the embed iframe and the host's "open outside the frame" fallback link.
- 64e6346: Allow authors to amend pending suggestions while preserving discussion and durable revision history, with revision checks protecting concurrent review decisions.
- 94e99a0: Polish spacing and alignment on the local development sign-in screen.
- b4cc6fe: Agent chat: a `permanent_precondition` stop now leads with the concrete reason from the tool error ("mutate-dashboard can't run yet: Requires editor role on dashboard … (have viewer)") instead of a generic "needs a setup step" sentence, for both the user-facing headline and the tool result the model sees.
- bd3e96e: Use the shared serverless Chromium runtime for Design exports and copy it for apps that declare Playwright directly.
- 210c7d0: Keep Vite development recovery scoped to optimizer failures so React Router route-module errors recover through the shared Agent-Native route boundary without reloading durable Chat URLs in a loop.
- 210c7d0: Exclude local runtime database files from the development watcher to prevent repeated page reloads from interrupting Chat navigation and streaming.
- 7a9238c: Support `.eml` chat attachments and present upload errors in a compact, dismissible banner.
- 32e7cf9: Continue incomplete streamed action calls when the provider ends with assistant prose instead of a completed tool call.
- 8e38a3a: Load app and workspace environment files before release migrations choose their database.
- 9c01acd: Recover unclaimed background chats from the durable scheduler, including when recurring jobs are disabled. Preserve retryable dispatch payload reads and ordered run event persistence so missing events cannot become a successful completion.

  Report guardrail stops and exhausted empty responses as failures, stop workers when required prompt preparation times out, and preserve provider-requested retry delays from Builder HTTP responses.

- c124091: Rename the user opt-in feature preview surface from Experiments to Labs.
- 64e6346: Expose review reactions and personal thread preferences through the shared read/action hooks, preserve independently updated preferences, and honor muted threads when delivering reply notifications.
- 1f2682d: Keep the client session gate retrying for a 30s wall-clock budget instead of four attempts, so an instantly-failing session endpoint no longer shows "We couldn't reach the server to confirm your session" about six seconds into a cold start. A read superseded by a cache invalidation is now tracked separately from an unreadable one and no longer spends the budget.
- 26d7ae8: Register Drizzle-opened PGlite transactions with the shared exec so queries made through getDbExec() inside a getDb().transaction() callback no longer deadlock against the main PGlite connection.
- 64e6346: Make suggestion creation and decision retries converge safely, and batch suggestion history reads.
- 64e6346: Stop retired development server instances from retaining agent sweep timers and MCP settings listeners after hot reloads.
- 5c40943: Stop the full workspace app process tree before retrying a failed local server.
- 2f1c3f6: Export `getSuggestionByCreationKey` so app-owned suggestion wrappers can resolve an existing idempotency receipt before rebuilding a proposal.
- 64e6346: Include editor transform and schema exports in browser-only SSR stubs so serverless Content builds succeed.
- 210c7d0: Resolve transitive local workspace dependencies through the same Vite source aliases as their consumers, preventing Chat SSR failures during local development.
- Updated dependencies [210c7d0]
- Updated dependencies [210c7d0]
- Updated dependencies [210c7d0]
- Updated dependencies [743039f]
- Updated dependencies [bd3e96e]
- Updated dependencies [b83d472]
- Updated dependencies [875f793]
- Updated dependencies [97564cd]
- Updated dependencies [64e6346]
- Updated dependencies [64e6346]
- Updated dependencies [a30a54d]
- Updated dependencies [587297c]
- Updated dependencies
- Updated dependencies [210c7d0]
- Updated dependencies [7a9238c]
- Updated dependencies [ccad889]
  - @agent-native/agentkit@0.2.0
  - @agent-native/toolkit@0.20.0
  - @agent-native/recap-cli@0.5.30

## 0.178.1

### Patch Changes

- 35eb1e6: Preserve the Design "Make this a real app" waitlist use case for Forms routing.
- 1f6d412: Propagate request continuations to actions so background cache writes can finish reliably.
- 2a2f929: Make the Builder.io free credits card header in first-run setup start the
  activation flow. The header arrow looked like the card's affordance but was
  decorative, so clicking it did nothing while the neighboring "Use my own keys"
  card was clickable end to end.
- 2b9e4aa: Keep the All chats history popover open when launched from the agent panel menu.
- e5364ac: Keep request-independent login pages on the local auth surface for PR preview hosts.
- 4676e71: Show popular OpenRouter models in the chat picker and preserve custom selections.
- b7c56a1: Settings → Integrations → Keys now reports the value each app actually uses and where it comes from (personal, workspace, Vault, or environment) instead of only the row it wrote itself, so keys synced from the Dispatch Vault no longer look unset. The "+ New" menu keeps a custom-key row visible and turns typed text into a custom key. The Dispatch Vault add/edit dialogs are key-first, and its access card explains how apps see Vault keys.
- Release all public npm packages with a patch version bump.
- 7eebc21: Open MCP OAuth setup in a new tab so the current app stays available.
- 6a0f973: Preserve exact pending action inputs when resuming an approved tool call.
- facb1ed: Preserve the prerendered Netlify root shell for explicitly public apps.
- 63f77f0: Prevent Cmd/Ctrl+K from reaching an outer host while a command menu input is focused.
- 0fcdb36: Keep the command picker above navigation drawers by using the shared dialog stacking order.
- 63bc52e: Keep the Builder connect OAuth callback on the preview origin the popup was opened on. In a workspace deploy behind a Builder-hosted preview, the callback origin resolved to the loopback workspace gateway, so Builder returned the authorization code to the visitor's own machine instead of the preview server holding the pending flow, and the connect popup failed with "No active Builder connect flow found. Restart the connection from Settings."
- b3262c3: Remove Sentry source maps from production build artifacts without blocking deploys when their upload fails.
- b7c56a1: Harden security across CLI action runners and scheduling actions: safely tokenize and quote CLI arguments in fallback action routes to prevent shell command injection, require viewer access on routing form responses, and enforce access checks on event type ID queries.
- 0dc7290: Simplify device authorization screen by removing the redundant accordion heading and toggle, and using Tabler terminal icon.
- d986fe3: Add Turn Into App as a built-in exported skill, installable through `agent-native skills add turn-into-app` and shown in the interactive skill picker, alongside `an`, `visual-plan`, and the other framework skills.
- facb1ed: Warm the grouped and per-client-loader `.data` URLs React Router requests during navigation.
- 35eb1e6: Shine the running "Working" chat status label so long turns still look active.
- Updated dependencies [35eb1e6]
- Updated dependencies [4676e71]
- Updated dependencies
  - @agent-native/toolkit@0.19.7
  - @agent-native/recap-cli@0.5.29

## 0.178.0

### Minor Changes

- 8acd379: Add user-controlled experiments to shared settings, search, and action surfaces.
- 46391ca: Store the rendered HTML/text body of every transactional email send alongside the existing send-log record, and show it in the Dispatch send log detail dialog so an org admin can see exactly what was sent, not just the redacted provider request. Magic links, password-reset/verification links, JWT-shaped tokens, and OTP/verification codes are redacted from the body before it is persisted, since `email_log` is org-admin readable. The list query never returns bodies (fetched lazily per row via a new `get-email-log-body` action once a row is opened), and the sandboxed HTML preview now carries a restrictive CSP so a body can't load remote tracking images/styles.

### Patch Changes

- e8b291e: Use the shared mouse-reactive wave animation as the branded auth background across all templates.
- 632665b: Allow apps to register custom BCP-47 locales with catalog metadata and English framework fallback.
- b21d29c: Clarify first-run capability requirements, make the Builder services popover a bulleted list, and let users skip manual key setup.
- 92297ec: Show the Builder reconnect path when an OAuth-backed gateway request returns a bare 403.
- e57a58a: Let app history restores prepare pending edits and apply the committed result before chat reports success.
- 0a64d41: Remove unused `p-limit` dependency and dead unexported `usePausingInterval` hook.
- 09ec5c0: Keep docs links on client-side navigation without intercepting non-app same-origin paths.
- 094cc5b: Set a fast interaction-feedback standard across generated Agent-Native app instructions and shared frontend guidance.
- b6bd189: Suppress telemetry for `+autoz` QA identities across the shared tracking paths.
- 840cb6c: Add recipient, sender, and template inclusion and exclusion filters to the transactional email send log action and Dispatch controls.
- 8fafe18: Keep the email verification resend countdown visible and current until it expires.
- 804113d: Enforce the package's Node.js 22.22.0 minimum in the CLI before scaffolding.
- d7408c3: Fix trigger error caching and webhook retries, fail closed on unreadable turn budgets, verify process run failure terminal status, optimize extension list queries, and validate Google service account token_uri against SSRF.
- 4822dad: Keep workspace app discovery and A2A calls working on protected Vercel previews.
- 554c771: Keep share dialogs readable while additive migrations are pending, and let
  ordinary iframe pages load cross-origin subresources. Improve new-project setup
  and Slack identity recovery guidance. Keep Cloudflare Workers builds below the
  static-header rule limit, allow local Ollama endpoints on local non-production
  servers, surface provider-setting errors, keep one PGlite client across dev
  reload realms, permit the optional terminal build in fresh scaffolds, and
  clarify standalone deployment.
- 4822dad: Keep standalone usage metrics visible when token usage has no configured app identity.
- 4822dad: Preserve Vite assets for colliding workspace app ids and reconcile deployed app registry records.
- 5c1b5e0: Fix the default social/OG image's advertised MIME type to match the actual asset (JPEG, not PNG) via a new `AGENT_NATIVE_DEFAULT_SOCIAL_IMAGE_TYPE` export, and add the guard's documented opt-out pragma to the fixed brand-palette color literals in the OG image generators.
- d26705c: Use Google’s canonical identity scopes for browser sign-in.
- 74c9585: Restore organization scope for legacy connect tokens that predate the JWT org claim.
- Release all public npm packages with a patch version bump.
- 999dc70: Keep application-owned job YAML when updating an existing automation. Status, enable/disable, and schedule writes patch named keys instead of rebuilding the markdown from known fields.
- 6e02aa4: Reject failed or incomplete provider-save responses, display the confirmed saved model, keep fallback provider/model pairs consistent, and keep provider controls reachable in narrow viewports.
- 8f0c972: Record when a share notification was actually emailed (`notified_at` on share
  tables) so follow-up email can tell a deliberate share from a silent access
  grant.
- e57a58a: Keep Cloudflare SSR builds compatible with current Yjs editor imports.
- bc67356: Fix a crash on the auth/signup page (`NotFoundError: removeChild`) caused by the ocean background's dynamically-loaded renderer chunk sharing tuning/color modules with the auth entry chunk, which made the browser re-import and re-execute the entry chunk's hydration a second time. The shared values now live in their own module, and hydration is guarded to run only once as a backstop.
- 9b801b6: Preserve organization scope when HTTP actions authenticate with an MCP token.
- dffb4b8: Refresh page-local WebMCP clients when an in-app browser reconnect replaces the model context.
- de384ae: Preserve complete structured MCP action results for clients without inline apps, so mutation receipts remain available when display text is shortened.
- 4822dad: Restore Dispatch access for all authenticated organization members.
- d1d8495: Preserve mounted app routes across settings navigation and surface failed Builder connection authorization immediately.
- e89b114: Keep Google and email authentication as the only visible sign-in choices while optionally bootstrapping a Dispatch session and local cross-app session after sign-in. The handoff uses a short-lived, one-time server-side handle and preserves existing local accounts and cookies.
- de384ae: Include core actions in the agent tool catalog when an app supplies a static action registry, so audit history remains discoverable while respecting disabled framework tool groups.
- 6b397ca: Create Builder projects from the `agent-native-starter` template by default while preserving the deprecated repository-backed project helpers.
- be49675: Ignore malformed runtime database URL aliases and fall back to a usable database URL.
- d3386d0: WebMCP no longer excludes an action just because it declares `needsApproval`. The action stays discoverable, and a call is refused with an `approval_required` error telling the caller to ask the user to confirm in chat only when that call's actual arguments trip the predicate.
- Updated dependencies [e8b291e]
- Updated dependencies [4915b82]
- Updated dependencies
- Updated dependencies [3bde94f]
  - @agent-native/toolkit@0.19.6
  - @agent-native/recap-cli@0.5.28

## 0.177.1

### Patch Changes

- 48a4eca: Add a durable audit trail for every transactional email send attempt. The shared `sendEmail()` transport now records the outbound request payload (with auth links and message bodies redacted) and the raw provider response/status for both successes and failures, so Dispatch can show exactly what was sent, to whom, and why a send failed. The `list-email-log` action gained filters for recipient, sender, status, provider, and date range with stable pagination, and a new searchable "Send log" section was added to `/admin/transactional-email`. Magic-link sign-in emails are now tagged with a `core.magic-link` template id so they show up alongside other auth emails in the catalog and send log.
- 48a4eca: Record request payload, response status, and response body on every email send log entry, and support filtering the send log by recipient, sender, status, provider, and time range.
- 5c0e4c7: Fix duplicate clear ("x") icons in the Settings and Agent page search bars by hiding the browser's native WebKit search-cancel button on inputs that render their own custom clear button.
- Release all public npm packages with a patch version bump.
- 7a24645: Let multi-organization users choose which organization an MCP OAuth connection is authorized for.
- 050fad2: Keep mobile OAuth session cookies on the callback response and detect completed magic-link sessions in the auth page.
- a6fb3c6: Remove the "Sign in with Agent-Native" browser login option and automatic SSO handoff from auth pages.
- d891beb: Add server-backed search to the organization member list and hide role editing
  from admins to match the owner-only role policy.

  Show an error with a retry action when members cannot be loaded, instead of
  presenting failed searches as empty results.

  Keep a debounced member search on its first page when pagination is used while
  the new query is pending.

- c050912: Search fields that draw their own clear button no longer also show WebKit's native cancel widget, so only one clear control renders.
- e5e6962: Request Builder OAuth scopes covering agent execution, browser connections, assets, projects, and design systems; use OAuth-first authorization (with legacy private-key fallback) across the Builder browser, design-system, asset-deletion, and Fusion APIs; and surface actionable reconnect errors instead of generic failures when a Builder grant needs re-authorizing.
- Updated dependencies
- Updated dependencies [58d9dc3]
  - @agent-native/recap-cli@0.5.27
  - @agent-native/toolkit@0.19.5

## 0.177.0

### Minor Changes

- cc2a915: Standardize framework persistence on PostgreSQL. Local development uses PGlite,
  hosted deployments use PostgreSQL, and the database client, schema, migrations,
  templates, docs, and tooling now target PostgreSQL directly.

### Patch Changes

- 92c5992: Add Sigma's remote MCP server to the integration catalog with OAuth setup guidance and branded logo support.
- b804f4a: MCP/WebMCP instructions now advertise the app's key tools from
  `initialToolNames` (override with `mcp.keyToolNames`) and name `view-screen`
  literally. MCP tool results keep the deep link and surface
  `nextRequiredAction` as "Next: …".
- 6c84a09: Automatically register template WebMCP actions on public and private app
  surfaces, with an explicit opt-out for exceptional shells.
- 464c3fc: Expose linked design-system context consistently to external MCP and WebMCP agents.
- cef8c06: Group organization switcher actions into clearly labeled workspace, account, organization, and tools sections.
- 52944fb: Load the tracking registry lazily from the action lifecycle wrapper so `@agent-native/core`'s browser entry no longer pulls `server/deploy-environment` and the database client into client bundles, which crashed the Slides deck editor at load. A test now walks the browser entry's static import graph and fails on any server-only module.
- cef8c06: Add opt-in persistent agent sidebar toggles, customizable toggle icons, and hideable inline collapse controls.
- 4ca5522: Expose the current sync-event batch to action invalidation predicates so apps can keep cache refreshes narrowly scoped.
- cef8c06: Route Clips' shadcn UI primitives through the shared Toolkit while preserving its intentional line-tab variant.
- 71ebb30: `loadAgentDesignSystemContext` returns a bounded summary on reads and the full design-system context only when asked (`{ full: true }`); an unreadable link now says whether retrying can help.
- 2ab0a5e: Fix extension/slide content patches ending the agent's turn on the first text
  mismatch instead of letting the model retarget. Extension and slide literal
  find/replace edits now fall back to whitespace-flexible matching (tolerating
  re-indentation and CRLF/LF differences), report the closest-matching lines
  when nothing is found, and flag more than one match as ambiguous instead of
  silently patching the first one.
- 98a61a0: External MCP/WebMCP surfaces now hide turn-ending in-app question actions (`endsTurn: true`) by default and accept tool inputs/results up to 500,000 characters, so external agents author and save whole screens, decks, and documents directly instead of stalling on an in-app answer or hitting the old 20k/50k character caps.

  The page-local WebMCP action bridge now sends the calling browser tab id (`X-Agent-Native-Browser-Tab`, the header the action routes resolve into `getRequestRunContext()?.browserTabId`), so `readAppStateForCurrentTab` scopes navigation and selection reads for a WebMCP call to the tab that made it instead of whichever tab last wrote the global key.

- cb3a95f: Add opt-in canonical organization federation across Agent-Native app deployments.
- 8199216: Add an optional `exhaustedDraftPrefix` to `AgentLoopFinalResponseGuardResult`. When the final-response guard's retries are exhausted, an app that sets this field keeps the model's non-empty draft and prepends the prefix instead of replacing it with `fallbackMessage`; an empty draft still falls back to `fallbackMessage`. Apps that don't set the field keep the existing replace behavior.
- 2815f2a: Make the Builder free-credits service list open when users click "+8 more" during onboarding.
- 324b27e: Fix org creation and SSO login failing with `value "<epoch ms>" is out of range for type integer` by widening `organizations`, `org_members`, `org_invitations`, `app_member_roles`, `workspace_apps`, `identity_sso_flow_state`, and `identity_sso_jti` millisecond-timestamp columns from `INTEGER` to `BIGINT`. Also corrects the Drizzle schema for these tables plus `chat_threads`, `email_log`, and `app_secrets`, which declared their (already- or now-)BIGINT timestamp columns as `integer(...)` — silently mistyping them as `number` when node-postgres actually decodes `BIGINT` as a string.
- 9e6f642: Pass the input shape expected by the active WebMCP host adapter, including the
  Codex page adapter.
- aa4f7b6: Steer WebMCP clients toward direct mutations when current selection or item
  context already identifies a focused edit target.
- bea5bbd: Update the package README with the current Agent-Native positioning, quick start, architecture, and app examples.
- 7b19c49: Add an authenticated compare-and-set application-state route for race-safe browser acknowledgements.
- a22a313: `/_agent-native/health` reports `database.runningApp` and only claims
  `identityMismatch` when the runtime can derive its own app identity; a hosted
  bundle that resolves no slug/id reports the gap instead of blocking every
  production cutover. The deploy smoke check warns on identity mismatch for this
  rollout rather than failing.
- 30b1941: Add `summarizeHtmlStyles` and `formatHtmlStyleSummary` to `@agent-native/core/shared` so a current-screen read can print the style vocabulary shared by sibling HTML fragments (backgrounds, text and accent colors, fonts, heading sizes) and an agent editing one item matches the others instead of inventing values.
- cef8c06: Allow apps to place the shared environment badge in an inline brand slot and opt out of the provider-level badge.
- f11c6be: Keep the cached app shell loader from flashing during client hydration.
- 42f5fc3: Job and automation status writes keep application-owned frontmatter (such as a Factory Slack channel) instead of dropping those YAML extras when a run completes.
- 85582cb: Make Agent-Native OpenTelemetry spans parent correctly under each agent run and
  export bracketed model calls as live per-call spans.
- Release all public npm packages with a patch version bump.
- bb13ba4: Use the shared branded background for generated Agent-Native OG images.
- cef8c06: Keep organization switching and management actions together, ordered with member invitations before settings and organization creation.
- a7634e2: Use the docs homepage WebGL halftone field for shared public-page backgrounds.
- 434fbb2: Add flag-gated silent browser identity handoff across canonical hosted apps.
- 1852196: Skip unchanged dashboard writes and history snapshots so autosave stays frequent without creating duplicate revisions.
- 0d68c54: Allow long-lived operation groups to coalesce remote undo entries.
- 4c25e85: Fix desktop terminal colors and app surface loading behavior.
- df9cfb2: Prevent Workspace settings from flashing Builder connection actions while status loads.
- 2ab0a5e: Stop a tool call on the first failure, instead of retrying it three times, when its error text embeds a nested A2A/ask_app delegation's own permanent-precondition marker ("needs a setup step outside this turn" or "code: permanent_precondition").
- 056e5f2: Remove obsolete built-in template Wrangler deployment artifacts and guidance now that first-party sites use Netlify.
- 58d613a: Revalidate the current session before automatic beta redirects.
- 859a891: Inject the session-replay iframe bootstrap at the first `</head>` that is real
  markup rather than the first one anywhere in the string. A preview document
  that inlines a script whose source mentions `</head>` had the bootstrap spliced
  into that script's body, which unterminated a string literal and let the
  bootstrap's own `</script>` close the host script early — the whole inlined
  bundle then failed to parse and the preview silently lost every interaction.
- b542ff2: Allow explicitly authenticated custom routes to reuse connect-minted MCP bearer sessions.
- 9e54b12: Add canonical lifecycle and action-level analytics tracking across framework apps.
- 96cb0c5: Scope agent context, navigation, WebMCP actions, and sidebar chat state to the active browser tab.
- 801aedd: Preserve composed object input schemas while adding the explicit root object type required by MCP tool discovery.
- cef8c06: Allow apps to add low-frequency utility links to the shared organization switcher menu.
- 29bfdbc: Surface a failed Builder connection-status read instead of leaving the
  first-run "Activate Builder.io free credits" CTA silently inert. `statusResolved`
  only flips on a successful status response, so a 404, a 500, or the 10s abort
  left the button fully styled and dead for the rest of the session with nothing
  rendered and nothing logged.
- 4c0dd7a: Warm the root route data endpoint when it enters the viewport.
- c5b58a7: Make focused WebMCP edits self-correcting by advertising required fields and preserving safe action contract errors.
- 947a973: Remove the `window.__agentNativeWebMcp` page helper when the last WebMCP registration stops, report an honest failed status from `ready()` when no registration exists, and keep same-origin `{ origin }` calls on the normal page listing so the polyfill does not reject them.
- 47ceaf2: Publish a `window.__agentNativeWebMcp` page helper for browser agents that wraps readiness, discovery, the host input contract, stale-descriptor retries, and pending handles for short evaluators; register WebMCP tools concurrently so a hidden browser pane no longer pays one throttled timer wake-up per tool; and re-poll the sync transport after WebMCP writes so the UI repaints without a reload.
- Updated dependencies [e29fee8]
- Updated dependencies [cef8c06]
- Updated dependencies
- Updated dependencies [73c36ce]
  - @agent-native/toolkit@0.19.4
  - @agent-native/recap-cli@0.5.26

## 0.176.5

### Patch Changes

- 345fcd7: Allow signed Creative Context background processors to bypass session auth and
  cover both processor HMAC routes.
- 1670de6: Fix a cold-start latency bug where `/_agent-native/auth/session` (and the
  other early auth/sign-in routes) waited for the entire default-plugin
  bootstrap chain — agent-chat, org, integrations, and every other unrelated
  default plugin — before Better Auth even mounted. The default (non-BYOA)
  branch of `createAuthPlugin` now marks its own routes ready and mounts
  Better Auth the same way the BYOA branch already did: without serializing
  behind `awaitBootstrap`. Better Auth and the DB client are lazy singletons
  that only need the database reachable when a request actually runs, not
  anything the rest of bootstrap sets up.
- d729669: Auth marketing pages always place the "New to {app}? Learn more" link in the bottom-right corner. Removed the `learnMorePlacement` opt-in that only `slides` and `calendar` set — every app now shares the same layout.
- 938400f: Initialize the page-local WebMCP polyfill when native WebMCP is unavailable.
- f082ec8: Expose default MCP guidance and human-readable action titles across WebMCP and MCP metadata.
- 3e53f82: Clear stale browser-session WebMCP tools when live discovery fails.
- 7dccc22: Make external AI hosts discoverable from Integrations and route familiar Claude, OpenAI, Codex, Cursor, and Grok names into one shared MCP setup flow.
- 345dc58: Export `deleteAutomationRuns` so apps can clear reusable automation history when deleting scoped jobs.
- 8d2e8d8: Allow review composers to hide the human comment action when a host provides a dedicated agent workflow while keeping implicit submission aligned with the visible action.
- 2b25c01: Keep desktop UI and terminal chats in the same sidebar surface with scoped terminal workspaces and friendlier Claude errors.
- 1670de6: `/_agent-native/health/google` now probes the actual configured redirect URI
  against Google, not just the client id/secret. `redirect_uri_mismatch` — the
  most common real-world Google OAuth failure — used to be invisible to this
  health check; it now shows up as `redirectUriStatus: "mismatched"` and pages
  (503) alongside the existing `status: "invalid"` case, gated so a managed pair
  intentionally left unregistered (declared `managedConnection` other than
  `"required"`) doesn't false-page.

  `/_agent-native/identity` and `/_agent-native/embed/start` (the workspace-app
  SSO and MCP App embed handshake routes) are now registered synchronously
  before the DB-dependent bootstrap chain, alongside `/ping` and `/health` —
  previously a cold function made the desktop/mobile shell's embed handshake
  wait 4-5s for unrelated init before first paint. Security response headers
  and the framework CORS middleware moved earlier with them so both routes
  still get baseline protection.

  `/_agent-native/health` also reports an additive
  `alerts.chatHealthSlackWebhookConfigured` boolean so an unconfigured
  `NOTIFICATIONS_SLACK_WEBHOOK_URL` — which silently no-ops the chat-health
  outage alert — is visible instead of only discoverable by nobody getting
  paged during an outage.

- 1027d81: Re-registering an agent engine no longer keeps its previous priority slot.
  `Map.set` on an existing key preserves the original insertion position, so an
  engine re-registered over an earlier one silently stayed wherever it first
  landed. Engine detection walks that map in order, which left a stale entry
  ahead of Builder and read a provider key on the path that is supposed to
  resolve without touching one.
- 1466345: Nudge users toward their host agent chat from prompt popovers and shared
  sidebar surfaces.
- acf64f9: Keep auth marketing previews flush to the viewport, add a softer preview shadow, and show verification copy in light mode and local development flows.
- 9528d62: Fix the auth marketing screenshot blur, which was set to 0.3px instead of the
  intended 3px.
- ea85886: Fix Builder personal access token uploads by including their target space.
- 9c3eded: Allow Builder resumable upload retries to cancel stale GCS sessions.
- 765f263: Fix an infinite redirect loop when an app sets `homePath: "/"`. The auth guard
  served the framework login document at `/` whenever marketing content was
  configured, but for a root-home app `/` is the authenticated app shell — so a
  signed-in visitor was bounced from `/` to `/` forever. The guard now serves the
  app shell at `/` (letting the client session gate own sign-in) when the app home
  is the root, and only serves the login document there for apps whose home is a
  separate path.
- 0a1317c: Keep Core and Creative Context in one Node-style Nitro server chunk to prevent standalone cold-start failures.
- f44279a: Fix WebMCP action execution when hosts omit an abort signal.
- 3d73d24: Focus the agent sidebar composer when a user opens it.
- 1670de6: `/_agent-native/health?strict=1&schema=1` no longer reports a deploy healthy
  when it silently fell back to a local database, and its schema probe now
  covers Better Auth's own tables. `runDatabaseSchemaHealthCheck` requires
  `user`, `session`, `account`, `verification`, and `jwks` whenever auth is
  enabled (skipped only when `AUTH_DISABLED` is set), so a missing `jwks` table
  now shows up as `schema.ok: false` instead of only surfacing as a 500 on the
  Better Auth route. The response also carries an additive `auth` object
  (`baseUrlHost`, `requestHost`, `hostMismatch`) so a probe can tell a
  configured production host apart from the host actually being served.

  `getDbExec()` now throws a typed `HostedRuntimeLocalDatabaseError` instead of
  silently opening a local PGlite data directory when a hosted function invocation (not
  a Netlify build step, which also sets `NETLIFY=true`) resolves no database
  URL — a serverless instance's local filesystem is ephemeral and per-instance,
  so this was a deploy that looked green while quietly running on throwaway
  data.

  Adds `scripts/smoke-check-health.ts`, used by the prebuilt Netlify deploy
  workflow's smoke-test step to assert the health body (readiness, dialect,
  schema, and — for production — the host match) instead of only the HTTP
  status code, and to check the Better Auth `jwks` route returns real keys.

- 1670de6: The LLM-completion retry loop now honors a provider's `Retry-After` header
  (seconds or HTTP-date, capped at 60s) instead of always sleeping a fixed
  exponential backoff. `classifyProviderError` parses the header (reusing the
  provider-api quota governor's parser via a new shared
  `packages/core/src/shared/retry-after.ts` helper) and the engine error/stop
  event shape carries the result as `retryAfterMs`. The retry loop's sleep and
  its run-budget estimate now use the same number, so a 429 with a longer
  provider-requested wait either waits that long or — if it would not fit the
  remaining run budget — surfaces the error instead of silently truncating the
  wait.
- 4fa738a: Improve local authentication and Builder connection onboarding.
- 1670de6: Log the real Better Auth error code/message and report it to Sentry before
  sanitizing the direct Better Auth handler's error responses, so a
  misconfiguration like `INVALID_ORIGIN` is visible in logs/Sentry instead of
  only showing the generic public error message.
- d5506c1: Include Google Contacts scopes in the reusable Gmail workspace connection so Mail contact autocomplete can read saved and other contacts.
- Release all public npm packages with a patch version bump.
- 1670de6: `decodeOAuthState` no longer returns a success-shaped object on a missing,
  tampered, or malformed OAuth `state` parameter — it now returns a
  discriminated `{ ok: true, ...payload } | { ok: false, reason, redirectUri }`
  result, so a bad-signature or corrupted state (e.g. a rotated
  `OAUTH_STATE_SECRET`/`BETTER_AUTH_SECRET`) can no longer be silently processed
  as an anonymous plain sign-in with owner/org/desktop context dropped. All 13
  callers now check `ok` and log a structured
  `[agent-native][oauth] state decode failed` warning (via the new
  `logOAuthStateDecodeFailure`) before falling back to their existing OAuth
  error page.

  `checkGoogleSignInCredential` and `checkGoogleManagedCredential` accept an
  optional `redirectUri` and, when supplied, also probe Google's authorize
  endpoint (`probeGoogleRedirectUri`) to classify it as `registered`,
  `mismatched`, or `unknown` — the credential-only token-exchange probe used a
  constant fake redirect URI and structurally could not detect
  `redirect_uri_mismatch`, the most common real Google OAuth failure.

  `describeGoogleSignInCredentialPairs` gained test coverage confirming
  `mismatched` is a plain fact about the two credential pairs, independent of
  credential mode.

- ba865ef: Keep scheduler status writes from dropping job frontmatter the editor owns. Let Factory claim and queue recovered folder jobs that lost domain or appId tags.
- 8ff5fe7: Expose safe public actions through page-local WebMCP and provide a reusable
  registration component for custom app roots.
- 41c7ebb: Restore the auth marketing link and refine its responsive, themed screenshot layout.
- eb59867: Update the default Agent-Native OG image template: new monochrome logo mark, solid `#0A0A0A` background (grid pattern removed), and updated title/accent text colors.
- d5506c1: Put recommended guided-question choices first and preselect them in question flows.
- 1670de6: Records which app first owns a shared database, and surfaces it on
  `/_agent-native/health`. `runFrameworkReleaseMigrations` now writes a
  `framework.database_identity` setting (`{ app, recordedAt }`, keyed by the
  app slug falling back to app id) right after the framework schema exists,
  using a write-once CAS so a second app booting against the same database can
  never repoint an existing record. The health probe reads it back through the
  same connection its `SELECT 1` already opened, bounded by the same deadline,
  and reports `database.identity` (`recorded` / `unrecorded` / `unreadable` /
  `timeout`), `database.identityMismatch`, and a pooler-agnostic
  `database.fingerprint` next to the existing `urlHash`. `identityMismatch` is
  only ever true when a recorded identity disagrees with the app actually
  running — nothing else on this axis existed before, which is how a
  copy-pasted repair once pointed several beta sites' database URL at another
  app's production database undetected. `scripts/smoke-check-health.ts` now
  fails a deploy on `identityMismatch: true` and warns (without failing) on the
  other three states.
- e3900a6: Retry managed messaging requests through a distinct usable model provider when the selected credential is rejected before agent output, and make terminal delivery retries idempotent.
- 9755eb0: Restore the Slides sign-in marketing composition with a blurred preview, an overlapping auth card, and a stable image layout.
- 341c6d5: Scope workspace-file persistence to the active organization instead of the global legacy shared owner.
- eb59867: Update `AGENT_NATIVE_DEFAULT_SOCIAL_IMAGE` to the new marketing OG/social preview image.
- 647ebfb: Preserve Builder signup attribution through standard OAuth and track failed first-run completion requests.
- cc0a806: Make the `turn-into-app` skill stop and report when a scaffold fails, times out, or is denied instead of substituting another stack, post the source brief before scaffolding rather than at handoff, and read spreadsheet inputs from structure and the sheet's own instruction text rather than from an assumed colour convention.
- cf8a596: Let authenticated Builder consumers share one request-authorization resolver, including the org-scoped, read-only Publish MCP grant used by Content database sources, while preserving legacy key fallback.
- 4071795: Mark delegated app-agent responses as unverified until the caller reads back persisted state.
- f44279a: Publish WebMCP registration progress so a partial tool list is distinguishable
  from a complete one. Tools register one at a time, so a discovery caller that
  read `document.modelContext.getTools()` mid-flight saw a truncated list with no
  way to tell it was truncated, and reported live tools as missing. Read the new
  state with `getAgentNativeWebMcpStatus()`, or from the page world via
  `window.__agentNativeWebMcpStatus`, which reports `registering`, `ready`, or
  `failed` with registered/total counts. Concurrent starts share one in-flight
  registration, and failed passes preserve the number of tools accepted before
  the failure.
- Updated dependencies
- Updated dependencies [760d108]
  - @agent-native/recap-cli@0.5.25
  - @agent-native/toolkit@0.19.3

For the full list of releases, see the [changelog archive](./changelog/archive/CHANGELOG.md).
