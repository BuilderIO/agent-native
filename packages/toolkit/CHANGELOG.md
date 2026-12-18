# @agent-native/toolkit

## 0.245.1

### Patch Changes

- 47608cd: Show a Studio credit limit in chat as its local reset time with nothing to retry, add `formatResetTime` to `useFormatters()`, and accept Design's waitlist use cases for more credits and apps.
- Release all public npm packages with a patch version bump.
- de183d8: Align the Design inspector's position and size controls to the Studio grid and reserve space for four-digit minimum and maximum values in compact panels.
- Updated dependencies
- Updated dependencies [de183d8]
  - @agent-native/agentkit@0.245.1
  - @agent-native/design-system@0.245.1

## 0.245.0

### Minor Changes

- 0d06a35: Add the House app toolkit under `@agent-native/toolkit/app/house/*`: mods, custom views, demo mode, inline embeds, draft style, account navigation, weekday choice, schedule labels, taxonomy, change proposals, bot helpers, the mod store, the scoped House stylesheet, and the House settings sections.

  Also add the drag gesture, fluid gesture physics, pointer-down prefetch and haptics hooks.

### Patch Changes

- Release all public npm packages with a patch version bump.
- Updated dependencies [0d06a35]
- Updated dependencies
  - @agent-native/design-system@0.245.0
  - @agent-native/agentkit@0.245.0

## 0.244.0

### Patch Changes

- Release all public npm packages with a patch version bump.
- ceb29db: Background checks that only watch for a change stop polling while the sync stream is connected. The navigate-command check now follows its app-state event instead of reading every 15 seconds, and a new `useSyncStreamConnected()` hook tells other loops when they can do the same. The multi-tab chat checks agent-team runs every 3 seconds only while a chat or sub-agent is running, and once a minute otherwise.
- Updated dependencies
  - @agent-native/agentkit@0.244.0
  - @agent-native/design-system@0.244.0

## 0.243.0

### Minor Changes

- c58e609: Dashboard table columns take `conditionalFormat`: a green-to-red `scale` across the column's range, or `rules` that tint matching cells positive, negative, or warning. Editors can set a scale from the column header menu.
- 0c648b5: Dashboard tables draw `GROUP BY ROLLUP` subtotal rows: set `config.subtotalKey` to the column holding each row's `GROUPING()` level, and captures keep it.

### Patch Changes

- 05e6b13: The hosted sign-in page starts Google or ChatGPT sign-in straight away inside Agent-Native Desktop when opened with `?signin_provider=google|chatgpt`.
- Release all public npm packages with a patch version bump.
- 6723853: `@agent-native/toolkit/markdown-splice` now writes spaces a document changed within one line, such as the two spaces left where a word was deleted. It still keeps the file's own line wrapping, which was all it compared before, so a change of spacing alone no longer read as no change. Words added to a line stay on it, whatever the new text wraps at. When two blocks read alike, as a heading and a new title with the same words can, each block of the file pairs with the one the new text writes the same way, in files with CRLF line endings too.
- 3838da5: Removing a skill in Settings → Skills now removes every file in its folder, not only its `SKILL.md`, and adding it again keeps its name instead of getting `-2`. Where the host moves removed skills to Trash, the whole folder moves and restores together. `useDeleteResource({ skillFolder: true })` and `DELETE /_agent-native/resources/:id?skillFolder=true` ask for this; a delete without them still deletes one file.
- Updated dependencies
  - @agent-native/agentkit@0.243.0
  - @agent-native/design-system@0.243.0

## 0.242.0

### Minor Changes

- c06cf4a: Dashboard panels can draw scatter, radar, radial bar, treemap, sunburst, Sankey and waterfall charts. Bar charts can lie horizontal, bar and area charts can stack to 100%, lines and areas can be linear or stepped, pies can be donuts, and line, area and bar charts can add a zoom slider and error bars.
- 1ffe092: Apps can list their own connections on Settings › Integrations with `SettingsTabsPage`'s new `appIntegrations` prop. Each tile sits under Connected or Recommended and opens a page the app renders at `/settings/integrations/<id>`.

### Patch Changes

- 329a214: The composer shows a notice with a Cancel button while before-send checks run, and keeps the draft when cancelled.
- bff0172: Use the centered minimal sign-in card across all hosted apps, standardize social provider labels to "Continue with Google" and "Continue with ChatGPT" with compact 8px spacing, move the subtle Terms/Privacy notice below the card, and enable automatic Builder signup on apps.agent-native.com.
- 329a214: The composer now says "Building design changes" with a Cancel action while AN Studio builds pending edits, instead of "Waiting to send".
- 936e9fd: A chat that talks to another server now checks that server before sending. Its message box used to check the page's own address, so the Clips desktop meeting panel always said "Couldn't confirm AI is ready." and never sent a question. When that check fails, the chat shows one warning instead of two.
- 2756e5e: The shared icon picker clears its search and any save or upload error each time it opens, including when an app opens it through its `open` prop, as Content's column menu does.
- d5fb1dc: A run's finished steps now stay on screen while a final-answer check withdraws the draft reply and the agent writes it again, instead of disappearing until the run ends.
- a2ab717: Metric tiles accept a click handler that opens a drill-down, and `config.drilldown` is valid on metric panels.
- Release all public npm packages with a patch version bump.
- 0be3ef7: Settings → Skills has one Add skill box. It takes a GitHub link to a repo, folder or `SKILL.md` (read through the person's GitHub connection, or GitHub's public download), a ZIP, a Claude `.skill` file, a ChatGPT skill download, a folder, a `SKILL.md`, pasted text, or a description for the agent to write from. It previews each skill with its files and any lines worth a second look, then adds the picked skills for you, or for the whole organization when an admin chooses "Add for everyone". Each skill keeps every text file it came with. The box is served by a new `POST /_agent-native/resources/skills-import` route, and `useSkillImport()` calls it from the client.
- fcddfd8: Keep a configured signup legal notice suffix when the sign-up terms line is combined with Builder's.
- 34512ab: Adding a skill from a big GitHub repository no longer times out when the person has a GitHub connection. When a link covers more than 80 files, a public repository is read as one archive download instead of one request per file. When there's no usable archive (a private repository, one over the download cap, or an app without the ZIP reader), it still reads through the connection up to 120 files, and past that asks for a link to one skill's folder. When the connection can't open a repository, the Add skill box says so instead of asking to connect GitHub, and a timed-out import says it took too long, in every language, instead of showing an empty error.
- d59e218: Keep sonner toasts from picking up the design system's `.toast` styles, which collapsed top-positioned toasts to their padding.
- 02aff73: Show the first word of a streaming reply sooner when the next chunk stalls, while keeping later words at their usual pace.
- 57cc356: Keep a dashboard table's first column in view while the table scrolls sideways.
- ed2988f: A class change on any element no longer makes the browser restyle that element's whole subtree. The typography plugin's `not-prose` test is now a class selector, and the diagram rules that styled what sits inside a box or pill render with each diagram. A click on the text inside a block's button also stays with the button, so it no longer selects the whole block and focuses the editor.
- Updated dependencies [e419d7f]
- Updated dependencies
- Updated dependencies [e419d7f]
- Updated dependencies [e419d7f]
  - @agent-native/design-system@0.242.0
  - @agent-native/agentkit@0.242.0

## 0.241.1

### Patch Changes

- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.241.1
  - @agent-native/design-system@0.241.1

## 0.241.0

### Minor Changes

- 0f0a321: Add `@agent-native/toolkit/markdown-splice`, which writes an edited document back to its Markdown file so the file changes only where the document did. Unchanged blocks keep their original bytes in any formatting, a changed paragraph changes only the words that differ, frontmatter keys are edited in place with comments and quoting kept, and raw HTML, math and MDX syntax are never rewritten. A change it can't make exactly is refused with a reason instead of written loosely.
- 49cb6a1: Add Sign in with ChatGPT (OpenAI OIDC) support via `OPENAI_CLIENT_ID` / `OPENAI_CLIENT_SECRET`, including Better Auth `genericOAuth` OIDC integration, localized sign-in button with `data-oai-siwc-button` attributes, and organization sign-in method reporting.

### Patch Changes

- 7b3baa8: The composer shows a "Waiting to send" notice with a Cancel button while before-send checks run, and keeps the draft when cancelled.
- cb86b70: Halve the grid backdrop opacity on hosted login and sign-up pages in both themes, through a new `--grid-backdrop-opacity` input on the grid backdrop part.
- 4ca645e: Chat tab strip now uses the shared pill tabs and shows only whole tabs (the rest move into an "Open chats" menu). Adds `TabsTabClose` and its pill styles for a close button inside the active tab. The chat switcher menu rows are plain menu items without an inline close button.
- 7b3baa8: The composer now says "Building design changes" with a Cancel action while AN Studio builds pending edits, instead of "Waiting to send".
- 9357270: Hide the composer plus menu's section titles visually and keep them as group labels for screen readers; separators now do the grouping.
- 9357270: Reword the "Connect to your agent" pill to "Connect all your agents", set it in the strong label style, and show Claude, Cursor, Codex and Grok overlapped tightly, with Cursor and Grok inverted in dark mode like OpenAI.
- d680a08: Show the Connect all your agents pill only on empty home composers, and remove it from MCP server settings.
- dd6b083: The first page load keeps at most 4 of the app's own server requests in flight at once, with the page's own reads first, so a fresh serverless deploy wakes a few instances instead of one per request. Background reads (status checks, the runs tray, the model list, credit status and similar) are sent with `priority: "low"`, which `callAction` and `useActionQuery` now accept. The MCP connect identity is shared only while its request is in flight.
- dd6b083: Send one request on first load for the model picker's engine list, the MCP connect identity and the Builder connection status, instead of one per mounted component.
- 9357270: Let an app draw the "Connect to your agent" pill above the home title (`PromptHome` `connectPillAbove`) and limit it to home heroes (`ConnectToYourAgentScopeProvider`); both are opt-in and the default is unchanged.
- 9357270: Presence avatars pick white or near-black initials, whichever has the higher contrast on the user's color.
- 9357270: Draw tooltips dark in either theme, with an arrow pointing at their trigger. They fade in without overshoot and fade out quickly.
- 760efbd: `SharedRichEditor` with an empty `value` and a live Y.Doc no longer clears text a peer wrote after the editor mounted when this tab later becomes the lead client or its awareness changes.
- d77cee5: Use Radix icons for the shared design parts' controls (checkbox, menu, select, combobox, dialog, toast, layer tree, number field, color picker, layout and selection properties).

  A select trigger takes a leading `icon`.

- Release all public npm packages with a patch version bump.
- 9357270: Draw success toasts in the neutral color; green is now opt-in with `color: "success"`.
- e5f4ea0: Show plain-language tool approval questions and hide expandable tool arguments while an action is awaiting approval.
- e376052: Use a localized headline for shared Agent-Native sign-in and show release badges only on app-branded sign-in pages.
- 10fc029: Let the stacked `@` menu rows, a name over an email or description, grow to fit both lines instead of clipping the second at the one-line button height.
- 1402ffa: Add an optional app scope for consumers running the shared template inventory tests.
- 7d49bf4: Fix voice dictation delivering a duplicated sentence when the upload path falls back to the live speech preview transcript.
- 9357270: Let the font weight picker group its options into sections and stop listing an empty tokens row.
- Updated dependencies [cb86b70]
- Updated dependencies [9357270]
- Updated dependencies [9357270]
- Updated dependencies [9357270]
- Updated dependencies [4ca645e]
- Updated dependencies [9357270]
- Updated dependencies [9357270]
- Updated dependencies [9357270]
- Updated dependencies [9357270]
- Updated dependencies [9357270]
- Updated dependencies [9357270]
- Updated dependencies [9357270]
- Updated dependencies [9357270]
- Updated dependencies
- Updated dependencies [d77cee5]
- Updated dependencies [9357270]
  - @agent-native/design-system@0.241.0
  - @agent-native/agentkit@0.241.0

## 0.240.2

### Patch Changes

- 8381a40: A freshly created chat app passes typecheck again, the chat panel retries a failed model list before showing "Couldn't load models", and fresh installs no longer print a Vite warning about `style-to-js` on first start. The chat page now shows "Couldn't load models" with a retry instead of "Connect agent" when the model list can't be read, and a Builder.io connection made through the pop-up counts as connected. `/_agent-native/builder/status` reads each secret scope once instead of once per key, which cuts its database round trips from 36 to 16. The runtime config notice shows only in dev or to signed-in users, and the public `/ping` probe no longer reports weak secrets. With a custom `getSession`, the built-in login route returns 501 instead of a success that signs no one in. `create` run from npm now says to run `corepack enable` before `pnpm install`.
- Release all public npm packages with a patch version bump.
- b306e46: Use the monochrome Agent-Native mark in shared branding and application sidebars.
- Updated dependencies
  - @agent-native/agentkit@0.240.2
  - @agent-native/design-system@0.240.2

## 0.240.1

### Patch Changes

- 26dabb9: Link an existing Builder account into an Agent-Native Studio space on the next Builder connect instead of saving OAuth credentials.
- 3c67906: Keep a Builder connect waiting for a pending Studio link instead of finishing on an older Builder connection.
- 34a6dc7: Sync inline webview themes via `?colorScheme=dark|light` on frame 0 and same-window `agent-native-theme-update` messages without overwriting the user's saved theme preference.
- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.240.1
  - @agent-native/design-system@0.240.1

## 0.240.0

### Minor Changes

- cdd4309: Menu, select, combobox and autocomplete popups default to the solid accent highlight, and row highlights no longer fade. Token fields and the font picker are comboboxes: the whole field opens one list, typing in the field filters it, and the chevron is decoration. Token lists no longer have a search field of their own, and `searchLabel` and `search` labels are removed. `FontWeightPicker` is a select that lists weights, then tokens under a heading with Detach first; its `weights` and `close` labels are removed. `FontPicker` lists tokens under a heading instead of a tab and drops the unused `fonts`, `close`, `search`, `sources`, `allFonts`, `googleFonts` and `inThisDesign` labels and the `close`, `sources`, `addFont` and `search` icons. The tabbed `font-picker-shell` module is removed.

### Patch Changes

- 498421d: Let chat tabs in the agent sidebar grow to the panel width instead of truncating at a fixed cap (the full title stays available on hover), and stop showing the running indicator for a restored idle tab whose thread row has not loaded yet.
- 49d6f5f: Label every app Alpha except Clips and Design, in app headers, sign-in pages and Dispatch app lists.
- f9abd2d: Use translucent black elevation for the chat composer and related overlays in light and dark mode.
- 498f623: A collapsed chat history rail section no longer keeps its rows in the keyboard tab order. The collapsed section now leaves the tab order and accessibility tree once its closing animation finishes, and the template sidebars mark the closed section inert right away, so keyboard and screen reader users cannot land on hidden chats (WCAG 2.4.3, 4.1.2).
- Release all public npm packages with a patch version bump.
- 768e8bd: Keep Settings interactive after confirming removal from a resource row menu.
- Updated dependencies [cdd4309]
- Updated dependencies
- Updated dependencies [cdd4309]
  - @agent-native/design-system@0.240.0
  - @agent-native/agentkit@0.240.0

## 0.239.0

### Patch Changes

- 4c80c18: Find editor controls by task or symbol with the optional discovery module. The installed manifest includes usage guidance and links to related modules, and the package ships a portable coding agent skill. Browse versioned Markdown guides and executable editor recipes. Use the optional an-design CLI and MCP server for setup, design references, validation and visual input checks.

  Copy independently typechecked examples from every component guide. Updated editor demos show interaction states, and right-to-left controls keep their indicators aligned.

- 9cddece: Adds `FontWeightPicker`, a Weights and Tokens picker that shares `FontPicker`'s header, and `FontPicker` lists Detach first on its Tokens tab when given `onDetach`.
- Release all public npm packages with a patch version bump.
- 9cddece: `PropertyTokenCombobox` opens with nothing highlighted, adds a search field, lists rows from the typed value (equal tokens, Use, and a create form), leading rows, a mixed-selection Detach row and tooltips on cut-off names, and `PropertyNumber`'s api gains `commitText`.
- Updated dependencies [4c80c18]
- Updated dependencies [9cddece]
- Updated dependencies
- Updated dependencies [9cddece]
  - @agent-native/design-system@0.239.0
  - @agent-native/agentkit@0.239.0

## 0.238.0

### Minor Changes

- 156aafa: Add `defineDesignSystem({ agentKit: { controls: "base-ui" } })` to draw AgentKit's tooltips, icon buttons, dialogs, switches, skeletons, spinners and toasts with Base UI parts, mark the panel, chat and composer roots with `data-agentkit-controls`, and keep thread tab close buttons and the queue drag handle visible at rest. Add the `--agent-kit-panel-font-family`, `--agent-kit-composer-toolbar-control-gap-narrow` and `--agent-kit-composer-send-radius` hooks, which default to today's values.
- 91210e2: Add composable canvas selection surfaces, outlines, handles, and labels for objects, components, instances, and variants. Share gradient tracks, stops, and endpoints between paint inspectors and free-angle canvas editing.

  Keep the highlighted Autocomplete item stable when results reorder. Support hiding Base UI popovers and tooltips when their anchors are clipped.

- 156aafa: Add ColorArea, ColorSlider and ColorPicker parts with a color model for Hex, RGB, HSL, HSB, Display P3 and OKLCH.
- 4729740: Style Input and NumberField frames from Base UI state while keeping custom input rendering, refs and event handlers. Button and IconButton now expose loading separately from disabled in their className, style and render callbacks.
- 4729740: Align the Design editor’s light and dark themes with the shared neutral and indigo palettes, including higher-contrast focus rings.

  Share splitter keyboard handling through `getSplitPaneKeyAction` so custom separators can respect keyboard shortcuts and input methods while preserving their own resize steps.

- 156aafa: Let `DesignFilePageList` rename a page in place (`renamingId`, `onRenameRequest` on double-click, `onRenameSubmit`, `onRenameCancel`) and open a context menu per page (`renderMenu`).
- 156aafa: Close the shared-control gaps the Design inspector was working around. `PropertyNumber` reads typed text as math (`10+5`, and `+10`, `-5`, `*2`, `/2` against the previous value) through a new `expressions` prop, shows a `null` value as its placeholder, hands relative edits on a mixed value to `onRelativeEdit`, and takes `textValue`, `onTextCommit`, `onDraftChange`, `onKeyDown`, `inputProps`, `apiRef`, `steppers` and `bare`; its edits report `source` and `altKey` when `expressions` is set. `NumberField` takes `inputValue`, and `cancelActiveNumberFieldScrubs` cancels every scrub in progress. `Input` gains an unframed `ghost` variant. `AlignmentPicker` takes `mixed` and selects no cell. `SegmentedControl` takes a `null` value, `allowReselect` and `clearable`. `PopoverPopup` takes `padding` and `width`. A new `FloatingPanel` part draws a bare raised panel for floating bars.
- 4729740: Use a single edit callback for paint previews, commits, and cancellation. Canceled paint previews no longer emit a commit. Layer trees now route keyboard and row moves through the host’s move policy. Selection inspectors accept localized labels and number formats and expose larger dimension preset targets.
- 156aafa: File storage setup: `FileStorageSetupContent` is the connect-storage prompt without a popover around it, for a toast or any other surface. `FileStorageSetupPopover` renders it when the design system opts into Base UI AgentKit controls, with "Set up storage" (the new `onboarding.fileStorage.setUp` message) before the primary Connect Builder.io button. Every other app keeps the existing popover, button order and copy.
- e3462f8: Apps embedded in a host chat (the Agent-Native desktop pane, or Claude and Codex as an MCP App) now have no chat of their own. `useHostChat()` / `getHostChat()` report the host; the shared sidebar, toggle button, and chat shortcuts render nothing; `PromptComposer` drops its model picker and AI connection gate because the host owns the model; and `sendToAgentChat` sends every prompt to the host with `submitToHostChat`, showing a visible error when the host does not take it.
- 156aafa: Add ImagePanel and ShaderCatalog parts. PaintGradientStops takes a selected stop and a stop editor slot, adds a stop on a click of the bar and removes one on double-click or Delete, and Paint gains radial, angular and diamond gradient kinds with a gradient type select.
- 156aafa: Let `LayerTree` hand selection, edits and drops to the host: `onItemSelect`, `onItemChange`, `onMove` with `canMove`, hover and context menu callbacks, controlled renaming, lazy and non-selectable rows, subtree toggling with Alt, and dragging across the visibility and lock toggles. `DesignFilePageList` pages accept a `title`.
- 156aafa: Add `LayerTreeValue`: a layer row's trailing value that edits in place, in the tree's action slot, for lists such as design tokens.
- 864c2f0: Add an opt-in policy for who may invite organization members. Apps keep owner/admin-only invitations by default; server code can set `access.memberInvitations` to `members` or `org-setting` (members invite until an admin turns on only-admins-can-invite through `PUT /_agent-native/org/invitation-policy`). The invitation route, batch invites, and the `invite-organization-member` action share one org-scoped authorizer; members can never grant admin or app roles, delegated peer-app identities cannot invite as members, a corrupt stored setting fails closed while `/org/me` still reports it so admins can reset it from the new Members toggle, and `OrgInfo.canInviteMembers` carries the resolved permission to `useOrgRole()` and the Members UI.

  Add an optional `onAgentShareHandoff` callback to `ShareButton`, `AgentPanel`, and `AgentSidebar` so an app can receive the Send to menu's agent prompt instead of launching a native app.

- 156aafa: Organization settings: wrap the page in `OrgGeneralPageActionsProvider` to put an app-owned action, such as creating another organization, in its header. Pages outside the provider are unchanged.
- 156aafa: Add PaintPickerPopup, PaintPickerImagePane and GradientPane: the chrome of a color, gradient, image or shader picker, with a fixed height per pane, and a controlled gradient pane (type select, settings, add stop, ramp, stop rows). The color model also moves to the toolkit (`color-spaces`, `color-picker-model`), and ShaderCatalog's search takes the control height.
- 156aafa: Add `PopoverHeader` (icon, truncating title with accessory, trailing actions) and `PopoverBody` to Popover.
- 4729740: Add scoped editor styles, portable token exchange and explicit missing-token states. FontPicker now searches locally by default. Set `googleFonts` to enable remote previews and the shared catalog.
- 156aafa: Add `PropertyTokenCombobox`, a token combobox over a `PropertyNumber`: type-to-filter, grouped tokens with headings, host-supplied preset rows, loading, error and empty states, keyboard navigation, bind and detach, and a mixed state.
- 4729740: Evaluate numeric expressions before applying bounds and precision, and nudge mixed drafts in one edit. PropertyNumber now reports invalid expressions through an optional callback and preserves accessible hints alongside validation errors.
- 156aafa: Toast: `toast.add({ content })` renders your own content in place of the title, description and actions, for a notice with its own controls.

### Patch Changes

- 30e742c: Chat thread links now write `?agentThread=<id>`, exported as `AGENT_THREAD_QUERY_PARAM`. Share links, failure reports and observability links use it. Legacy `?thread=` and `?threadId=` chat links still open their thread, unless the app lists that param in the new `appQueryParams` config: an app that uses `thread` for its own state (a Slack thread, a Mail conversation) sets `appQueryParams: ["thread"]` and keeps its param, without the agent sidebar opening or the param being removed when you switch chats. Chats with `threadUrlSync` keep their configured param and also accept `?agentThread=`.
- 521bee0: Use matching insets for both ends of an input, including icons, swatches and units. Keep one focus ring around the entire paint field while editing color or opacity. Match sidebar search to the navigation rows and flatten its shortcut badge.

  Restore neutral grays and the original blue accent in the default palette and Design themes, with darker secondary text on light surfaces.

  Give high-contrast gray surface buttons a raised background and subtle shadow in both themes.

- 156aafa: Add `fill` to Alignment Picker and Grid Size Picker. The matrix stretches to its container's width with cells that keep the control height, so it fits a column of an inspector.
- eccbdcd: Add AN Studio support behind the `an-studio` LaunchDarkly flag, off by default. With the flag on, chat and Design's Fusion calls run on one Builder service account (`anStudioBuilderAccount`), and apps get Fusion project, draft-branch, merge, delete and abort helpers. Also adds `registerBeforeAgentTurnGate`, `grantResourceAccess` `actorMinRole`, `creditsBilled` on branch status, pinned-commit `createFusionBranch`, and the toolkit `VARIANTS` export.
- 156aafa: AppShellSkeleton's first-paint home accepts an optional `frame` and `composerFallback`, so an app can paint its own sidebar and canvas around the loading home instead of the default sidebar and header. Apps that set neither look the same.
- 156aafa: Toasts raised by shared Toolkit surfaces (sharing, review comments, settings, organization, integrations, chat history, canvas annotations, save conflicts and write failures) go through one `toast` facade that draws with the Base UI Toaster when the design system opts into `agentKit.controls: "base-ui"` and with Sonner otherwise. The facade covers message, success, error, info, warning, loading and dismiss, with ids, descriptions, durations and actions.
- 015a56d: Give the question on an approval card the full width and keep its line breaks, so an action can list several items. Leave out the raw action name when the action writes its own question with `approvalLabel`.
- 98823be: Settings has an Approvals page again, in the Agent group (`/settings/approvals`; old `/agent#approvals` links land there). The redesigned Settings had dropped the Agent page's Approvals tab, so the No approvals switch could not be reached. The page now also lists the actions the app's own agent can ask about before running, each with its plain name, what it does, and whether it asks. A switch on each row sets or undoes the same "Always allow" the approval card saves. Actions declared with `allowPersistentApproval: false` show as locked, and their switch stays on. No approvals no longer skips their approval, in the app's agent or over MCP, and the page says which actions it covers. A new `list-tool-approval-policies` action, callable only from the app's own signed-in page, backs the list.
- 21437af: Add the per-user `ask-before-reversible-writes` setting, off by default. The reversible-write approval rule (`reversibleWriteNeedsApproval`, `createReversibleWriteApprovalPolicy`) now asks only when it is on and no-approvals mode is off, instead of when `no-approvals` was turned on and then off again. The Agent settings Approvals tab gets an "Ask before agents change rows" switch for it, shown only in apps with an action that uses the rule (reported by the agent-chat capabilities route as `x-agent-native-ask-before-row-changes`) or while the setting is on.
- d30a932: Link automation creation cards directly to the accessible automation details.
- 6396072: Badge takes a `size` of `xs` (16px) beside the default `sm` (20px), and the environment badge uses it.
- b9fefec: Let a Builder.io connect button choose which side its chooser opens on, so a button near the right edge of a narrow screen keeps the chooser on screen.
- 8af2e00: Builder no longer swaps a model id it doesn't list for an older model or the default; it still upgrades a retired id to its newer version, and the gateway rejects an unknown one itself. Model labels show such an id as it will run, and the "Builder fallback" label is removed (Builder no longer falls back): `getModelOptionLabel` and `getBuilderModelOptionLabel` drop their fallback-label argument, and `ResourceEditor` drops its `builderFallbackLabel` prop. Saving a Builder model (the app model default, saved model selections, `set-agent-engine` and `manage-agent-engine set-app-default`) now fails with "doesn't offer" when the gateway's list lacks it, and with "can't be read right now" (503) when that list can't be read, instead of judging it against the bundled list. Saved selections keep their Builder ids while the list can't be read. The `BUILDER_SUPPORTED_MODELS` export is removed: use `engine.supportedModels` for the live list, or `BUILDER_MODEL_CONFIG.supportedModels` for the bundled one.
- 156aafa: Make a Button, Toggle or Toolbar button whose label is wider than the control ellipsize the label inside the control's padding, instead of the text running into the border. Text children are wrapped in a `.button-label` element, the control stops growing past its container, and labels that fit render unchanged.
- 9f8c305: A `Dialog` or `AlertDialog` that mounts closed and has never been open no longer scans the page for open layers. Pages that mount many closed dialogs, such as a Content table with menus and pickers in every row, no longer freeze for a moment each time such a table appears.
- 156aafa: ColorPicker now holds, edits and reports authored colors outside sRGB: Display P3 and OKLCH values keep their digits and are reported as CSS, with a note on the new color for where it falls back. Adds `opaque`, `beforeArea`, `areaOverlay`, `onCancel`, `onRestorePrevious`, `newUnresolved`, `previousUnresolved`, `onTooltipEscape` and `outputFormats`.
- 861a448: Undo or redo while a ColorSlider drag is held now cancels the drag, like Escape, instead of reaching the editor's history.
- 156aafa: `CommentPeek` no longer positions itself. Its owner places it with the same box as the pin's thread card, so the thread opens where the peek was, and the open peek is a click target that opens the thread.
- 156aafa: Add `CommentPeek`, a preview card that opens out of a comment pin to show the thread's first comment, with author, time and a two-line body.
- 7109f51: A comment pin now grows into its preview on hover instead of opening a second card beside it. The pin's own frame gets bigger, up and to the right from its square bottom-left corner, with the avatars riding the top of the frame and the first comment and reply count uncovered below them. `CommentPin` takes `peeking`, which keeps the pin as an invisible hit target over its open preview so it can still be clicked and dragged. In a pin's avatar stack, the first author now sits on top.
- 2031cbc: Let final-response guards recover empty turns after tool results and show a single missing-response notice in chat.
- 4aca7ce: The "Connect to your agent" pill is built from the design system's Button, Avatar and AvatarGroup instead of hand-styled markup.
- 36f3c53: Add shared conversation and composer parts for AgentKit. Keep guided answers readable after submission, distinguish failed and skipped work, and wrap long structured answers on narrow screens.
- a6a7286: Hide decorative command menu separators and search icons from assistive technology and suppress empty messages when application commands match.
- bb0799b: DesignFilePageList now supports drag reordering with an insertion line, highlighted page drop targets, and keyboard shortcuts for focused pages.
- 156aafa: Add `DialogSplit` (nav column plus scrolling pane under the dialog header) and `KbdList` (rows of an action and its shortcuts, with a muted "or" between alternatives).
- 2a6115e: Let a chat host shape @ mentions without changing the default for other apps. `AgentChatHome` and the agent panel take `composerMentionItems`, `composerIncludeDefaultMentionSearch` and `composerMentionPopoverOptions` (host sections first, a row cap per section, move / tag / close key hints, a fixed width, `matchItems` to rank the host's items for a query, and `hideDefaultItem` to drop default-search items the host already lists); `renderMentionMedia` draws mention icons in the popover, composer chips and sent messages; and `userMessageMentionPlacement: "above"` moves a sent message's mentions into a chip row above its text, with `renderUserMessageMentions` to replace that row. Chat titles leave out app tags (`@[Name|app:<id>]`), or use the app names when a message is only tags. Dispatch uses these to tag apps with @: Apps is the first @ section, ranked by names starting with the query and then names holding its letters in order, tagged apps and the apps the reply used show as chips on the sent message, the first tagged app becomes the chat's icon, and the agent reads a tag as the user referring to that app.

  The @ and / popovers pick their side once when they open, from their max height (above the composer when it fits, else below it), so results arriving while open no longer flip them across the composer. With a fixed `width`, the @ popover starts at the @ character, clamped to the viewport. Dispatch hides a Connected Agents row when the same app is already in the Apps list.

- 9e998e5: Show notifications in a Notifications row in the Dispatch sidebar, and archive dismissed notifications through a new `archive-notification` action (also available to the agent) instead of deleting them. `NotificationsBell` now shows its text in the reader's language, which changes its English empty state to "No notifications yet." and its accessible name to "Notifications, N unread", and accepts `variant="sidebar"`, `collapsed` and `side`.
- 4729740: Refine the standalone editor palette, field surfaces, layer selection and keyboard focus. Improve dark switch contrast and expand disclosure targets. Storybook opens on the standalone baseline and keeps the example document independent of the surrounding toolbar direction.
- 6396072: The environment badge switcher is now a Base UI menu with the badge as its trigger, replacing the shadcn popover.
- 156aafa: Draw the shared error screen on the Base UI parts when the app opts into Base UI controls: an Empty with Go home on the right, Send feedback beside it, the issue link on the left, and the stack only in development behind a collapsible Details with a Copy button. Apps on the default controls render as before.
- 156aafa: Add a `FileCard` part set: a selectable grid of file cards with full-bleed media, a footer with title, subtitle and trailing avatars, click, range and keyboard selection, and a layout-matching skeleton.
- 156aafa: Add `Table` `dividers="none"`, and `FileTable`, a selectable list view of files with the selection model of `FileCardGrid`, and the `TableFile` and `TableMedia` parts for a file's thumbnail-and-name cell.
- 3b409d4: Make the copyable external-agent setup prompt available by default in chat and in MCP settings.
- 85badcb: Match connector searches regardless of case and distinguish sign-in and signup mode tabs from their form submit buttons.
- 156aafa: Style the paint editor's gradient bar: a ramp that shows the gradient with a color pin for each stop, and add the `--paint-editor-gradient` and `--paint-editor-stop-color` inputs.
- 156aafa: Add a `GridBackdrop` part: a static, decorative pattern of faint dots or grid lines that fades toward the center, with `--grid-backdrop-size` and `--grid-backdrop-mask` inputs.
- 63781fc: The Worked for timeline no longer shows the model's reasoning text while a run is active or for a run that called tools or took actions. It lists the actions instead. A completed run that only thought still shows its reasoning.
- c85553a: Host chat helpers (`useHostChat`, `getHostChat`, `isEmbeddedInHostChat`, `submitToHostChat`, and the host chat events) now import from `@agent-native/core/client/host-chat` instead of `@agent-native/core/client/agent-chat`.
- 156aafa: Draw `LayerTree` visibility and lock toggles as 24px ghost icon buttons with the 16px glyph, and group a `DesignFileSection`'s actions in one right-aligned column so they share the row toggles' right edge.
- 156aafa: Add a `LoadingScreen` part: the brand mark breathing over an optional progress bar for a document that is still opening. It stays invisible for its first 200ms so a quick open shows no interstitial.
- Release all public npm packages with a patch version bump.
- 156aafa: A compact `size="sm"` menu popup that scrolls now fades its clipped top and bottom edges and sets `data-overflow-start` and `data-overflow-end`. Its height ceiling can be raised with `--menu-compact-max-height`.
- 156aafa: Add a compact `size="sm"` to menu, context menu and menubar popups. It shares one definition with the compact select popup: 24px rows, the same padding, type size, leading column and separators. The default stays 32px.
- 156aafa: Add `density="compact"` to `PageHeader`: a 40px bar for panels, with its actions on the same right edge as a section header.
- 156aafa: Add `padding="1"` (4px) to Popover, `size="xs"` to Item (a 12px row with its own inline padding for popovers with 4px of padding), and `size="xs"` to ItemGroup (a muted 12px caption label inside the group).
- 22fbd60: Point social sign-in setup to deployment environment variables instead of storing credentials that sign-in cannot read.
- 156aafa: Dragging a property field's label scrubs from the live value and shows each step, even when the owner applies previews elsewhere and only updates its value on commit.
- 72fa7bb: A `PropertyTokenCombobox` bound to a token marks its field with `data-bound` and shows the token's name in brand ink.
- 36f3c53: Use Base UI controls throughout AgentKit chat and the composer. Keep earlier run failures compact and make recovery actions easier to find.
- 1a1d7a4: Keep raw tool failure details out of collapsed chat activity summaries, expose the scratch file filter's pressed state, and offer a direct app creation entry from the empty workspace Apps view.
- 36f3c53: Deliver full written answers for realtime voice requests for code, JSON, and tables in the current chat, with a brief spoken acknowledgment.
- f248dca: Add a `keepTrailingBlankLine` option to `useCollabReconcile` and `applyDocSurgically`. Set it false when the editor shows a draft built from the incoming value, so another writer's text in the page's empty last line replaces that line instead of landing above it.
- ecef7f0: `useCollabReconcile` recognises a value the editor already shows even when the editor's text differs from it only in ways applying it wouldn't change, such as the empty paragraph kept at the end. It used to schedule an apply of that value for the next tick, and anything typed in between was replaced by it. Now, when the text doesn't match, the hook parses the value and asks the surgical apply whether it would change the doc; if not, it records the value as applied and schedules nothing. It skips that parse while someone is typing.
- 156aafa: ReviewAuthorAvatar accepts a 20px size.
- 4729740: Join adjacent selections in layer trees and align compact percentage menus with their dimension fields.
- 156aafa: Measure a number field scrub by pointer travel when the browser's reported movement disagrees with it, and let pointer events pass through tooltip popups so they never cover a neighboring control.
- 156aafa: `normalizeScrubNumber` takes an opt-in `roundTies: "away"` that rounds ties as a person reads them: 1.005 commits as 1.01 at two decimals and negative values mirror positive ones. Without it rounding stays `Math.round`. The Base UI layout properties set it.
- 156aafa: Segmented control drops its item hairlines and slides one selected thumb between items on a spring; adds spring easing tokens.
- 156aafa: Add `size="lg"` (32px) to Avatar and a compact `size="sm"` to Item, a 40px row with no inline padding for lists inside popovers and dialogs.
- efac2b4: Use the shared Design System sign-in form, grid backdrop, and loading screen for hosted sign-in, with light and dark palettes and the existing sign-in methods and translations.
- 156aafa: Sidebar pattern: brand-only header, a `SidebarAccount` row under it for the signed-in account, and an opt-in `leadingColumn="media"` that puts the brand logo, Avatar and link icons on one centre axis with labels on one left edge. The Patterns/Sidebar stories and guide show the composition.

  NavigationMenu: add `NavigationMenuText`, a named place on a link's row that is not clickable, with its one control in the trailing slot. A Badge rendered as a link or button now shows a pointer and a focus ring.

- 156aafa: Add `SidebarSearch`, a 32px file search for the sidebar's account group, and media rows for the Autocomplete popup (`layout="media"` with `AutocompleteItemMedia`, `AutocompleteItemText`, `AutocompleteItemTitle`, `AutocompleteItemSubtitle` and `AutocompleteItemSkeleton`). Autocomplete inputs accept `size="lg"`.
- e2b2b67: Sign-in, sign-up, magic-link and password-reset forms, and the sign-in tabs, now stay disabled until the page has loaded, so early clicks and typing are no longer dropped. Adds the exported `PreHydrationFieldset` for pages that render a form on the server.
- 156aafa: Add a `SignInForm` pattern (email field, primary button, divider, Google button, footer) and a `useInlineSignIn` hook that signs a visitor in from the page they opened through the sign-in page's own magic-link and Google routes.

  Add an `lg` size (32px) to Button, IconButton, ButtonLink and Input for page-level forms and actions.

- 156aafa: Add a `ThreadRow` part set: a comment thread row with overlapping avatars, a meta line, a two-line preview, a replies line and an unread dot, plus its list.

  Make `IconButton` at `size="lg"` square (32px) instead of 24px wide.
  Add `--input-background` to Input, a fill override for a surface field.

- 156aafa: `ToolHint` takes a `tone` (`outline` for a question put to the viewer, `accent` for a state the viewer is in) and a `ToolHintLead` slot for an initial or the accent dot.
- 156aafa: Add a `ToolHint` part: the one bar a canvas shows while a tool is armed, with the tool's name, one line of instruction, the keys that finish or leave it, and an optional action.
- 156aafa: Add an opt-in `density="compact"` to `GettingStartedCard` and a `text` variant to `FeedbackButton`. Defaults render as before.
- 156aafa: DesignPropertySection: `titleLabel` names the section heading when its title is an action, so a section keeps its name while it is empty.
- a367a63: `StreamingHtmlFrame` accepts `headMarkup`, app-owned markup placed in the frame's head ahead of the streaming script.
- Updated dependencies [521bee0]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [6396072]
- Updated dependencies [156aafa]
- Updated dependencies [91210e2]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [7109f51]
- Updated dependencies [36f3c53]
- Updated dependencies [4729740]
- Updated dependencies [156aafa]
- Updated dependencies [bb0799b]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [2a6115e]
- Updated dependencies [4729740]
- Updated dependencies [4729740]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [4729740]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [76b2b6b]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [4729740]
- Updated dependencies [4729740]
- Updated dependencies [72fa7bb]
- Updated dependencies [4729740]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [efac2b4]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
- Updated dependencies [156aafa]
  - @agent-native/design-system@0.238.0
  - @agent-native/agentkit@0.238.0

## 0.237.2

### Patch Changes

- c003319: The Builder.io model picker now offers the models the Builder gateway serves: GPT-6.2 Sol and Gemini 4 Hydrogen, Neon, Argon and Carbon. It no longer lists ids the gateway had retired and silently rerouted (Gemini 3.1 Pro ran Gemini 4 Argon, Gemini 3.8 Flash ran Gemini 4 Hydrogen, GPT-6.1 Sol, GPT-6 Sol, GPT-5.6 Terra and GPT-5.1 Codex Mini); saved selections of those ids move to the model the gateway was already running. Bring-your-own-key pickers add GPT-6.2 Sol and GPT-6.2 Astra (OpenAI and OpenRouter), Claude Fable 5.2 (Anthropic and OpenRouter) and Gemini 4 (OpenRouter).

  Usage cost estimates now use the providers' rates for Gemini 4, GPT-6.2 Sol and Astra, GPT-6.1 Terra, GPT-6 Luna and Claude Fable 5.2, instead of the catch-all rate.

- Release all public npm packages with a patch version bump.
- 2452408: Workspace app links now resolve correctly on every deploy shape. The registry `url` is always the app's own address (never a Dispatch page), and one resolver (`@agent-native/core/shared/workspace-links`) builds app, MCP and Dispatch links from it. On a hosted workspace, Settings › Apps › Browse apps and the org switcher open the right page instead of `/dispatch/apps/dispatch/apps`, and org switcher app links open the app directly.
- Updated dependencies
  - @agent-native/agentkit@0.237.2
  - @agent-native/design-system@0.237.2

## 0.237.1

### Patch Changes

- b3da817: Adding or removing an agent chat context item without focusing the composer no longer blocks the page while the chat re-renders.
- Release all public npm packages with a patch version bump.
- Updated dependencies [4857951]
- Updated dependencies
  - @agent-native/design-system@0.237.1
  - @agent-native/agentkit@0.237.1

## 0.237.0

### Minor Changes

- 6ad3f7a: Remove breakpoint authoring from the design inspector. `DesignSelectionProperties` no longer renders a Responsive rule section, `DesignLayerGeometry` drops its `responsive` field, `DesignPropertyInspector` drops the `responsive` section slot, and the design system drops the `responsive-rule` part and `--inspector-rule-width`. Core's Design action lists drop the retired breakpoint actions.

### Patch Changes

- 146f471: `TiptapComposerHandle.focus`, `setText`, and `setSelection` accept `{ preventScroll: true }`, so a host can focus a composer that is still moving into place without scrolling the page to wherever it happens to be. A composer that clears itself after a send keeps focus without scrolling its container.
- 9cfb56a: Add `composerHeaderSlot` to the agent chat, a row an app can put inside the message box above its context chips, and let `AgentSidebar` pass `composerHeaderSlot` and `hiddenComposerContextItemKeys` through. Export `AGENT_RESOURCE_CONTEXT_KEY`, the key of the chip that names the resource a scoped chat is open on. Editing and resending an earlier message now keeps the context items an app hides with `hiddenComposerContextItemKeys`, as a normal send already did.
- c78129f: Open the composer's model menu below its trigger when it fits there, and keep opening it above the composer when it doesn't.
- c770674: Send browser analytics events with a cookieless keepalive `fetch` (`credentials: "omit"`) instead of `navigator.sendBeacon`, so visitors' session cookies no longer reach the analytics service and signed-in visitors' events stop failing the CSRF check. Events still deliver while the page hides or unloads. Keepalive analytics bodies share the page's 64 KiB keepalive budget with action calls and application state writes, behind actions; a payload that does not fit goes without keepalive. Browsers without keepalive `fetch` fall back to `sendBeacon`.
- ea5b112: `FileStorageSetupPopover` takes an optional `side` (`"top"` or `"left"`), so a small upload button at the right edge of a panel can open the storage prompt beside it.
- a026ff7: Menus share a 240px base width (`--menu-min-width`, up from 160px) and now stop at 384px tall and scroll, as selects already did. A select popup opens at its trigger's width instead of a 160px minimum; `--menu-min-width` still sets a floor when given. Grid Size Picker's popover takes the same width with an 8px inset, 8px between its fields and 4px between its sections; its matrix sits in fixed 18px square cells holding 16px marks, 2px apart, and the previewed size gets an accent edge. Its Columns and Rows fields carry column and row icons, and the Rows field stays in place while rows are auto: it reads "Auto", typing a number fixes the count, clearing it returns to auto, and the Auto/Fixed choice opens from a chevron on the field's edge. Inspector selects (constraints, the selection properties, property tokens and the Grid Size Picker) open through the new `InspectorSelectPopup`, whose rows are 24px to match the inspector's fields. A bound property token's chip is outlined in the field's own edge color and text color instead of a filled gray badge, at the same 16px height with 4px sides. Input, Number Field, Select, Text Area, OTP Field, Button, Icon Button, Toggle and Segmented Control round their default size at 4px (`--radius-2`) instead of 6px, as Radix does at that height; the small size already did. A Slider's thumb is a plain raised dot with a 1px gray ring instead of an accent-colored border, and it stops at the track's ends instead of overhanging them. Medium text weight (`--font-weight-medium`) is 450, down from 480. A strong text weight (`--font-weight-strong`, 550) sits between medium and semibold, and the new `label-strong` text style (12/16 at that weight) sets section and popover headers; Text and Heading take `weight="strong"`. An inspector's trailing action column (`--inspector-action-width`) defaults to 24px instead of 32px, and neighbouring actions sit 4px apart with the field 8px before them. Menu, Select and Autocomplete popups pad 8px instead of 4px, so rows and their highlights sit 8px in from the edge, and highlighted rows round at 2px (`--radius-1`). A new Font Picker (`@agent-native/toolkit/ui/base-ui/font-picker`, part `font-picker`) opens a 272 × 448 popover from a font field with Fonts and Tokens tabs, a search field, a sources menu (all fonts, Google Fonts, or the fonts in this design), an optional Add font button, and a virtualized 24px list that draws each name in its own face; `@agent-native/design-system/components/font-picker.css` loads just its styles.
- Release all public npm packages with a patch version bump.
- b36a38c: Avoid a duplicate chat-context write when the local editor stages a passive selection.
- 0de29d0: A registry block no longer selects itself and focuses the editor when someone presses inside a panel, dialog or menu it opened, so those layers stay open. `SheetContent` takes a `container`, like `DialogContent`, so a sheet can open inside another layer.
- 45c40e2: Scrub inputs show the real value again when an edit is committed but the host never applies it, instead of keeping the rejected text.
- 4465d33: Core's search index ranks a title the query completes just below an exact match: "task prio" puts "Task Priorities" above "Task Priorities board", whichever is newer. Exact title matches are now tier 6 in `matchTier`, completions 5, and the lower tiers keep their numbers. The shared command menu keeps the selected row in view as results change, and moves the highlight to the first result when results reorder without changing how many there are, unless the person has moved the selection themselves.
- 532732b: When text saved elsewhere changes a page, the editor now replaces only the changed characters, separately for each place that changed, so the cursor stays where it was and Undo still reverts earlier typing, both inside a paragraph whose words changed and in untouched text between two changes.
- 2214716: The T3 Code row's Connect dialog now sends people to T3 Code's Settings › Sharing & access › Use in another app (MCP) › Something else… for the address to paste. Its first step used to point at Settings › Environments, which only lists other computers, so there was no address there for the computer T3 itself runs on.
- 24227f2: Load the design-system stylesheets from the toolkit styles so Base UI parts render styled.
- Updated dependencies [6ad3f7a]
- Updated dependencies [a026ff7]
- Updated dependencies
  - @agent-native/design-system@0.237.0
  - @agent-native/agentkit@0.237.0

## 0.236.0

### Minor Changes

- 6c84762: Add the opt-in "Connect to your agent" UX flow (`connect-to-your-agent` feature flag + Core Lab toggle), public app-aware `/mcp/connect/llms.txt` instructions endpoint covering desktop side-browser, CLI, and ChatGPT/Claude Web MCP App side-view modes, and one-click prompt copy surfaces under full-page prompt composers, in the empty chat sidebar, and in the chat header overflow menu.
- f8ad67d: `@agent-native/toolkit/app/filters` exports `FilterMenu`, the Filter menu apps should use: a list of filter lines joined by "and" or "or", with groups two deep, drag to reorder, a bottom sheet on phones and a field's pinned options above the lines. `FilterMenuWords` lists the filters in words for the button's hover. `FilterButton`, `FilterPanel` and `FilterBar` keep working. The toolkit now depends on `@dnd-kit/core`, `@dnd-kit/sortable` and `@dnd-kit/utilities`.

  `FilterField` takes `manyPerRow` for a choice field whose rows can hold several of its options, such as a sharing field, so a second pick from the menu adds its own line instead of widening the first.

  A filter with no finished rules is the default whatever its match mode: `isDefaultFilterState` ignores the mode then, and the URL leaves out `match=any` until a rule is finished.

- a1af52d: Finish connecting Google once. Mail's and Calendar's own Google sign-in now records a connection for every Google service the account's token holds, so connecting in either app makes both ready, and Calendar's connect flow asks for Gmail in the same consent. Adds the `GoogleServicesCard` toolkit component, which shows each Google service as ready or needing access with an incremental request for the missing one, and the idempotent `sync-google-connections` action that records accounts connected before this change. All behind the `google-suite-connect` lab.

### Patch Changes

- 1094e57: Only close an agent chat tab with Alt+W (Ctrl+W on macOS) or Ctrl+Alt+W when the keystroke comes from inside the agent panel, so host apps keep those chords.
- 4916392: Reloading a page while the agent is replying no longer leaves the saved part of the reply as a second copy above the full reply, and the reply no longer reappears starting mid-sentence. The "Connect AI to chat" notice is no longer hidden behind the attached Connect AI card.
- d1b2511: Escape during an inspector scrub now restores the field's starting value and keeps the layer selected, instead of leaving the scrubbed value in place and clearing the selection.
- 086321b: Scrub inputs no longer drop the first few pixels of a drag. The drag that crosses the jitter threshold now counts from the press point, so a pointer that moves 10px changes the value by 10px.
- c874ba0: Ensure Dispatch's "Open in new tab" always opens the standalone app URL (never Dispatch's `/apps/<id>` iframe host), add "Open in new tab" to the sidebar app context menu, and auto-detect iframes and embedded desktop/chat browsers (Electron, T3 Code, ChatGPT/Codex, Claude Desktop, Cursor, Windsurf, Tauri) so opening an app navigates directly to the standalone app at its root URL instead of loading inside Dispatch's iframe.
- 3812bcb: Fix Alt-drag on pixel scrub fields: fine steps now add up instead of rounding back to the starting value.
- 21d839a: Keep the Desktop app's chat sidebar open or closed state in sync across every app, so a closed sidebar stays closed after relaunch.
- Release all public npm packages with a patch version bump.
- 040332c: Stop the react-i18next "pass in an i18next instance" warning when first-paint chrome calls `useT()` before the i18n provider mounts, and render the runtime configuration notice and environment badge inside the app's locale.
- d6190e4: A click beside a selected block lets go of it and puts the caret in the next text the page shows, skipping hidden or see-through text such as an HTML block's closed source.
- 0d32852: The share popover's Invite button stays disabled until the typed text is an email address (or a group or agent is picked), instead of sending a value the server refuses with a generic error.
- 004a270: Give the desktop Share popover an accessible dialog name, matching the mobile sheet's title.
- b1e9f0e: Add the T3 Code agents Lab: with it on, Settings › Model has a T3 Code row under ChatGPT plan access that signs in to a person's own T3 Code through T3 Connect, shows the computer, access level and agents, and disconnects. New actions `get-t3-code-status`, `check-t3-code-address`, `disconnect-t3-code` and `search-t3-code-threads` back the row and let an app list that person's T3 threads.
- Updated dependencies
  - @agent-native/agentkit@0.236.0
  - @agent-native/design-system@0.236.0

## 0.235.1

### Patch Changes

- 409e04a: `@agent-native/toolkit/app/filters` exports line edits for a filter list where "and" binds before "or", such as `joinFilterLine`, `moveFilterLine`, `groupFilterLineWith` and `takeFilterLineOut`, and its `FilterFieldPicker`, `FilterOperatorSelect` and `FilterRuleEditor`, so an app can build its own filter menu.
- Release all public npm packages with a patch version bump.
- d70dc40: Switch workspace and `agent-native typecheck` CLI typechecking to native `tsgo` when available, falling back to `tsc`.
- 1f5e3fe: Settings > Model: when no provider is connected, the Default Model row offers an Add provider button instead of a disabled dropdown.
- 52757ad: Upgrade Vitest and `@vitest/*` packages to `5.1.2` and align workspace packages onto the pnpm catalog.
- Updated dependencies
- Updated dependencies [d70dc40]
  - @agent-native/agentkit@0.235.1
  - @agent-native/design-system@0.235.1

## 0.235.0

### Minor Changes

- 415f03e: A created file and an upload with the same name no longer become two files. Uploads used to store `/notes.md` while "Create file" stored `notes.md`, so the Resources panel listed two files named notes.md.
  - Uploads, "Create file", and renames now store the name without a leading "/". An upload whose path is only slashes is refused with a 400.
  - `notes.md` and `/notes.md` (with any number of leading slashes) count as one name when a name is claimed: creating a file only if the name is free, finding the next free name for an upload or a new skill, renaming or moving a file, and restoring a deleted file. In an organization, a shared file from before organizations that it can see counts too. If any spelling of the name is already stored, the claim is refused, returns the file already there, or moves on to the next free name. An upload resent with the same content returns the file already holding it under either spelling.
  - `POST /_agent-native/resources` takes `uniquePath: true`. It always creates a new file, at the next free name if the name is taken, even when the file already there is empty. A `uniquePath` create whose path is only slashes is refused with a 400. The Resources panel and the resource settings "Create file" now send it, so creating a file never replaces one. Without `uniquePath`, a create still replaces the file at that exact path. `useCreateResource` throws the server's message, `errorCode` and `details`.
  - The MCP `resources` read tool accepts a path with a leading "/" and finds the file under either spelling, trying the one asked for first. Skills are the exception: a skill read matches the exact path, so a skill's manifest and its files always come from one stored folder, and a skill path with a leading "/" is refused, as before.

  Known limits. Nothing changes files already stored as `/notes.md`. Ordinary reads, writes and deletes by path still match the stored path exactly, as before: `notes.md` doesn't reach a file stored as `/notes.md`. A name already stored in both spellings stays two files. When a shared file from before organizations is first saved in an organization that already has the other spelling of its name, the save is refused. Automations, default files seeded for a new user, and the compatibility moves of older files still claim a name by its exact path, as before; none of them writes a path with a leading "/". Two claims of different spellings of one name at the same moment can both succeed, because the database's unique key is on the stored path, not the name.

### Patch Changes

- 8959acb: Add the headless model for part sets. `@agent-native/design-system/model` describes a surface as rows with stable dotted ids, validates them against `MODEL_PARTS` (version 1 of the shared part vocabulary), defines the row attributes every part writes (`data-rid`, `data-part`, `data-rid-*`), captures rendered rows (names and state read from ARIA), and compares two renders structurally; it also maps a source rendering without row ids onto the model by selector and compares painted styles row by row. Toolkit's design system takes a `parts` part set, `ModelSurface` draws a model with it (toolkit's parts when the app names no part set; a part set that leaves out a part throws, as do an unhandled effect and an unfilled slot), and `checkPartSetEquivalence` checks one part set against another. A part set can also draw whole surfaces through `whole` (`settings` first), which `SettingsSections` uses when no renderer is provided.
- 3cf91b8: Let a design system replace Base UI primitives by name. `defineDesignSystem({ primitives })` takes replacements that receive exactly the replaced primitive's props, ref included; the Button family (`Button`, `ButtonLink`, `IconButton`, `IconButtonLink`) is the first set wrapped with `swappable`.
- 6409765: Focusing a shared editor's root no longer scrolls the page to it. On iOS and Android, TipTap focuses the editor root with no options, so ticking a check mark while the cursor was outside the editor jumped the page to the top.
- 3b2114d: `DragHandle` takes a `listItems` option that gives each item of a bulleted, numbered or to-do list its own grip, menu and drag, with drops between items and out of a list, and Mod-D and Mod-Shift-arrow keys for the item at the caret. It's off by default. The helpers it uses, such as `moveBlockTransaction` and `insertBlockAt`, are exported from `@agent-native/toolkit/editor`.
- Release all public npm packages with a patch version bump.
- a37f935: Add `revealWhileLoading` to `AppProviders` and `RequireSession` so an app can show its already-mounted tree, instead of the skeleton, while the session read is in flight. It is asked once per load, only applies when a session hint is present, keeps the tree mounted when the session resolves, and a signed-out or unreadable session still takes the app down as before.
- 4827e48: The comment box takes `submitDisabled`, which holds its send button and Enter back while the box stays editable, for a comment that still needs something before it can be sent, such as a mention.
- 4827e48: A word typed right after a person's mention chip in the comment box is saved with a space before it, as after an agent chip, so the mention isn't lost.
- 4827e48: Choosing Delete in a comment's menu now runs once the menu has closed, so a confirmation dialog it opens gets keyboard focus instead of losing it to the menu's button.
- 0a08ec4: `@agent-native/toolkit/app/extensions` exports `useSlotInstalls`, `useSlotExtensions` and `useSlotInstallActions`, so an app can build its own menu for adding and removing widgets in a slot. `ExtensionSlot` uses the same hooks, and a widget added or removed through either updates both right away.
- 3e81b56: Add a headless app shell. `@agent-native/toolkit/app-shell/sidebar-shell` describes an app's frame and sidebar as a `ShellModel` (regions, navigation entries, effects, bindings, shortcuts and read states), draws it with toolkit's house frames or a part set's `sidebar` and `app-shell` whole parts, shares the collapse, resize, peek, rename, reorder, history and shortcut behaviour across frames, and compares two renderings with `captureShellSnapshot` and `compareShellSnapshots`.
- Updated dependencies [8959acb]
- Updated dependencies
  - @agent-native/design-system@0.235.0
  - @agent-native/agentkit@0.235.0

## 0.234.0

### Patch Changes

- 0f7bf06: Chat links to another app in the same workspace now open in a new tab, and links that open a new tab show an external-link icon with a screen-reader hint.
- Release all public npm packages with a patch version bump.
- 459726e: Opening a saved thread by URL no longer redirects to a blank new chat when the thread has been idle for more than 12 hours.
- 0315ffa: Show readable chat errors for HTTP-prefixed service failures and announce the failed state to assistive technology.
- 124141d: Show a localized uncertain-write warning in live chat and saved history while retaining technical details for diagnosis.
- 4ad86d5: `VisualScrubInput` takes a trailing slot, a key handler that runs before its own keys, a draft listener, combobox ARIA props and an `apiRef` with `focus`, `blur` and `resetDraft`, so an app can build a token combobox on top of it.
- f037abc: Fix stacked bar series in combo charts while preserving independent target lines.
- 971ad70: Anthropic turns with adaptive thinking no longer fail with "Invalid signature in thinking block" when the tool list changes mid-turn: requests ask the API to drop a mismatched thinking block. A pending approval in the agent sidebar is no longer replaced by the "no longer running" banner. `createAgentChatPlugin` gains `onAgentRunNotStarted`, and `onAgentRunComplete` now receives the thread projection outcome.
- 631ee7c: Fix first-run onboarding hydration when Core is externalized during server rendering.
- Updated dependencies [e466d90]
- Updated dependencies
- Updated dependencies [dd1218f]
  - @agent-native/agentkit@0.234.0
  - @agent-native/design-system@0.234.0

## 0.233.0

### Minor Changes

- a57a58f: Add Image Card parts and edge-to-edge Dialog media and body slots. Compose both in the feature announcement recipe. Video playback controls stay reachable when a card has a full-card link. Long dialog titles wrap clear of the close button in either reading direction.
- a57a58f: Add a composable layer tree with keyboard navigation, selection, renaming, visibility, locking and subtree reordering. Set a viewport height to render large expanded trees with a bounded number of rows while preserving selection, focus, and keyboard navigation. Keep focus inside the tree when a document update removes the focused row, and navigate visible rows by typing their names. Horizontal arrow keys follow the reading direction. Drag previews check the selection and target without rebuilding the document order.
- a57a58f: Compose editable inspector sections, labeled property rows, transparency-aware paint swatches, and custom slider tracks and thumbs. Edit single or mixed frame dimensions with preview, commit, and cancel events. Compose token-bound solid and gradient fills, override inspector geometry, and keep overlays inside a scoped theme. Mixed flip selections expose their state to assistive technology and share the mixed-state indicator used by the aspect-ratio lock. Controlled number fields retain pointer movement when focus enters the scrub field. Inspector dimensions support one-pixel adjustments. Selection property updates and code previews retain the application’s geometry type. Compose axis constraints inline or in a compact picker, with keyboard-operable physical edge pins and independent mixed values. Set an accessible name on Select to label both its trigger and its portaled listbox. Alignment and grid size pickers support spatial keyboard navigation in right-to-left layouts. Paint fields support canceling numeric previews and interrupted stop drags, and gradient tracks follow the theme’s reading direction. Matching fills can be edited across layers while preserving each layer’s fill and gradient stop IDs.
- a57a58f: Compose editor workspaces with token-based stack, inline, and grid layouts and resizable panes with pointer and keyboard controls.

  Reuse the Design File panel and property inspector independently or together in the editor workspace.

  Arrange workspace tabs into persistent, resizable groups with pointer, touch, or keyboard docking.

- 87dfdb6: The shared filter kit's date editor builds a relative range, such as "past 14 weeks" or "next 3 months", in the directions the field's `dates` allows. `FilterButton` takes a child button to open the panel with, in place of its own, and an `align` for the panel. `FilterBar` and `FilterButton` take `clearable={false}` to leave out Clear when the app has its own. `FilterNouns.matchCount` and `showCount` are now optional, for apps that pass no counts. The filter bar's chips, its add menu and the filter panel now open as modal popovers: while one is open the rest of the page takes no clicks, so the click that closes it no longer also lands on whatever is underneath. `FilterBar`, `FilterButton` and `FilterPanel` take a `groupMode` for a group the user adds, `"or"` unless set. Rule and group ids now carry a part chosen once per page load, so an app that saves them can't get back an id it saved before a reload. Closing a group's chip drops unfinished rules only in that group, and the range form keeps a saved range's direction even when the field's `dates` doesn't offer it. The filter panel and a group's chip keep rules that were already unfinished when they opened, such as a draft an app saved, and drop only those left unfinished during the visit; `pruneFilterState` takes the ids of rules to keep for this. Changing a range to a single-date operator keeps its first date.
- a57a58f: Add a scoped ThemeProvider for appearance, app theme, density, radius, corners and registered palettes. Dialogs and other overlays inherit the theme of their nearest provider. Native form controls and scrollbars follow the nearest explicit light or dark appearance. Explicit left-to-right and right-to-left regions align keyboard navigation with their layout. Reduce WebKit style recalculation during continuous resizing when multiple app themes are loaded.

### Patch Changes

- 6f4b56e: The agent chat page header shows the full chat title on hover when a long title is truncated.
- c71955a: Connect Builder.io from browsers that refuse blank popups: when the host refuses the blank sign-in window, the connect flow opens its waiting page in the same click instead of reporting that popups are blocked. The app's own redirect to Builder no longer cuts off a popup that started on that page, which the app took for a closed window and reported as a failed setup 20 seconds into the sign-in.
- a57a58f: Keep loading button content mounted, preserve keyboard focus in interactive input slots, and render switch states distinctly in forced colors. App shell drawers and collapsed navigation tooltips inherit their overlay scope.
- 7c866e8: `AgentKitComposer` accepts `submitRequiresAiSetup={false}` for a host `onSubmit` that never starts an agent run, such as a keyword search box, so its submit is not refused when no AI provider is connected. Host overrides stay gated by default.
- 6f84c01: Format saved custom credential names as code so technical identifiers remain distinguishable from descriptive settings text.
- c541b37: Hide chat tool cells for calls to tools that do not exist instead of showing the raw tool name and dispatch error.
- Release all public npm packages with a patch version bump.
- a57a58f: Associate menu group labels with their command or radio group in menus, context menus and menubars. Menu transitions follow the popup lifecycle. Directional popups enter from their trigger side in right-to-left layouts.
- c3bcccd: Show the submitted message and progress while chat submission admission is pending, and clear that feedback if admission fails.
- bb20dd7: Show a plain translated message for generic failed chat runs, keeping diagnostic details available without resubmitting the request.
- 2a7cf8c: `AppSidebarNavItem` without `to` or `href` renders a button, and its label now lines up at the start like linked items instead of centering.
- 4b68858: Settings → Appearance now has a Theme row in every app, with System, Light and Dark, so people can see and change whether an app follows their computer. The early head script and the running app now keep the same saved theme, and a theme sent by a host app (the desktop app, an embedding page) shows without being saved as the person's own choice.
- b755252: Add `@agent-native/toolkit/craft` primitives (`ResourceStateBoundary`, `useCommandRegistry`, `SafeDestructiveAction`, `useOptimisticAction`), `craft-tokens.css` semantic/elevation/density/motion tokens, and updated `build-an-app` template skill guidance.
- Updated dependencies [a57a58f]
- Updated dependencies [a57a58f]
- Updated dependencies [a57a58f]
- Updated dependencies [a57a58f]
- Updated dependencies [a57a58f]
- Updated dependencies [a57a58f]
- Updated dependencies
- Updated dependencies [a57a58f]
- Updated dependencies [a57a58f]
  - @agent-native/design-system@0.233.0
  - @agent-native/agentkit@0.233.0

## 0.232.0

### Minor Changes

- 554a6aa: Turn MCP Apps cards on by default. A chat app signed in as a person through the app's own OAuth sign-in (as Claude and ChatGPT are) or a connect token, with write access, now gets cards without turning anything on, and the "App cards in chat apps" lab is gone from Settings → Labs. A card can open the whole app, so other connections get plain results with links: a read-only connection, a shared `ACCESS_TOKEN` (even with `AGENT_NATIVE_OWNER_EMAIL` set), an A2A token, a standalone stdio server, or a service principal. The ChatGPT app-directory catalog and first-party clients are unchanged. A chat app connected while the lab was off may keep its old tool list until it is reconnected. The retired `AGENT_NATIVE_MCP_APPS_INLINE` and `AGENT_NATIVE_MCP_APPS_INLINE_ALLOW_EMAILS` variables still do nothing; a mounted MCP server logs one warning at startup if either is set.
- 2308970: Add a user-level no-approvals mode (`no-approvals` setting and `AGENT_NATIVE_NO_APPROVALS_EMAILS` default-on env list) checked at `preparedCallNeedsApproval` in `@agent-native/core`, plus the Agent settings Approvals toggle in `@agent-native/toolkit`.
- 66de1ad: Add opt-in sharing, members and credential options: `ShareButton` takes `autoFocusInvite` (focus the add-people field on open and return focus to the opener on close), `confirmOrganization` (skips only the organization prompt; `confirmVisibility` still asks, and `useShareButtonController` takes the same opt-out as `confirmOrgVisibility: false`) and `onLinkCopied`; `MembersSection` takes `showDisabledInviteForMembers` and `onInvite`; workspace credential services take `allowDraftEdits` so an app can save a disabled, unvalidated draft and activate it after validation; an update that omits `draft` keeps a draft a draft. Defaults are unchanged.
- a911ca6: The shared filter kit's date fields get "is between" (a start and an end date, either way round) and read a saved "is not on" rule, which the menu leaves out. In the date editor, each date can be an exact date or today, yesterday or tomorrow. A date field with `times: true` also takes values with a time, such as "2026-10-22T09:00": a time without an offset is read in the caller's zone, and a row with only a day is compared by the day the time falls on. An app can pass `nestedGroups` to `FilterBar`, `FilterButton` or `FilterPanel` to let a group hold groups of its own, one level down; links write such a group as `g=1.1:any` and its rules as `r=1.1/…`, so older links still read. A field can name its `operators` to offer fewer than its type has; the editor, its presets, links and saved rules then take only those. A time zone this runtime doesn't know reads days in its own zone instead of throwing. New helpers: `filterOperatorsAcceptedFor`, `filterOperatorValueCount`, `filterItemRules`, `findFilterGroup`, `resolveFilterDateBound`, `filterDateInstant` and `filterDateValueHasTime`.
- bb6eb2c: Add a shared filter kit at `@agent-native/toolkit/app/filters`. Apps describe their fields once and get a chip bar (`FilterBar`), a rule panel with all/any matching and groups (`FilterButton`, which opens as a bottom sheet on phones), saved views (`FilterViewsControl`), and URL state with history (`useFilterUrlState`). Value pickers only offer values that exist, person fields offer "Nobody", dates offer relative presets plus an exact date, and pinned fields (such as where an item came from) can hide some rows by default, with `countFilter` reporting how many they hide so the app can say so. The pure model in `@agent-native/toolkit/app/filters/model` matches and counts rows on the server too. Copy is translated into all 11 toolkit languages.

### Patch Changes

- bfea22b: AgentPanel now uses the app-provided `newUiTabLabel` for untitled chats in the page header and thread list.
- bf07e40: The agent's resource writes can now refuse to write over a newer save. An agent's resource read starts with a `[revision …, scope …]` line, and the `resources` write action, `write-resource` and `pnpm action resource-write --expected-revision` take that revision back: when someone saved the file after the read, nothing is written and the write fails with `save_conflict` and the revision there now. Writes report the new revision, and a write without one still replaces what's there. `POST /_agent-native/resources` returns the `revision` too, and with `ifNotExists` it now creates only where no file is, so of two creates at once the second gets the first one's file instead of writing over it, and a shared create in an organization gets the organization's file from before organizations instead of hiding it behind a new copy. `useCreateResource` accepts `ifNotExists`, and `resourcePutIfSnapshot` takes `visibility`, `threadId`, `runId` and `expiresAt`. Toolkit's personalization settings save their instructions over the version each edit started from, merging onto a newer save and asking which version to keep when both changed the text.
- 062955d: Agent replies in toolkit chat now open with a line counting the pages, web pages, files and searches the agent read, which opens to list them with links. Reads and searches that still failed show above it in amber with their reason, and stay when the chat is reopened. Core's recover rule now asks the agent to name a needed read or search that still fails and say what the answer may lack.
- 05d86d4: Fix first-run onboarding hydration when Core is externalized during server rendering.
- ac21d0b: Let app chat surfaces admit a turn through their own durable action and reconnect to the core conversation with localized work steps. An admitted turn carries the composer's staged context and references.
- 5be6e23: Fixes automatic Builder.io account setup reliability across signup paths: a cold-start request to the Builder signup route now waits for the route instead of falling through, and signup callbacks during bootstrap no longer skip setup; Google signup from the login view and mobile/desktop Google exchanges are enrolled; cross-browser magic-link signups keep consent through a single-use landing disclosure; first-run onboarding sends users with an existing Builder account straight to sign-in; and provisioning failures keep a stable `provision_failed` code.
- 830feff: Remove the duplicate Cancel button from the invite form's "Paste many" panel; collapsing the panel now clears the pasted text.
- b578994: Chat-first Dispatch asks its app route which app a sent message is about while the agent's turn starts, and opens that app's pane as soon as the route answers instead of waiting for the agent to open it. It starts the app's embed session right away. If the agent then opens the same app, that pane moves to the agent's page; if it opens a different app, that app replaces it. Nothing opens for a chat-only, failed, unconfigured or late answer. Nothing opens either when the answer arrives after a newer message, after a send was rejected, after the agent or the person changed the pane, or after the person left that chat. `@agent-native/core/client/agent-chat` exports `reportAgentChatComposerSubmit`, `withdrawAgentChatComposerSubmit`, `subscribeAgentChatComposerSubmit` and `agentChatPreviousTurnText`; the toolkit chat reports each visible send through them.
- ac21d0b: Open the new thread as soon as an edited message starts its reply. Preserve work duration after reload, display model refusals as replies, and show each failed run with a single recovery card.
- 6facea0: Keep the Thinking indicator visible after a chat message appears while its run is starting, including when a queued message starts immediately.
- 234a3ba: Pressing Enter in the agent composer while the model list is still loading now shows the send button as busy, keeps the draft, and sends it once when the model resolves, instead of silently doing nothing.
- ac21d0b: Show a link to Model settings when sending a chat message requires connecting an AI provider.
- fbab2ca: Exclude a composer submission's own pending entry when checking whether a thread already has a turn in progress before announcing `agentNative.chatComposerSubmit`. First messages in new chats and follow-up sends after a previous run settles now report `queued: false`, so Dispatch's send-time app route runs while sends queued behind an active run still report `queued: true`.
- ac21d0b: Use the configured Builder.io model for new chats across provider groups, and preserve explicit model selections.
- 7e639f5: Allow apps to show localized generic details for unexpected route errors while retaining diagnostics.
- 6d231e9: Add the Design screen capture contract and link parser, for keeping a picture of a Design screen in another app's page: the request and the capture Design answers with (the screen's picture as a PNG at one width, its fingerprint and its design's sharing), the status read that reports each screen's fingerprint and open comments, and `parseDesignScreenLink`, which reads a screen's copied link (`/design/<designId>?screen=<fileId>`) and tells a whole board's link apart.

  `SourceEmbedFrame`'s header now wraps on a narrow page: its actions move under the title instead of squeezing it, and the source line wraps instead of being cut off.

- d4e0116: Add `@agent-native/design-system`: primitive and semantic tokens in W3C design token files that round-trip through Figma, an app theme per template, the type scale (10, 12 and 13px UI steps on 16px lines) and named text styles (`body`, `label`, `title`) as tokens, CSS, `type-*` utilities and a Figma text-style export, and a part catalog whose prop definitions generate each component's types, Storybook controls and manifest entry. Toolkit gains the components built on it under `@agent-native/toolkit/ui/base-ui/*` (Base UI with Radix Themes' props: `variant`, `color`, `size` sm and md at 20 and 24px, with md the standard, `radius`, `highContrast`), documented in Storybook. Nothing in toolkit or the apps renders them yet.
- 226913b: Allow embedded webviews inside Agent-Native Desktop (such as Analytics settings) to launch Builder.io OAuth authorization via `openBuilderConnectPopup` when no host `BuilderConnectTransport` is attached, refreshing expired signed connect URLs before opening while keeping desktop host renderers fail-closed when `transport.openConnectUrl` is missing.
- 1faef32: Dispatch now shows the app beside the chat when the agent works in it. An app opened beside a chat is visible instead of sitting in a hidden panel, the panel keeps its width when the width utility is missing, an open requested before a new chat has an id is kept until it has one, and delegating to an app's agent opens that app. The agent is told to open the screen for show and open requests and to send follow-ups on an open app to that app's own agent.
- f7bcd0f: Prevent a late thread snapshot save or stale thread URL sync from navigating back to `/chat/<threadId>` after the user or agent has already navigated away from `/chat` (for example to `/apps`).
- 0eeea8c: Prevent outdated plan and queued submission failures from displaying stale chat notices.
- e0eaf3f: The font size field now steps 1px with ArrowUp/ArrowDown and 10px with Shift, instead of jumping between preset sizes.
- 75c90a5: Finish pending chat snapshot saves before disposing their managed client.
- c8d851d: Automatic Builder setup at signup can now be enabled for exact hosted hostnames with `onboarding.builderSignupHostedHosts`, so an app copied from a template does not switch it on for its own domain. The sign-in page asks for an assignment only when the server has enabled the experiment for the request host, and the framework default stays off.
- ac21d0b: Hide Remove for inherited app defaults and show the server’s reason when a resource cannot be removed.
- ac21d0b: Allow loopback authentication URLs in explicitly local production builds and name the configured URL setting when validation fails. Let apps limit automatic cookie consent prompts to public pages while retaining visitor-initiated cookie settings.
- Release all public npm packages with a patch version bump.
- 798b8b1: Actions can ask for MCP approval from server state and say why. `mcpNeedsApproval` asks over MCP only, through the same grants, prompt and review page as `needsApproval`, without changing the action's listing, annotations or A2A exposure. `approvalNotice` adds server-computed facts, such as a cost and when an allowance expires, to the prompt, the review link and the review page; it runs with `ctx.askedAt`, the time the grant records as when the person was asked, and a notice over 2,000 characters fails the call. `approvalProof: "review-page"` accepts only the person's approval on the review page: a client's form answer never approves the call, and no-approvals mode does not skip it. `defineAction` refuses it on a reversible-write inline approval, which never links to the review page. An identical call uses the person's approval even after server state stops asking. `currentActionApproval()` from `@agent-native/core/action` tells a running action whether the review page or the client's prompt approved it, and `currentActionApprovalAskedAt()` when the person was asked for a review-page approval, so an allowance that expires at a set time can be recorded for the day they were asked.
- 75c90a5: Preserve literal entity text when rich editor content is saved and reloaded, while plain-URL autolinks keep their URL unescaped.
- ca69494: `useCollabReconcile` takes a new `mergedLocalSave` option: the text the host sent in a save whose answer came back merged with another writer's change, plus that answer's body and revision. When the hook plans that answer, and both the answer and the editor's current text still hold every change the host sent, it measures the server's change against the text the host sent rather than the older base. On a slow save the editor keeps typing past what it sent, and until now that made its own earlier text look like an overlap, so another writer's change stayed out until typing paused. With the option set, an agent's edit merged into a save shows up while the user keeps typing.
- 56ca9e7: Google sign-in from a hosted app in an Electron browser, such as T3 Code's, now returns to the app instead of a local address (127.0.0.1:8080). The automatic desktop gateway fallback only applies when the page itself is served from a loopback address; a configured workspace gateway return still applies as before.
- 8815d89: Clarify and localize recovery guidance when an AI provider requires email verification, and distinguish the app account verification email action.
- 786235c: Stop the App Default Model settings from selecting and probing a catalog-only Ollama engine when no app default is saved.
- caec4be: Keep sharing access controls reachable while invite suggestions are open.
- b879e94: Avoid duplicating final browser speech results in dictation.
- 626773e: Show recurring jobs only once on the Automations page and preserve their controls and state during updates.
- e675278: Add `useReviewMentionPeople` to `@agent-native/toolkit/app/review`, the people an `@` in a comment box can name, so every app's comments share it.
- bc7c1b3: Show labeled "Testing…" progress and a persistent, honest result when testing a stored or candidate secret in Settings.
- 4b67d85: Settings navigation page entries accept an optional `status` (`{ icon, label }`) that renders a trailing labelled icon, for example a calendar account that needs reconnecting.
- 862e5bf: Two-factor, integration settings, and channel enable, disable and setup requests need the same-origin marker, like other cookie-authenticated writes. Setting an organization's auto-join domain needs a verified email.
- 6938e7c: Pressing Escape while the invite suggestion list is fading out now closes the Share panel instead of being swallowed by the closing list.
- eb5c241: Pressing Escape in the share panel's invite field now closes the panel when no suggestion list is showing, instead of being swallowed by the hidden list.
- 99491ba: Surface catalog-backed typed action errors and explicit failed read states with retry. Restore focus to state-driven popover openers while preserving native keyboard and modal focus behavior.
- e01adee: The sign-in page now shows the cookie banner to visitors in the consent region, under the sign-in card and in the page's language, so a visitor can accept before signing up and have their signup attributed. Accept all, Reject all and Manage settings work as in the app. A visitor sent to the sign-in page from an app page keeps that page's `utm_*` and other source fields: `captureAttribution` takes a `landingSearch`, read when the sign-in URL has no source of its own. The server `signup` event now says why it carries no attribution: `attribution_consent` when `targeting` was not allowed and `analytics_consent` when `performance` was not, each `"withheld"` (the visitor said no, or their country needs a choice they hadn't made) or `"unknown"` (no choice and no usable country). Core now exports the banner copy as `@agent-native/core/localization/privacy-choice-messages`.
- ac21d0b: Let apps open a chat from a skill description and opt into recoverable skill removal. Open Skills settings without writing default files.
- 3ed4a65: Show a retryable error and disable the scheduling timezone select when the saved timezone preference fails to load, instead of presenting it as "Follow this browser".
- 5f3dacf: AgentPanel's page header title and chat list now use `newUiTabLabel` for an unnamed chat instead of always showing "New chat".
- d7de14c: An app can now handle the chat share menu's "Open in Claude / Claude Code / Codex" choices itself. Pass `onAgentShareHandoff` to `AgentSidebar` or `ShareButton` and it receives the destination, the agent-read prompt, the share link and the resource, instead of the browser launching a native app. A `sendTo.openInAgent` you pass still takes priority, and without either the menu opens the native app as before.
- Updated dependencies [6facea0]
- Updated dependencies [d4e0116]
- Updated dependencies [4163448]
- Updated dependencies
- Updated dependencies [88dad0f]
  - @agent-native/agentkit@0.232.0
  - @agent-native/design-system@0.232.0

## 0.231.0

### Minor Changes

- 2755d62: Add `billing.commercialSurfaces` to `agent-native.json` (env `AGENT_NATIVE_CONFIG_BILLING_COMMERCIAL_SURFACES`). It defaults to `"show"`, which changes nothing. `"hide"` removes credit units and amounts, plan upgrades, free-credit offers and referral rewards: usage reads as dollars and tokens (a run reports its provider cost and no credits), existing credit alerts can't be listed, changed or delivered and new ones can't be created, stored credit-alert notices drop out of the inbox, the credit notice, credit-limit email and run-details credits row are left out, a credits-limit error offers only Retry in the card and the transcript, the referral action returns nothing, and the Builder connect popover, model picker and first-run setup drop the free-credit pitch. A composer host sets the Builder choice's caption with the `builder.creditsOffered` adapter. `commercialSurfacesHidden()` (from `@agent-native/core/client/app-config`) and `deploymentUsageBilling()` let an app follow the same setting, and `AgentKitRoot` takes `showRunCredits`. With `notifications.usageLimitNotices: false`, usage-limit alerts are no longer evaluated or sent on any channel.
- 3d92e2e: Settings › Labs has a "Show all Labs features" switch that turns on every Lab the person hasn't chosen for. `set-labs-show-all` lets the agent flip it, the on/off state of each Lab is mirrored into the `labs` application state, and `assertLabEnabled` lets an action used only by a Lab refuse callers who haven't turned it on.

### Patch Changes

- 9f49abc: Apps in a workspace with no domain can now delegate to each other. When both apps share `A2A_SECRET`, the caller sends the person's own signed identity with no workspace claim, and the peer runs the call in that person's personal scope instead of rejecting an unsigned request. When a peer pauses the delegated task for approval, the chat shows a card that opens the peer's approval page, then continues the same task once the person approves it there. The card stays in the chat after a reload and closes once that task finishes.
- d863c6a: The editor drag handle's app menu request has `insertAbove()`, which adds an empty paragraph above the block with the caret in it. A menu in a dialog, such as a phone's bottom sheet, now stays open when the on-screen keyboard resizes the page, as a menu with `role="menu"` already did.
- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.231.0

## 0.230.0

### Minor Changes

- dce0894: Add `documentTitle(parts, workspaceName)` and `useDocumentTitle(parts, workspaceName, enabled)` to name the browser tab "<Page> - <workspace>". Small muted text in the notifications bell, runs tray and diff block now renders at full token strength so it meets 4.5:1 contrast.
- 675f590: Search can find pages by meaning as well as by words. A search index registered with `semantic: true` and an `audience` keeps page-chunk embeddings fresh (a resource returned with `semantic: false`, such as a trashed or hidden page, isn't embedded) through a second change-feed consumer, `search-embeddings`, which an app adds with `semanticSearchMigration()`; its backfill runs in the next drain, not at boot, and adding another later embeds every page again, as a new model version needs, since an `EmbeddingFamily`'s `version` is part of its embedding set. `searchSemanticIndex()` returns the nearest pages the searcher's audiences may match, or says why it couldn't (`off`, or `unavailable` with `no-provider`, `no-vector-store` or `error`), and never throws. It drops matches below the model's `minSimilarity`, a new optional `EmbeddingFamily` field: 0.30 for Builder's model and voyage-multimodal-3.5, so a question no page answers finds nothing by meaning. Embeddings use the organization's embedding provider and record usage for every call. Meaning search is on by default; an organization admin can turn it off in Settings → Infrastructure or with `manage-service-providers` `{ semanticSearch: false }`, which deletes the organization's vectors and those of its members' pages with no organization, which its provider embeds, and turning it back on queues every page again. Vectors live in pgvector by default; `configureSemanticSearch({ vectorStore })` swaps the store, and `createMemorySearchVectorStore()` from `@agent-native/core/testing` runs the whole path in tests without pgvector. The drain stores pages after each embedding call (one page a call for a provider whose new optional `EmbeddingFamily.inputsPerRequest` is 1, as Gemini's is), and when a provider answers 429, that owner's pages not yet embedded wait out its `Retry-After` (60 seconds to 15 minutes) with no attempt counted and no more calls for them that drain, instead of being retried one page at a time, while other owners' pages carry on; embedding failures from a provider now throw `EmbeddingProviderError` with the HTTP `status` and `retryAfterMs`.
- 2e1e77e: Saving a resource no longer silently overwrites someone else's newer save. Resource reads and writes now carry a `revision`; a `PUT /_agent-native/resources/:id` that sends it back as `expectedRevision` with new `content` is refused with a typed `save_conflict` carrying what's there now when someone saved other content after that read, and `useUpdateResource` accepts `expectedRevision`. A `PUT` without it still writes over whatever is there. Toolkit's `ResourceEditor` takes a new `saveContent` prop that saves this way, asks which version to keep on a conflict and offers the other back, and the Resources panel uses it.

### Patch Changes

- f6464e1: Add the shared pieces for keeping a copy of another app's resource in a page: the Analytics panel capture contract and link parser, the embed audience check, and the `SourceEmbedFrame` that frames such a copy. A capture carries the columns a panel's chart draws, its data source and time range, and the chart settings and key dates its dashboard draws them with, so the other app draws it with toolkit's `DashboardPanelChart`. `DashboardPanelChart` takes `asOf`, so a copy dashes the day its rows were read as unfinished, and fills a pivot's time range up to that day, instead of today. Share controls take a `confirmVisibility` check so a resource can ask before going public, with detail for the visibility it would save.
- 816c571: An action can set `approvalLabel` to word its approval card's question for the arguments that will run, and `set-resource-visibility` uses it to ask with the count ("Make 5 recordings public?"). A batch change's result card repeats the count in its detail line, where a long first title can't cut it off, and a live chat draws an action's result card once, as it does after a reload.
- 3fc2440: Dialogs and alert dialogs opened from state or a menu item return focus to their opener (or the menu's trigger) when they close, and an alert dialog clears a stale body lock like a dialog does. Enter in the composer submits a typed path that matches no slash command, and a design-system button keeps one element ref across re-renders so a popover anchored to it no longer loops.
- dce0894: Settings: `navFooter` pins content under the settings nav, `defaultPage` picks the page for a bare `/settings`, pages can be `unlisted` or own their `nestedRoutes`, and a page's header badge renders inside its title. `saveApiKeyValue` and `removeApiKeyValue` are exported. `ShareButton` adds `stagedInvites` (email chips shared together), `roleMenu` (a per-person role menu with Remove), and `invitePlaceholder`. `CommandMenu` accepts `settingsShortcutHint`. The editor exports `createListItemWidgets`. The composer adds `enterSubmitMode="plain"`, `ComposerEnterKeyContext` for Enter-inserts-newline hosts, opt-in `richTextEnabled` with `textBlockSeparator`, measures the model menu's room on every open, and shows a readiness-check failure while keeping the typed question for retry. Chat hosts can pass `composerAttachmentsEnabled`, `showContextPicker`, `emptyStateSuggestionsLayout` and `renderEmptyStateSuggestion`.
- dce0894: `AppProviders` keeps the theme preference under the app's own storage key, which an optional `themeStorageKey` prop can override. The error boundary reads the same key. Credential save, rotate and connect actions use the host theme's primary colors, so their labels stay readable in both light and dark themes.
- 0794eec: Settings: pages can be described as rows instead of a component (`defineSettingsPage({ sections })`), rendered by the new `SettingsSections` row renderer and its typed row schema, model and hooks from `@agent-native/toolkit/app/settings`. `SettingsSectionsRendererProvider` lets an app replace the row markup while rows, writes and disabled state stay in the model. The shell exports `SkillsSettingsPage`, `SettingsShellProvider` and `SchemaSettingsPageDefinition`, and the settings index exports `ConnectionsSettingsContent`. A deep link to one half of an OAuth client ID/secret pair also shows the other half, and opens the secret when the ID is already saved.
- 817593c: When Agent-Native Desktop hosts an app's chat and moves the app's sidebar to the right edge, the sidebar's collapse and expand icons now point the way the sidebar moves.
- 6c6a245: When an open editor picks up a newer saved body, it now takes in changes to other blocks inside the same list, quote or toggle as the one being typed in, and it no longer waits for typing to pause. A change to the very block being typed in is no longer saved over: the editor keeps it pending instead of reporting a merge, so the host's next save goes out against the body its text was written on, and the editor plans the change again on the next edit or snapshot. On a live collaborative doc the whole body waits in that case, since the server marks a revision taken in whole.
- 01e4cc6: Labs settings show a Lab the host product decides as set and read-only, instead of a switch whose choice the server wouldn't apply. After a save, a row shows what the server says it applies, rather than the choice it sent, and a failed save reads the Labs again so the row shows what was saved. A Lab with a saved choice offers Use default, which clears the choice. Keyboard focus stays on the row after a save, on its switch or its first button, instead of dropping to the page while the switch waits for the server.
- Release all public npm packages with a patch version bump.
- 8360101: Add an Add to Claude button to the Claude MCP setup guide that opens Claude's add-connector dialog with the app name and MCP URL filled in, with the manual steps kept under Manual setup. The Claude Code command now adds the server with `--scope user` so it works in every project, and the VS Code fallback points to Chat: Open Customizations → MCP Servers. The setup pages' connection details and test prompt use the same outlined cards as the rest of Settings, their copy buttons are icon-only with a tooltip, and long commands wrap instead of clipping.
- f53f27f: A shareable resource type can name resources that go public with it and leave public with it, such as a page's sub-pages (`publicFollowers`, which returns the ones that are public or the ones that aren't, as asked). `set-resource-visibility` changes them in the same all-or-nothing call, up to 500 in one call, checks again after its writes for one created meanwhile, and reports `followersChanged`. A widget ticket, pinned to one resource, can take them back from public but not carry them public or give the organization more than view access to them; `list-resource-shares` returns `publicFollowers` to managers, with `publicFollowersMore` past 500, and `ShareButton` shows it through `publicFollowersLabel`.
- d8c2381: Agent mentions in review comments leave space for the text that follows them.
- 428b8b9: Route generic review agent comments through host chat with their thread context.
- 5c2d0ab: Analytics' dashboard chart components now live in the toolkit. `DashboardPanelChart` (`@agent-native/toolkit/app/dashboard-charts/DashboardPanelChart`) draws a dashboard panel from rows already loaded, the way an Analytics dashboard draws it, and `DashboardPanelChartHostProvider` lets an app add its own data notes and session replay links.
- Updated dependencies [dce0894]
- Updated dependencies
  - @agent-native/agentkit@0.230.0

## 0.229.0

### Minor Changes

- f152dfe: Shared workspace UI improvements: the agent composer keeps drafts per session and can show filled, stacked suggestion cards; chat history can group by date and collapse edits; profile settings can remove a photo and say when email delivery is not set up; the rich editor gains a table context menu and isolates a crashing node inline; Mermaid blocks keep their labels; settings return to the right page under a mounted base path; and share, integrations and org switcher menus are clearer.
- e79c1ae: Comments & Review Kit: the comment box formats. Select text for a bar with bold, italic, strikethrough, code and links, use their shortcuts, or type Markdown as you go, including lists, quotes and code blocks. The box saves Markdown that shows the way it looked, opens a saved comment the way it shows, and reads pasted text as Markdown. `@agent-native/core/review/markdown` converts between a comment's Markdown and the box's document, and `findCommentMentions` in `@agent-native/core/review/plain-text` finds a comment's mentions the way the renderer chips them. Cmd/Ctrl+K in the box opens its link field even in apps whose command menu takes the shortcut from editable text: the command menu now leaves it to any field inside `data-command-menu-shortcut="own"`. The box shows its placeholder again once a comment is sent.
- a6ccc79: Comments & Review Kit: the comment box keeps drafts and takes images. `useReviewCommentDraft()` keeps a box's unsent text, mentions and images in the browser per thread, reply or edit, so a reload doesn't lose them. Give `ReviewCommentComposer` `images` and `onImagesChange` and it uploads pasted, dropped or picked images, up to five, and sends a comment that's only an image; a paste with text in it still pastes as text. Give the box the draft's `target` as `imageTarget`, so an image still uploading when the box moves to another draft isn't added to it. `create-review-comment` and `reply-review-comment` take an empty body when the comment keeps an image, and refuse one with neither as `empty_comment`. `update-review-comment` takes `attachments` to change an author's images, checked as a new comment's are; sent without `expectedRevision`, an image edit is refused as `revision_conflict` if the comment changes before it saves.

### Patch Changes

- a4a4f9e: Background tasks started with `agent-teams` now finish in Chat's task list once the agent reads their result, keep their name and description after a reload, and no longer repeat as separate status cards. The answers summary after guided questions is given once. An `@`-mentioned agent's reply shows as one message in its step instead of one row per streamed piece.
- 988cdee: The shared command menu can show an app's chip in its search field (`inputAdornment`), let the app handle keys first (`onInputKeyDown`), run a command without closing (`closeOnSelect: false`), and tell custom content which row is highlighted (`selectedValue` in `renderContent`), for app-owned previews.
- dfe5aa0: Return a typed 409 instead of a 500 when the organization changes during a Builder credit check, and send explicit personal scope from the shared notice.
- fceb6b5: Keep app toasters available outside session gates while sharing the app's locale.
- 425c9ac: Fix first-run hydration when Core is externalized during server rendering.
- Release all public npm packages with a patch version bump.
- 9af0433: Add an optional `menuHeader` slot to `OrgSwitcher` for app-owned content above the organization list.
- 79bc394: Refresh AI readiness after automatic Builder account setup succeeds.
- cf9ff10: Fix a crash when dictated text finishes after the composer draft was cleared or edited.
- Updated dependencies [f152dfe]
- Updated dependencies
  - @agent-native/agentkit@0.229.0

## 0.228.2

### Patch Changes

- Release all public npm packages with a patch version bump.
- 75f2dbb: Question card buttons (Skip, Submit, Show another set) stay inside narrow cards instead of running past the edge.
- Updated dependencies
  - @agent-native/agentkit@0.228.2

## 0.228.1

### Patch Changes

- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.228.1

## 0.228.0

### Minor Changes

- 8656de2: AgentKit React exports Trace parts (`Trace`, `TraceLine`, `TraceIcon`, `TraceTitle`, `TraceDescription`, `TraceCollapsible`, `TraceCollapsibleTrigger`, `TraceCollapsibleContent`) and Code Block parts (`CodeBlock`, `CodeBlockHeader`, `CodeBlockTitle`, `CodeBlockActions`, `CodeBlockCopyButton`, `CodeBlockContent`, `CodeBlockLine`, `CodeBlockFooter`, `useHighlightedCode`) for building custom renderers that match the default transcript. Every default step row (the live working row, work groups, activities, work steps, reasoning, tasks, and agent messages) now renders through Trace, and failed agent messages use the amber warning triangle. Fenced code in replies is syntax highlighted and labeled by language name. Tool input and results are highlighted code blocks with a copy button, and a tool that runs code or a command shows that source instead of escaped JSON. A message's citations render as one "Used N sources" step. `StackTrace` and `parseStackTrace` show a V8 or Python stack in a tool result as an error title with the caller's frames first and framework frames folded. `Terminal` shows a shell command with its streaming output, exit code, and duration; coding-tool command calls render through it, and a failed command uses the amber warning color instead of red. The composer's context ring and its usage panel are AgentKit parts (`ContextUsageRing`, `ContextUsagePanel`) styled with AgentKit tokens; the `context-ui` names still work, segments take a CSS `color` as well as a `colorClass`, and the ring fill reads `--agent-kit-progress-color`. `FileChange` shows a file the agent edited or created: an edit's diff with +/− lines, or a new file highlighted with line numbers. Chat's Files changed summary and edit and write cells render through it, a long path keeps its file name visible, line counts come from the diff, and an unchanged line after an edit now shows as unchanged instead of removed and re-added. Diff colors read `--agent-kit-diff-added-color` and `--agent-kit-diff-removed-color`. Sending a message now holds it near the top of the transcript, with a sliver of the previous turn above it, while the reply streams in below; once the reply fills the view, the transcript follows it as before. Pass `anchorTurns={false}` to `AgentKitChat` to follow the bottom from the moment a message is sent. AgentKit now uses one radius scale set by element size instead of the theme's `--radius`: 4px for anything 24px tall or less (icon buttons, chips, inline code, menu items), 8px for 32px buttons, the user bubble, code blocks, cards and popovers, 12px for dialogs and large previews, and 16px for the composer, so nested corners stay concentric. The Send, Stop, voice and scroll-to-bottom buttons are rounded squares instead of circles, and chips are no longer pills. Hosts can override the steps with `--agent-kit-radius-xs`, `-sm`, `-md` and `-lg`. The composer's model menu is now just the models, More models and Effort: the model details card, the printed 1-9 numbers (the digit keys still pick a model and are announced to screen readers) and the Recommended badges are gone, and the menu uses the shared composer popover surface. Keyboard and screen-reader fixes: each message's actions are one tab stop with the arrow keys, Home and End moving inside (a `toolbar`), and a "Skip to message box" link comes before the transcript. Regenerate, Fork and the branch arrows stay focusable with `aria-busy` while they run, and the branch arrows use `aria-disabled` at either end. Scroll to bottom, Stop and Regenerate pressed from the keyboard hand focus to the composer instead of dropping it to the page. The status region now also announces a run that is waiting for approval or input and one that was stopped. The @ and / menus are a labeled listbox the editor points to with `aria-controls` and `aria-activedescendant`, so the highlighted row is announced. The pasted-text Remove is a real button beside the preview, and removing any attachment returns focus to the editor. The running shimmer sweeps between two readable text colors instead of fading toward the background, and with reduced motion it shows plain text. The @ menu translates a mention provider's section label through the app's catalog, so Chat, Analytics and Clips show "Conversations", "Dashboards" and "Recordings" instead of the raw `composerSources.group` key; a plain label still shows as written. More accessibility fixes: counts, pending steps, diff counts, menu headers and error text now reach 4.5:1 (hosts get `--agent-kit-danger-text`, since a theme's `--destructive` is sized as a fill), and composer load failures are amber instead of red. The focused composer border reaches 3:1. A failed agent chip is amber with a triangle and says "Failed" to screen readers, a rejected command shows a triangle, and the context caption shows one past 80%. A failed context chip's reason is read with the chip and shown in Retry's tooltip, approval menu hints are a second line, unavailable message actions stay focusable and show their reason, an open step shows its full title, and a queued message shows in full while its row has focus. Code, terminal and stack trace copy buttons show on touch screens, the transcript scrollbar shows on hover, and the inline disclosure row and a failed attachment's Remove have 24px targets. Copies are announced, a failure is announced once, step names are announced at most every 10 seconds, each turn has a hidden heading, code blocks and tables are named groups instead of landmarks, queued thumbnails are named, and each composer paragraph takes its own text direction. One visual system: AgentKit and composer borders use one hairline (`border-border`) instead of five strengths, with the composer the one deliberate exception. Composer, mode, queue and approval menus share the 8px popover surface with 4px items; the shared `ui/dropdown-menu` primitive is unchanged. Every chip (composer mentions, file and skill references, context chips, sent mentions, agent chips) is 20px tall with 4px corners and 12px text. Failures are amber with a triangle everywhere, including a run failure that cannot be retried, command and feedback errors, connection notices and the render-error card, which drops its tinted fill; red is kept for destructive choices. AgentKit's stylesheet reads the caption, supporting, density and new `--agent-kit-body-font-size` type tokens instead of raw sizes. Approval, connection and widget cards share one frame: hairline border, 8px corners, no shadow and 12px padding. Queued messages are 32px rows with 8px corners at an 8px inset, and the queue's unused component CSS is gone. Each delegated agent is one collapsible Subagent step instead of separate "delegated", "working", "sent a message" and "finished" rows mixed with other agents': the row names the agent, says whether it is working, finished, paused or needs attention, and shows its task, latest progress, how long it worked and why it failed. Inside are its own tool calls (which no longer disappear from the transcript), its messages and its reply. A delegated agent's task moves into its step, and an agent still marked working when its run ends shows as finished. `formatAgentInteractionDetail` on `AgentKitProvider` and `AgentKitRoot` supplies an interaction's detail text; Chat uses it for its localized delegation failure reasons instead of a custom failed-row renderer. The Agent tasks summary says "2 of 5 done" instead of a bare count, and a task's own progress reads the same way. `QuestionCard` shows the agent's questions above the composer in the composer's frame and type scale: a "Question 1/3" header, one-line numbered options with Recommended first, a written-response field that takes the composer's focus border, the composer's dictation mic beside it (`renderResponseControl`), and Skip and Next, then Send, which delivers every answer in one message. Number keys and arrows pick options, focus follows each step, and a required question cannot be skipped. Chat renders the agent's questions through it with the new `GuidedQuestionCard`, while `GuidedQuestionFlow` keeps its full-panel layout for Analytics and Slides; Chat now shows a question as soon as the agent asks it instead of after a reload or a window refocus. `VoiceButton` takes `showShortcut={false}` for a mic outside the composer, whose ⌘⇧M shortcut it does not own. `QuestionCard` also asks color questions (a swatch on each one-line option), slider questions (one row showing the value that will be sent, starting at the midpoint) and file questions (a "Choose files…" button, dropping onto the card, and 20px chips), and takes `submitLabel` and `skipLabel`. The /chat route now localizes every AgentKit string the sidebar chat does (agent, task, feedback, queue, usage and branch copy was English there in other locales); both share `agentKitChatLabels`. Activity and tool rows say Running, Failed or Stopped to screen readers, since their title is the step's name. An unavailable message action's reason is its accessible description, and pressing it opens the reason's tooltip on touch screens. A failed tool call inside a Subagent step keeps its row instead of showing only its error text.
- 8175f2d: Feature flag changes now say which rule they change. A flag can have a rule for every organization and an organization's own rule, which replaces it; `set-feature-flag` takes `scope: "org" | "global"`, only emails on the app's feature flag admin list can change the rule for every organization (from inside any organization), and `list-feature-flags` reports both rules, which one is in effect, and any rule that couldn't be read. A stored rule that can't be read now evaluates off everywhere, including when it is an organization's own rule over a global rule that is on, and `evaluateFeatureFlagStrict` throws on it. Enabling a flag for yourself adds to the rule in effect: it fails with a 409 on a rule that can't be read, and on an organization that follows the global rule, instead of starting that organization's own rule; turning a flag off or replacing its rules writes the whole rule either way. A rule the caller can't change is listed as `withheld`, with its mode, percentage, and how many emails and organizations it targets, but not which (`FeatureFlagRuleSummary`). The flag editor names where a change applies, shows when an organization's own rule overrides the rule for all organizations, and disables "Enable for me" where the server would refuse it. Breaking for TypeScript consumers: `FeatureFlagMetadata.rules` is now optional, absent when the rule in effect couldn't be read or is withheld, and `FeatureFlagStoredRule` has a new `withheld` state.
- 78738f3: People can switch skills on or off for themselves, and organization admins can choose how each shared skill starts for people. Every skill in Settings → Skills has a switch that changes only the agent of the person who flips it. Admins mark each organization or Dispatch skill Recommended (on until someone switches it off, the default), Optional (off until someone switches it on) or Required (on for everyone, with a confirmation first). A Required skill wins over a same-named skill of anyone's own: their version is kept but unused, in the prompt and in explicit references. Admins see how many people switched each skill and how many keep their own version, never who. Switching or marking a Dispatch skill changes this app only. Nothing changes until someone acts. The new actions are `get-skill-choices`, `set-skill-switch`, `set-skill-mark` and `get-skill-choice-counts`; the client hook is `useSkillChoices` from `@agent-native/core/client/resources/use-skill-choices`.

### Patch Changes

- ade88da: An app can now draw the agent chat inside its own panel, and the Share button can show as plain text.
- c8c081c: Keep a message sent from a closed agent panel when it opens a new chat, such as one sent from New automation. The panel cancelled it as meant for the chat it showed before, so the message never arrived and its text was lost.
- da0d6d2: The Builder.io connect popover and first-run onboarding now say "15 free credits a day, up to 60 a month" instead of "60 monthly Agent Credits", so the daily limit is not a surprise. Every locale is updated.
- 353cb43: Hide Create organization in the account menu when `ORG_CREATION=closed`, matching the no-organization screen and Team settings.
- 40362af: In a collaborative editor, when someone else types in the paragraph you're typing in, your cursor stays after your own last letter instead of jumping back into your word, so your words no longer get mixed into theirs.
- 8656de2: Run a custom agent when you @-mention it in the agent chat. The mention reached the server without its reference, so the main agent answered by itself instead of handing the question to the agent you named. A mention in the first message sent from Chat's Get started page now reaches the run too.
- 54b3cc3: Right after sign-up, the app's home no longer flashes before or between the "What best describes your role?" screens. The startup skeleton stays up until the app knows whether onboarding starts, and apps with a first-paint home (Design, Slides) paint the plain skeleton instead while first run may start.
- Release all public npm packages with a patch version bump.
- 8930066: Match dropdown, context, and menubar menus to shadcn's Nova menu spacing: 4px menu padding with inset rows, separators with 4px above and below, and 6px item padding. The account menu now uses the standard menu rows instead of its own smaller text and labels.
- bea9322: Require verified organization identity, scope background reads to the current organization, restrict shared MCP identity hints and recap agent tools, protect logout from cross-origin requests, confirm extension-submitted agent turns in the host UI, and let users approve exact outbound origins for custom keys without replacing their values.
- b6222c2: Use compact split controls for resource sharing, and support link-only viewer surfaces and resource-specific general access controls.
- bdefc2e: Refresh MCP client setup instructions and align MCP settings with the existing Settings hierarchy, using branded client rows, focused detail pages with named setup stages using the same shared numbered-steps renderer as Docs with borderless secondary circles for MCP and copyable connection details, connection actions and immediately copyable test prompts within setup steps, OAuth details where required, a compact setup-guide footer, Figma-matched spacing and setup copy, local-address guidance, copy feedback, accessible destination indicators, manual configuration on demand, shared shadcn surfaces, input groups, and error feedback, and server-backed connection badges and activity in the client list and details.
- Updated dependencies [8656de2]
- Updated dependencies
  - @agent-native/agentkit@0.228.0

## 0.227.0

### Minor Changes

- a467c58: Show one shared toast when a save fails instead of failing silently. `useActionMutation` now announces a failed write that nothing else handles (`errorNotification: "auto" | "shared" | "caller"`, plus an `errorLabel` title), `@agent-native/core/client/write-failure` adds `reportWriteFailure` for writes that are not mutations, and `AppProviders` mounts the toast. A typed 4xx refusal shows its own message, offline, timeout and permission failures show translated text, and a 5xx stays generic. Background saves and mutations that render their own error opt out with `errorNotification: "caller"`.

### Patch Changes

- ba1a7d3: `AgentShareSection` fetches a fresh agent link when the one it holds is about to expire, on reopening or on Copy, the same as the Share panel's Send to menu.
- 48d9de3: Place the optional Builder signup agreement alongside the existing terms and privacy footer.
- d1fa5c5: Keep Builder.io reconnect available in chat and Settings when credentials expire or grant status cannot be read. Add reconnect controls to healthy and failed integrations without overlapping error messages.
- 6e8b91a: Support app-scoped Builder signup experiments and consented activation before first-run onboarding.
- cd176a0: A collaborator's selection is tinted in their colour, and the text inside it stays at full strength.
- 0f27dbe: Every connected integration tile opens a detail page

  A connected remote MCP server's tile was an inert element whose only control was a "…"
  menu, so a connected integration (a remote MCP server or a custom one added by URL) could
  not be opened, inspected or reconnected — while a catalog tile always could. Connected
  tiles are now links to the same settings detail page, and the page resolves a connected
  server that has no catalog entry (a custom integration) by the slug the tile links to,
  showing status, scope, tools, the error reason, Reconnect and Remove. The id convention
  lives in one module so the tile and the page cannot drift apart.

- 17bf02d: Identify hosted auth shells before app configuration loads, and record Builder signup enrollment and fallback outcomes for end-to-end experiment tracking.
- 4a3c8c7: Use full-page Google sign-in redirects by default in ordinary browsers, preserving popups for embedded apps and explicit popup overrides.
- 7f5db5c: Fix Google sign-in failing with `Invalid desktop exchange challenge.` on apps with a stricter Google auth route, such as Clips. The browser redirect no longer carries a desktop `flow_id`.
- f94438c: Keep an open editor's unsaved text when the page's timestamp moves but its body doesn't, as after a rename elsewhere. `useCollabReconcile` no longer treats that snapshot as newer than the doc, so it doesn't replace the doc with a body the editor already took in.
- 46ed84c: A fresh server no longer loads React DOM's server renderer, the sign-in pages and their icon set before it can answer a request. `createToolkitAuthPlugin` loads them before the first page request instead: any GET outside the routes the server answers before the app's router (the framework routes, `/api`, `/mcp`, `/.well-known` and `/assets`), or a browser navigation. It reads each path as the auth guard does, with `getAuthGuardPath`, which core now exports from `@agent-native/core/server/auth-guard-path`. The server's agent-presence code no longer imports React. `renderSignInPage` and `renderResetPasswordPage` may now return `undefined`, which serves core's fallback markup for the auth client script to render in the browser. An app that passes the toolkit's `renderAuthPage` to core's `createAuthPlugin` or `createGoogleAuthPlugin` itself should `await loadAuthPageRenderers()` before serving a sign-in page, or it gets that fallback, cached like the full page. `createGoogleAuthPlugin` now renders its sign-in page for each request that shows it, rather than once at startup, so a renderer that loads later still reaches the page.
- 3142f57: Show a working turn's live activity row below the reply's latest text instead of above it, so long narration no longer pushes it out of view while the agent is still working.
- Release all public npm packages with a patch version bump.
- ec21102: Failed resource uploads, resource saves, and community app installs now use the shared write-failure toast, so the notice says why the save failed, such as being offline or lacking permission.
- 36106a3: Show a saved integration access token as connected on its Settings page, refresh composer integrations when a key is saved, and register Dispatch's provider API runtime so its connected integrations appear. Composers can now claim a paste as app context (`onPasteContext`). A checkbox set to `"indeterminate"` now shows a filled dash instead of a check mark. When the saved token cannot be read, the integration page says so and offers Try again instead of showing no action.
- ba1a7d3: `ShareButton` takes `hideSendTo`, which leaves the Send to menu out of the Share panel for an app that offers those destinations in a tab of its own.
- 36074ef: Fixes for hiding shared chats that fail. When the server refuses a hide, `useChatThreadList` and the toolkit's chat history now fetch the list again. Before, a chat whose access was revoked while the request was out came back and stayed listed until the next refresh. In the toolkit's chat history, a hide that fails after you switch views or close the list now replaces the "Hidden" toast with the error. Before, the toast kept saying the chat was hidden.
- d4f3450: The composer shows one primary control while a run is active: Stop while the draft is empty, Send once you type. Send no longer appears beside Stop, and Escape still stops the run mid-draft. A stopped run also no longer says "This run can't be continued anymore" once a newer run has picked up the thread.
- 6189d88: Keep the viewport anchored when reordering a block within the same editor.
- 7c7bf12: `TooltipTrigger` opens its tooltip again when keyboard focus lands on a control inside the trigger, such as a column header's menu button. A click that hands focus back still leaves it closed.
- Updated dependencies
  - @agent-native/agentkit@0.227.0

## 0.226.0

### Patch Changes

- 5e251c0: Preserve Builder connection cancellation checks across asynchronous operations.
- 5ee10e8: Separate app context from scoped workspace integration contributions in the shared composer, preserve references through app handoffs, and revalidate integration access before engine dispatch. Preserve bounded app-owned source identifiers in composer draft metadata. Support transport-owned binary uploads in AgentKit and provide the native file-storage upload lifecycle across shared composers.
- 9aabcfb: Add a pre-signup experiment for automatic Builder account activation with recorded acceptance, verified identity checks, and a new-account-only provisioning contract.
- Release all public npm packages with a patch version bump.
- Updated dependencies [5ee10e8]
- Updated dependencies
  - @agent-native/agentkit@0.226.0

## 0.225.1

### Patch Changes

- Release all public npm packages with a patch version bump.
- Updated dependencies [1a62c08]
- Updated dependencies
  - @agent-native/agentkit@0.225.1

## 0.225.0

### Minor Changes

- aeb3d12: Let the share panel choose what general access allows. Anyone at the organization gets a role picker for Can view, Can comment, or Can edit, and Anyone with the link gets one for Can view or Can comment. `set-resource-visibility` takes an optional `role` with `visibility: "org"` or `"public"`. The organization's role is stored as the share grant to the resource's own organization, and the link's role as a share row for the new `link` principal, which only signed-in callers receive and which is never listed or shared as a person. Each is removed when the resource leaves that visibility, and raising the link role needs the same approval as making a resource public. `list-resource-shares` returns `linkRole` for a public resource. `useShareButtonController` adds `generalAccessRole`, `canSetGeneralAccessRole` and `handleGeneralAccessRole`, and while visibility is `org` its `shares` no longer lists the organization grant. `ShareGeneralAccessRow` takes `roleCopy` and `allowedRoles`.

  Going from private to the organization no longer opens a confirmation for every resource type. A registration opts in with `confirmOrgVisibility: true`, which chat threads set; `useShareVisibilityTransition` takes the matching `confirmOrgVisibility` option.

### Patch Changes

- 9108a0b: Keep a reply box expanded until a press outside it has finished, so collapsing it can't move a Resolve button or other control out from under the pointer.
- 59b8c47: Stop the composer from re-rendering on every editor update, which could hit React's maximum update depth.
- Release all public npm packages with a patch version bump.
- 7557e39: The composer's @ menu lists an exact name or alias match first, so typing "@ai" picks the agent that answers to "AI". A host that passes its own mention list without the default search keeps that list's section order, even for a section named "Agents".
- bce674a: Stop AppProviders logging React 19's "Encountered a script tag" error in dev on every private page load.
- Updated dependencies
  - @agent-native/agentkit@0.225.0

## 0.224.0

### Minor Changes

- 6552f04: Let organizations hide Agent-Native.com hosted apps in Dispatch, group Dispatch's app pages into Pinned apps, Apps, and Agent-Native.com hosted apps, and keep the sidebar to pinned apps.
  - Organization owners and admins get a "Show Agent-Native.com hosted apps" switch under Settings › Organization › Apps, backed by the new `get-hosted-apps-settings` and `set-hosted-apps-settings` actions (recorded in Dispatch's audit log, on by default). When it is off, Agent-Native.com hosted apps leave Dispatch's app lists, `list_apps`, and the Dispatch agent's app context; `list-connected-agents` still returns them marked `hiddenFromLaunchers`, and `call-agent` by name still reaches them. An unreadable stored value hides Agent-Native.com hosted apps and Settings offers to repair it.
  - Core adds `registerAgentContextAgentFilter` and `discoverAgentContextAgents` so an app can narrow the peers its own agent is shown (`<available-apps>`, relevant apps, @-mention Connected Agents, `describe-workspace-apps`) without changing `discoverAgents` routing.
  - Home, New chat, and All apps show Pinned apps, Apps, and Agent-Native.com hosted apps sections. The sidebar shows pinned apps, or until something is pinned, three suggested apps, above an All apps link. Every app row has a visible pin button, and pins stay in sync across surfaces. The toolkit apps rail accepts optional `sections` and `onTogglePinned` (pin changes go to the host instead of a whole layout); without them it renders as before.

- 810b9e0: Two writers changing one record no longer silently overwrite each other. Core adds `saveIfCurrent` in `@agent-native/core/save-conflict/server`, which writes only when the record still has the revision the caller read and otherwise throws a typed `save_conflict` carrying the current value, and `saveWithMerge` in `@agent-native/core/save-conflict`, which merges and saves again before asking anyone. Toolkit adds `useSaveConflictPrompt` in `@agent-native/toolkit/app/save-conflict`, the one prompt for when both writers changed the same field. Forms, Clips and Mail use them first.

### Patch Changes

- aa0b323: Keep the caret on a block dragged downward with the drag handle, instead of the block after it.
- Release all public npm packages with a patch version bump.
- 7abe86d: New-workspace-app instructions now tell the agent to keep `configureClientRouterBasename()` in `app/entry.client.tsx`, matching the shipped templates.
- Updated dependencies
  - @agent-native/agentkit@0.224.0

## 0.223.1

### Patch Changes

- 0d88792: Restore the feedback form on negative chat ratings.
- 10735e3: Point to the Connect AI card when clicking anywhere in its chat field.
- 70c5c8f: Keep the Connect AI setup card inside narrow chat panels and phone screens: its buttons wrap onto a second line instead of overflowing, a connect error wraps under the buttons instead of pushing Custom keys out of the card, and a long "Connected to" workspace name truncates. The Waiting, Cancel, and Custom keys buttons now share one size while a Builder.io connection is in progress. `BuilderConnectPopover` accepts `cancelSize` so the Cancel button can match its trigger.
- Release all public npm packages with a patch version bump.
- 110efd1: Add Content creator, Student and Educator to the onboarding role question.
- Updated dependencies
  - @agent-native/agentkit@0.223.1

## 0.223.0

### Minor Changes

- 033d9ad: One way to show a comment, in every app:
  - New `CommentBody` from `@agent-native/toolkit/app/review` draws a comment's Markdown: paragraphs, bold, italic, strikethrough, code, links, lists, quotes, code blocks and mention chips, with headings as bold lines. Raw HTML shows as written, so a note like `use <Button> here` keeps its tag; HTML comments stay hidden. Mentions come from a `mentions` list (`@label`, whole words only, or pinned with `at`) or from `@[Name](mailto:…)` text. A label two listed people share stays text, rather than name one of them for both. `renderMention` draws a mention an app's own way; returning nothing keeps the kit's chip. `compact` flattens it to one run of text for previews, with links shown as text and chips in the line's size and color, so they read on a dark card. Past 20,000 characters, or from a paragraph nested or tangled far past what people write (brackets, quotes or list markers more than 16 deep, more than 1,000 emphasis markers in one paragraph, or brackets the parser would spend long looking back for), the rest shows as plain text, so one comment can't stall the page. Code in a fence doesn't count, and rather than split a code block at 20,000 characters, the plain text starts before it. If drawing a comment fails, it shows as written instead of breaking the list it sits in.
  - `ReviewCommentItem` uses it, so review comments keep their lists, quotes and code blocks, and mentions show as chips.
  - New `commentPlainText()` and `commentExcerpt()` from `@agent-native/core/review/plain-text` turn a comment into plain text for emails and webhooks. They read the comment with the same Markdown parser as the renderer, so the text matches what the comment shows. The kit's reply and mention emails quote comments with them, so they no longer show Markdown markers or `@[Name](mailto:…)`. `COMMENT_MARKDOWN_LIMIT` and `splitCommentAtMarkdownLimit()` from the same module give the cut both use.
  - `InlineMarkdown` shows a protected span's own text inside inline code and code blocks, instead of its placeholder link. A new `showRawHtml` option shows raw HTML as text rather than skip it, with its HTML comments cut out.
  - Toolkit now requires Core 0.223.0 or newer, because `CommentBody` uses Core's comment plain text.

- 7138000: One send key in every comment box: Enter sends, Shift+Enter starts a new line, and Cmd/Ctrl+Enter sends too. Nothing sends while an input method is composing, so Enter can confirm a Japanese, Chinese or Korean word.
  - New `isCommentSendKey()` and `isComposingKey()` from `@agent-native/toolkit/app/review` check a keydown against that rule.
  - `ReviewCommentComposer` now sends on Enter by default. Pass `submitOnEnter={false}` to keep Enter for new lines; Cmd/Ctrl+Enter then still sends, where before it did nothing.

- f527363: The share popover is one panel: an invite field for people, groups and org agents, one "People with access" list, general access ("Only people invited", "Anyone at <org>", "Anyone with the link"), and a footer with Copy link and a Send to menu. Roles read "Can view", "Can comment", "Can edit" and "Can manage access", and Remove access moved into each row's role menu.

  Org service principals can now be shared with like people: `list-resource-shares` returns `agents` for owners and admins in the resource's org, marks agent rows with `agent: true`, and resolves people's profile names into `displayName` and `ownerDisplayName`. Resources locked to their org accept live agents of that org, and agents are never emailed.

  Breaking for `ShareButton`: `agentTabContent`, `peopleTabLabel`, `agentsTabLabel` and the `secondaryShareUrl*` props are removed. Pass a `sendTo` prop (`openInAgent`, `items`, `copyAgentPrompt`, `openMcpSettings`) instead. `shareUrlPlacement` and `shareUrlDescription` no longer affect rendering.

  `writeClipboardText` keeps its fallback copy inside the open dialog or menu, so copying from a popover no longer closes it when the async clipboard is unavailable.

  `registerShareableResource` accepts `agentRead: { actions, idParam? }` naming the MCP tool that reads one resource. `list-resource-shares` returns it, and the share panel then offers Open in Claude, Open in Claude Code, Open in Codex and Copy agent prompt with a prompt that sends the agent to the app's MCP server. Analytics, Assets, Brain, Design, Forms, Plan, Slides and Slides 2 declare it.

### Patch Changes

- 3a2fa31: Accept explicit undefined for optional composer seed values without changing runtime behavior.
- 92d54bb: Scrub inputs show and commit at most two decimals when a field sets no `precision`, so float noise from the browser no longer reaches the field. `VisualColorPicker` takes `textColor` to draw its swatch as a bold "A" over a bar in the picked color, and its menu caret is a Tabler chevron.
- 23cf2ea: Build each app faster. The resource icon picker's Tabler chunks now carry icon data instead of importing every icon component, so an app's client build handles about 3,200 modules instead of 9,200, and the picker's icon chunks are about 20% smaller. Core's stub and shim Vite plugins declare hook filters, so the bundler no longer calls into them for every import. Icons render exactly as before.
- 92d54bb: `FontSizeField` from the design tweaks entry is a compact font size combobox: type a size and press Enter, pick one from a caller-provided type scale (with optional named sizes listed first), or step through the scale with the arrow keys. An optional `scrubIcon` adds a drag handle that previews and commits like the inspector's scrub fields, and `allowRelativeExpressions` reports a typed `Mixed+2` on a mixed selection as `meta.relativeExpression`.
- 92d54bb: `@agent-native/core/server` reads Google's public font catalog with `readGoogleFontCatalog`, listing every family with the weights and italics it ships, most popular first. The toolkit font picker searches that whole library, previews each family in its own face, and loads any catalog family on the canvas through `ensureGoogleFontStylesheets`.
- Release all public npm packages with a patch version bump.
- 8cdee8a: In Safari, the More actions toggle on an agent reply closes on a second click, and Copy request ID copies again.
- 3a2fa31: Allow applications to select the initial resource icon tab, observe temporary upload previews and add upload controls.
- 3a2fa31: Show result-scoped semantic model attribution after built-in charts when valid metadata is provided.
- 2428fde: `ReviewAuthorAvatar` is now the one avatar for a person on every review surface, and the `@` picker's `ReviewMentionAvatar` uses it too. It shows their photo when they have one and otherwise their initials ("EA") on a color that stays the same for that person, from the `--review-avatar-1` to `--review-avatar-6` tokens when an app defines them and a dark gray when it does not. It gains a 16px size (one letter) and a `decorative` prop, an agent shows its brand mark, and `reviewInitials` is exported. Initials now skip words that have no letter in them.
- 2428fde: Review comments can carry their own menu: the new `ReviewCommentMenu` (Edit, Delete) goes in `ReviewCommentItem`'s new `menu` slot, which replaces the reply clock time (a comment now shows only its age). The card's resolve, close and More actions buttons show tooltips, `ReviewThreadMenu` drops its "Reply in thread" item, and `ReviewCommentComposer` reports the text after an `@` through `onMentionQueryChange` (and again with an empty query when it unmounts) so a host can search its people list server-side. While the host's `mentionOptionsLoading` is true and nothing in the list matches yet, the picker stays hidden instead of saying no one was found, and when `mentionOptionsFailed` is true it says the people could not be loaded (`mentionFailedLabel`) instead.
- eacd478: Reply emails from the Comments & Review Kit now reach everyone in the thread on busy resources. The kit used to look for a thread's people among the resource's first 200 comments, so on a design or page with more comments than that, people in newer threads got no email; it now looks them up by thread with `listReviewThreadParticipantEmails`. Deleting a review comment now clears its text, mentions, anchor (which can quote the text it points at), image attachments and any resolution note, as apps that remove the row do, and so does deleting a thread for each reply it takes along. The comment box's mention parser reads the characters beside each `@` without copying the line, so loading a long line with many `@` signs into the box takes linear time.
- 95841d4: Show a back arrow beside "Back to <app>" in Settings instead of an empty gap.
- 92d54bb: `ShareButton` takes an `anchor` element for `hideTrigger`, so a share popover opened from a menu can sit beside the item it shares instead of the window corner. `normalizeCanvasHotkeyKey` from the canvas interactions entry reads a shortcut's letter from its physical key, so Option chords on macOS still match.
- 3a2fa31: Add reusable chart schemas and optional UI controls while preserving current framework defaults.
- 3a2fa31: Tighten shared audit and SQL boundary types, preserve scoped connection updates, and localize sign-out cleanup errors.
- 3a2fa31: Allow application-selected empty-state suggestion sizing and explicit optional-value clearing for sharing and charts.
- d795784: A sheet opened from inside a dialog now opens above it instead of behind it, and a popover inside a dialog or sheet scrolls with the mouse wheel instead of only by dragging its scrollbar.
- 4699487: Opening a menu or popover no longer restyles the whole page in Safari. A message-queue rule in the AgentKit styles used `:first-of-type`, which made WebKit recompute every element's style whenever an overlay inserted its focus guards at the top of `<body>`.
- Updated dependencies
  - @agent-native/agentkit@0.223.0

## 0.222.2

### Patch Changes

- Release all public npm packages with a patch version bump.
- 39cb8ce: `RequireSession` and `AppProviders` take a `signedOutHref` callback, so an app can send a signed-out visitor to a public view of the current URL instead of sign-in.
- Updated dependencies
  - @agent-native/agentkit@0.222.2

## 0.222.1

### Patch Changes

- 86af196: Add `registerBuilderBranchProject`, a host hook that names the Builder project a code-change handoff targets, read through the new `resolveBuilderHandoffProjectId`. Realtime channels and Builder status keep the deployment's project. The Send to Builder card now sends the browser tab id so a host can find the open view. Design registers the hook under Builder identity so the Builder agent works on the project of the open design.
- c96a41d: Render the first-paint prompt composer only on the client to prevent production /home server-rendering errors.
- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.222.1

## 0.222.0

### Minor Changes

- 7e08199: Let review comments mention AI agents alongside people:
  - New export `ReviewMentionOption` from `@agent-native/toolkit/app/review`: a `ReviewMention` with an optional `description`. `ReviewCommentComposer`'s `mentionOptions` now accepts it. Plain `ReviewMention` lists still work.
  - The `@` picker lists agents under an "Agents" heading after the people. Arrow keys and Enter move across people and agents in one list. The heading is set with the new optional `agentsLabel` prop on `ReviewCommentComposer` and `ReviewMentionPicker`.
  - The picker's second line shows `description` when a row has no `email`, and the filter matches `description` as well as the name and email.
  - Agent names containing `gpt` (for example `GPT-5.4`) get the Codex mark.

- 8adaead: Add shared first-paint home suggestions and first-design next steps.

### Patch Changes

- ede5c57: Render quotes, code blocks, numbered list starts and headings (as bold lines) in `InlineMarkdown` block surfaces, without blank lines between list items.
- c038e00: Apps can now show content the agent is still writing. `@agent-native/core/client/generation-stream` follows a tool call's arguments while they stream (`useStreamingToolInput`, or `useStreamingToolInputs` for every call one response writes), parses incomplete JSON and HTML, and patches the preview in place. New elements are drafted the way a designer blocks out a layout: each nesting level's frames trace in, then the content fades in beneath them. The AgentKit chat now forwards streamed tool input to the page instead of dropping it. `@agent-native/toolkit/app/generation` adds `GeneratingFrame`, `GeneratingLabel`, and `StreamingHtmlFrame`, which hold the final size, outline the work in the selection color with a wash over the label, and show a failed call as failed rather than finished.
- 51e8de9: `getAgentChatSubmitTarget(submitMessageId)` returns where a submission was routed: its chat tab and, when the routing chat knows it, its conversation thread. `reportAgentChatSubmitTarget` takes that thread as an option, and the multi-tab chat passes it. Code that mounts after the one-time target event can still find the route. Slides uses it to keep tracking a new deck's generation when the editor route loads after Home sends the prompt.
- Release all public npm packages with a patch version bump.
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
- 0bf6393: In a docked chat, the Connect AI card attaches to the composer again instead of sitting above an empty suggestion row.
- a54e178: Require Core 0.222.0 or newer because Toolkit's generation components depend on the Core generation-stream client added in 0.222.0.
- Updated dependencies
- Updated dependencies [f8c2ba6]
  - @agent-native/agentkit@0.222.0

## 0.221.0

### Minor Changes

- cc341a4: Add per-app theme family opt-in, URL pinning, and a Builder-only Appearance switch.
- ee67a21: Keep a newer saved body's changes to a page's last block when an open editor merges it, instead of setting them aside because of the editor's own trailing empty line. Base-aware merges now report how many runs of the server's changed top-level blocks they set aside, through a new required `setAside` field on `planDocReconcile`'s `noop` and `applied` results and a new `onBaseAwareMerge` callback on `useCollabReconcile`. Code that builds those results itself, such as a test double, needs to add `setAside`.
- 7199312: Make MCP Apps cards in Claude, ChatGPT and other chat apps a per-person lab, "App cards in chat apps", that anyone can turn on in Settings → Labs. Every app that mounts an MCP server lists it, off by default. Breaking: the `AGENT_NATIVE_MCP_APPS_INLINE` and `AGENT_NATIVE_MCP_APPS_INLINE_ALLOW_EMAILS` environment variables are removed and no longer turn cards on; the server logs one warning if either is still set. People who relied on them turn the lab on and reconnect the app in their chat app. The ChatGPT app-directory catalog and first-party callers still get cards without the lab.
- 12a91c6: Show MCP approval reviews inside the app, in its own theme and components. When a signed-in reader opens a review link, an app that opts in now sends them to its home page, with the grant id in the URL fragment (`#mcpApproval=<id>`). The fragment survives the redirects that apps' home routes often make. `AppProviders` then shows the review in place of the app: who the call reaches, every argument, times in the reader's time zone, the client that asked and when it was connected, and a warning when the identical call already ran. It leads with who asks and for what ("Claude Code wants to create event"), and after a decision it keeps one line naming the request. Email addresses wrap only after their "@", never inside a name. Approve and Deny go through the same framework route and token as before, and a decision whose answer is lost is checked against the grant's state before the review says it wasn't saved. At a pending or approved review's deadline, the review asks the server for its state, timing the deadline on the server's clock, so a device clock that runs fast or slow doesn't end the review early or leave it showing "approved" late. The review is shown only in a top-level window, never under `sessionBypass`, on a public page or in another app's document. It sits outside the phone hand-off and first-run onboarding. Sign-in still happens at the link itself, so the link works after sign-in. An app whose shell renders `AppProviders` opts in with `createAgentChatPlugin({ mcp: { appApprovalPage: true } })`, or `appApprovalPage: true` on `mountMCP`; every bundled template and Dispatch do. Without it, a review link keeps the framework's plain page, which works in any app. In an app whose custom authentication has no `getBrowserSession` hook, the review says the app can't confirm the reader's sign-in instead of asking them to sign in, and the route's `401` carries `reason: "sign-in-unavailable"` to tell the two apart. The review's JSON now includes `locale` and `servedAt`, and `@agent-native/core/client/mcp-approval` exports the browser helpers that read and decide a review. On every approval surface (this page, the plain page and the in-client form), a field the summary already shows is left out of the field list but kept in the details: the call's one recipient argument when it holds only addresses (a call that names people under several, such as `to` and `bcc`, keeps each, so the reader sees who is copied how), and a time zone that a time in the summary already shows. A value the schema lists as a choice, including a boolean, reads in words (its `oneOf` or `anyOf` title, or else the enum value split into words, so `externalOnly` reads "External only", while a value that isn't an identifier, such as `America/New_York`, stays as written), and a time zone field reads by name ("Pacific Time"). A time whose zone shares the reader's offset but is another zone, such as London and Lagos in October, also shows the call's own time, naming its zone in full ("United Kingdom Time"), since that zone's own row is left out. `mountMCP` refuses `appApprovalPage` with a route prefix other than `/_agent-native`, the only one the app's review reads.

### Patch Changes

- 94dab1c: Chat markdown spacing now uses fixed 4px-grid steps instead of font-relative values, so the gaps between paragraphs, headings, lists, tables, code blocks and quotes, and the padding in table cells and code blocks, land on whole pixels.
- 0ab7e59: Show what the agent is doing when you are not looking at its chat:
  - While a run is active in the tab, the page title starts with "Working ·" and the favicon gets a small dot. When a reply finishes while the tab is hidden, the title starts with "Reply ready ·" until you come back. The app's own title and favicon are restored exactly when the run ends.
  - A chat whose reply finished while you were viewing something else shows an unread dot in the chat history list and rail until you open it. Unread chats are kept per user in `application_state` (`chat-unread`), so the dot follows you across tabs, reloads and devices.

- f717042: Add a Select button to the agent composer. Apps register on-screen objects with `useAgentSelectable` or `useAgentSelectableSource` from `@agent-native/toolkit/app/agent-select`; in Select mode the user clicks objects to add or remove them as context chips, and Esc exits. Picked objects are listed in a `Selected objects` context block as the agent's target set and mirrored to the tab-scoped `agent-selection` application state key.
- 0ab7e59: Make the docked agent panel work at narrow widths:
  - Below 384px of panel width the chat tabs become one switcher: the current chat's title opens a menu with New chat and every open chat, with a check on the current one and a close button per row. From 384px up, tabs keep a 112px minimum and a 200px maximum, scroll with faded edges, and show an "N more" menu when some are out of view.
  - The panel's minimum width is now 320px (`AGENT_SIDEBAR_MIN_WIDTH`), held by the panel itself so a host layout yields space instead of squeezing it. Dragging the resize handle below it holds the panel at 320px.
  - The model chip keeps its natural width in narrow composers and shrinks only when the toolbar runs out of room, so short names such as "Haiku 5.5 Medium" no longer truncate at 320 to 383px; the effort stays visible when a long name truncates.
  - Home and End on the resize handle jump to the narrowest (320px) and widest panel.
  - `AgentToggleButton` starts from the panel's current state, so a panel opened from a link no longer leaves the header toggle showing as closed. Core exports `getAgentSidebarState()` for controls that mount after the panel announced its state.

- 9a61c1d: AgentKit chat spacing now sits on a 4px grid. Gaps between markdown blocks, table cell padding, card and approval padding, list and toolbar gaps, chip heights and composer control padding move from in-between values such as 2, 6, 10 and 14px to the nearest step.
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

- 0ab7e59: - The composer has two sizes. On an empty chat, or inside an element marked `data-agentkit-composer-size="large"`, it uses 16px text, a two-line text area, a 16px inset and 28px corners. Docked in a thread or a side panel it keeps 14px text and now has 24px corners, concentric with the Send button. Controls keep their sizes in both.
  - A `layoutVariant="hero"` composer reads the same sizes: large while it is the only thing on an empty chat or inside a large-size element, docked once the thread starts. Hero hosts such as Ask and chat pages no longer pair 28px corners with docked 14px text. The legacy hero tokens apply only outside both.
  - The side panel composer uses the composer radius (24px docked) instead of a fixed 14px.
  - `AppShellSkeleton` gains an `assistant-new` layout that centers the heading and a large composer, for routes that open on an empty chat.
  - The new-chat placeholder reads "Ask anything" instead of repeating the "How can I help?" heading.
- 99c97eb: Name each message action (copy, edit, feedback, retry, fork, copy request ID, more, and branch arrows) in a tooltip on hover and keyboard focus.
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

- 0ab7e59: Smoother streaming replies in AgentKit chat:
  - The word reveal follows the measured arrival rate and keeps a steady lag behind the received text, so a server poll's burst spreads over the next few hundred milliseconds instead of landing at once and then stalling. Rate changes ease, no frame reveals more than three words, and the drain after the run ends finishes in well under a second for typical replies. `STREAMING_REVEAL_TARGET_LAG_MS` and `STREAMING_REVEAL_MAX_UNITS_PER_FRAME` replace `streamingRevealSpeed`.
  - While pinned to the bottom, the transcript glides to the new bottom as lines wrap instead of jumping a line at a time. Scrolling up still un-pins at once, jump to latest still works, and opening a thread lands at the bottom instantly. Reduced motion scrolls without the glide.
  - With reduced motion, replies still reveal at the same steady pace, without the word fade, so a network chunk no longer lands a dozen words at once and the pinned transcript moves a line at a time.
  - Table headers and rows stream in cell by cell with the same word fade as prose instead of appearing whole (a header no longer waits for its delimiter row), and table columns slide to their new widths.
  - An unclosed bold, italic, strikethrough or inline code run streams in already formatted instead of waiting for its closing delimiter and landing all at once.
  - Highlighted code blocks show new lines as they stream, unstyled until the next highlight lands, instead of waiting for it.

- 9c559ff: AgentKit chat text now sits on a 20px line, so paragraphs, list items, headings and user bubbles have whole-pixel heights on the 4px grid. Inline code no longer adds a pixel to the line it sits on.
- 9fd95b5: A user message's copy and edit icons now sit 8px below its bubble instead of 4px, giving them the same room as the icons under an agent reply. The space from that row to the next turn is unchanged.
- 2938b17: An older user message's action buttons stay visible while the pointer moves from the bubble down to them.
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

- 180ecbe: With no AI connected, the prompt is closed to typing and the Connect AI card shows as soon as the model list loads, instead of after the readiness check. A click on the closed prompt points at the card.

  The starter home loading skeleton drops its lead and hint lines to match the simpler Chat home.

  The Connect AI card no longer shows a red "Connection status is unavailable" line when the Builder.io status read fails; connect errors still show under the button, and Settings keeps the status message with its Retry.

- 0ab7e59: `AppShellSkeleton` gains a `home` layout: a centered hero (mark, title, lead, large composer, hint) over a two-column resource footer, with no header row. The Chat template's Get started page loads behind it instead of the chat skeleton.
- 723fac2: Keep text and the caret in place when collaborative undo or redo crosses a block type change. Yjs merges the text it restores when a block's type change is undone, so a later undo of typing in that block deleted the rest of the block too; each undo now removes only what it inserted, including when it passes over an edit to a block a collaborator has since removed. The caret stays in its block instead of jumping to another heading, goes back to where it was when an undo replaces its block, and keeps its offsets, or a selected range, when a redo does, even when another plugin answers the undo or redo. A collaborator's edit right after an undo no longer moves the caret. What plugins add in answer to a change from Yjs, such as the empty paragraph after a page's last heading, no longer becomes an undoable edit, so the undo stack is empty when a page opens and redo survives undoing past it. Working out where each restored copy ends reads only the history entry being undone or redone, so an undo no longer slows as the history grows.
- 0ab7e59: Reorder queued messages and tidy the composer:
  - Queued messages can be reordered: drag a row by its handle, press ArrowUp or ArrowDown on the handle (or Alt+ArrowUp/ArrowDown anywhere in the row), or pick Move up or Move down from the row menu. The move is announced, persisted through the new `reorderQueuedMessages` transport operation (`PUT /threads/:id/queue`, the `reorder` queue mutation in Agent-Native), and rolled back with a notice if the server refuses it. A reorder that names a different message set than the queue holds fails with `queue_order_stale` instead of reordering blind.
  - The queue drawer keeps rows a fixed 32px with 14px/20px text, reserves its action columns so hovering and a second queued message never reflow a row, fades rows in instead of sliding them, and takes its corner radius from the composer so drawer and row corners are concentric.
  - The composer placeholder reads "Reply…" once a thread has messages (`placeholder`, `replyPlaceholder` and `conversationStarted` props).
  - ArrowUp in an empty composer edits the last sent message when the host passes `onRecallLastMessage`.
  - Suggestion chips read as active controls with a hairline border and a hover fill, and the suggestion row grows to fit its caption on an opaque backing, so transcript text never shows through it.
  - Reasoning renders as markdown.
  - Attachment remove buttons have a 24px hit target.
  - An empty slash menu says "No commands", or "No matches" for a query.

- c2a6e7e: `PromptComposer` and `TiptapComposer` take `voiceChatEnabled`. Set it to `false` and an empty draft keeps Send as the primary button instead of switching to voice chat, while the dictation mic stays.
- 656b02e: Chat no longer offers to connect an integration just because a prompt mentions it or links to it. Pasting a prompt with a `builder.io` link showed a "Builder.io Publish" connect card, and naming HubSpot or Slack in a prompt did the same. The composer no longer suggests connections while you type. A connect card now appears only on the newest reply, once it finishes, and only when that reply or the message you sent asks for the connection by name ("Connect Notion", "please reconnect Linear", "Slack isn't connected"). It never appears next to the agent's own connection request for the same provider. `McpConnectionSuggestionProps.requestedByUser` is removed.
- 1cd201c: Move the custom API key option to a secondary link in the shared first-run credits v2 flow and register its flag across Design, Slides, and Clips.
- c2a6e7e: Docked chats show their starter suggestions on one line directly above the composer, and the follow-up row is tall enough for its caption and chips.
- bdfea6d: Let an app open its own block menu from the drag handle with the new `openMenu` option, and keep the handle on screen beside blocks at the page's edge. An open block menu now stays on its block when blocks around it are added, removed or duplicated. In a collaborative editor it closes once anything but the menu changes that block (an app's menu applies its own edits with the request's `dispatch`); without collaboration it follows the block through each edit and lets go of it the same way. Either way it does nothing once the block is deleted, instead of acting on the block that took its place. An open menu closes when the page scrolls, but no longer when something beside the page does, such as a sidebar keeping its current row in view.
- 4173583: `Mod-d` duplicates a block the drag handle selected and selects the copy, and a click on the page outside the editor lets go of a selected block, which otherwise kept its outline after the editor lost focus. Clicks on buttons, menus, dialogs and toolbars keep the selection, since they may act on it.

  `duplicateBlockTransaction` and `deleteBlockTransaction` build the edits the drag handle's Duplicate and Delete dispatch, so a block menu can ask the page's transaction filters about those exact edits before offering them.

  An app menu opened from the drag handle now stays open on a touch screen while the keyboard opens for a field in it, such as a search box; the keyboard resizes and scrolls the page, which used to close the menu. A pan on the page still closes it.

  A click on the drag handle leaves its block selected while the menu is open. Ending the click used to rewrite the block's class attribute even though only a drag changes it, and ProseMirror read that back as a text selection, so the block lost its outline as the menu opened.

- 4173583: A dropdown submenu with no room beside its menu on either side, as on a phone, now slides back over the menu instead of running off the screen.
- 369ceab: Take in an outside paragraph inserted right next to a block someone is editing. The merge used to count it as overlapping the edit and drop it.
- d569c61: `EmbeddedExtension` takes an optional `onHeightChange` callback that receives each content height the extension's iframe reports.
- e086032: Choosing "Open AI key settings" in first-run onboarding now opens the settings page in standalone apps instead of starting the questionnaire again at step 1. The startup gate's context is shared even when the dev server loads its module twice, and every onboarding hook hears when first run is completed.
- ef8111a: Make the ownership filter trigger a lighter ghost button with a filter icon, matching the "Browse all" button that shares its slot.
- 0ab7e59: Long conversations stay responsive:
  - The WebMCP polyfill's declarative-form scan, which walked every element on the page after each DOM change, now runs at most every 500 ms in idle time. Typing, scrolling and streaming no longer slow down as a transcript grows. Declarative form tools still register.
  - Each streamed delta re-renders only the message it changed. Message rows read narrow slices of the thread through the new `useAgentThreadSelector` hook, and every subscriber of a controller is notified in one task per change instead of one task per subscriber.
  - A long thread opens on its newest 20 rows and mounts older rows in idle chunks without moving the view. Collapsed work steps in a long thread mount in idle time, or as soon as they are opened. Every row is mounted within a few idle periods, so find-in-page reaches the whole history shortly after opening.
  - Finished replies use `content-visibility: auto`, so the browser skips styling, layout and paint for replies that are off screen.

- Release all public npm packages with a patch version bump.
- 8254996: Let people approve an MCP call to a `needsApproval` action in the app when their MCP client can't show an approval prompt, or declines or cancels it. The call returns a normal tool result with a link to a review page. The page reads only the browser's sign-in cookie, requires the same user, organization and app, and shows the stored arguments in the reader's time zone. Approve and Deny are same-origin POSTs with a per-user token. When a decision's response is lost, the page asks for the grant's state before saying the decision wasn't saved. After an approval, the identical call runs once within ten minutes, in the app that asked. A grant's stored arguments are cleared once it is used, denied or expired, by the recurring sweep or, on a long-lived server, its own timer. Stored call arguments (the audit log, approvals, A2A activity) now also redact a credential inside ordinary text, including complete authorization values and quoted credential values with spaces or escaped quotes. A word alone on its line after `Authorization:`, such as `Bearer` or `"Api-Key"`, also redacts the next line when that line reads as its credential (one token, quoted or not, or `name=value` parameters); a line of prose or one that opens another field (`Body: …`) stays readable. The page shows every recipient and argument whole, counting each address in a recipient string that lists several (`ana@example.com, Bo <bo@example.com>`), and says when the server had to cut the stored arguments. The in-client form prompt uses the same summary, says how many recipients and fields it leaves out, and links the page when it shows less. Links use the route the MCP server is mounted under, where the auth guard lets the page through, and use only configured origins for absolute public links. Configured app, trusted and gateway origins take precedence over platform URLs; without a configured origin the link is relative and explains, in the owner’s language, how to resolve it against the connected MCP server’s origin and configure `APP_URL`. Platform-only deployments prefer the main `URL`, using `DEPLOY_URL` only when it is missing. Loopback inbound origins are used only without a public origin. Signed continuations cover both the review window and the subsequent use window, while stored grants enforce expiry and one-use consumption. A new `zonelessTimes: "calendar"` action option says that a date-time with no offset or zone is read in the calendar's own time zone. A time its zone skips, such as 2:30 AM on a spring-forward day, is shown as written instead of as another hour. The audit log records page approvals as `mcp-review`. `registerAuthPublicPaths` accepts a `:name` segment for one path segment, with a `:name(uuidv4)` constraint for lowercase UUID v4 grant IDs. Review routes register their canonical framework path with that constraint. Object values in approval summaries retain their full stored fields. An app with a custom `AuthOptions.getSession` signs readers in on the review page only through the new cookie-only `AuthOptions.getBrowserSession` hook; without it the page says the app can't confirm the reader's sign-in, and its data and decisions return `401` naming the missing hook.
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

- f20824d: Improve recovery from unreadable credentials in model provider, Channels, and file storage settings.
- ef46f92: Let a page hand a voice chat off to a chat thread:
  - `useRealtimeVoiceMode().start({ threadId })` binds the session's transcripts to that thread instead of the thread on screen when the session starts.
  - `AgentKitComposer`, `PromptComposer`, and `TiptapComposer` accept `onVoiceChatStart`, which replaces the default start when the empty Send slot starts voice chat.

- b14bed7: Realtime voice acts on requests instead of declining them and says what it is doing. The spoken GPT-Live model now gets its own instructions to delegate every lookup, web search, navigation, or change to the tool model, to name each action before it runs, and to mention a slow step instead of going quiet; the tool model keeps the app context. `web-search` and `web-request` load with each session. Voice now gets the same per-request actions as text chat, including the tools of MCP servers the user connected, which `tool-search` can find and voice can run. An action that needs approval now asks in the voice controls: Approve runs that exact call and tells the assistant the result, Deny tells it the call did not run, and an "always allow" set in chat applies in voice too. Apps can set `realtimeVoice` on `createAgentChatPlugin` to add voice guidance, preload their main edit tools (kept through tool discoveries), and choose a default intelligence that applies until the user picks one. On GPT-Live, Balanced now raises the tool model to medium reasoning and Deep to high. Each voice turn reports a `realtime_voice_turn` event with speech-to-first-audio time, tool call counts, and whether the user spoke again within 10 seconds of an edit, with no transcript text. While voice works, its status names the step it is running, such as "Patch deck", or says it is thinking between steps, and the chat's work row shows that live step as it does for a text run. Voice tool calls now show in the chat as one work item per request, like a text chat run's, and stay after a reload: AgentKit's new `appendLocalEvents` folds a local run's events into a thread without starting a server run. On GPT-Live a request is one delegation, and its work ends when the delegated model answers without calling a tool. GPT-Live transcripts are grouped into turns by the OpenAI SDK's Live transcript grouper (toolkit now depends on `openai`), so a reply spoken with short pauses is one message and a new message starts after two seconds of silence or a change of speaker.
- f83c054: A registry block copied out of the editor can keep its source. `createRegistryBlockNode` writes the block's MDX source to `data-block-source` in its HTML, and the new `readPastedSource` option reads a pasted block back from it: return the block as the app parsed it, or null to drop a source that isn't exactly the declared block. With the option set, a pasted block with no `data-block-source` is dropped too, since it would save as nothing. Without the option a pasted block keeps no source, as before.

  Pasted HTML is now read only through the block's `data-*` attributes. A malformed block type drops the block, a malformed id is replaced with a fresh one, and HTML attributes named after the node's own attributes, such as `blockid` or `__raw`, no longer override them.

- 0ab7e59: Send now adds a queued message to the running turn instead of stopping it:
  - The run reads the message at its next tool boundary. It goes into the next model request as user text after the tool results it waited for, and the transcript shows it between the reply before it and the reply after it. The run emits a new `user_message` event, the reply is split there on both the server fold and the live stream, and saved threads without the event render as before.
  - Delivery happens exactly once. The queue mutation `steer` flags the message and moves it to the head of the inbox. The run then takes it off the queue and marks its inbox receipt submitted to that run in one transaction, so the inbox never also starts it as a new turn.
  - Cmd+Enter (Ctrl+Enter elsewhere) and Cmd-click on Send during a run do the same: the draft is queued and sent into the running turn. `SendMessageInput.deliverInActiveRun` carries that intent, and the queued payload no longer asks the server to stop the run.
  - A message that misses the run's last tool boundary goes first as the next turn. The queue row shows "Sending…" while it waits and "Sends after this reply" once the reply is past its last step.
  - Stop and send, a new item in the row menu, stops the current response at a safe boundary and then sends the message. For a message the server inbox owns, the inbox starts it, and the client waits up to 15 seconds for its receipt. If the run refuses to stop, or the receipt is still waiting at the deadline, the message stays queued to send after the reply.
  - Queue errors (`queue_item_busy`, `queue_item_blocked`, `queue_order_stale`, `run_slot_busy`) show localized copy instead of inbox text and message ids. The typed codes stay on the error for logic and logs.
  - New protocol fields: `SteerQueuedMessageInput.deliverInActiveRun`, the `{ delivery }` steer result, and `AgentQueuedMessage.delivery`.
  - The work a run did before a delivered message shows as its own finished "Worked for" row above that message, and the reply after it counts only the work after it. A reply segment with nothing to show, such as one that only called tools, renders nothing of its own instead of an empty message with a toolbar. Saved threads keep the delivered message's place in the run's events, so a reload splits the work the same way. A run resumed after a crash replays each delivered message with its attachments, the same way it first read them.

- a9c0fa9: Let a share panel open the General access menu from elsewhere, such as an Embed tab that needs the resource public.
- eaa780a: Let viewers pin a shared chat just for themselves and hide it from their chat list, with Undo.
- d9cfcd4: Oversized PNG, JPEG, GIF, and WebP attachments are now downscaled on the server before they reach the model, so non-browser senders (MCP, Slack, A2A, API) get the image instead of a size note. Images past the browser's shrink limits (25 MB or 40 megapixels) are refused when attached, with the size or pixel reason, whether or not file storage is connected.
- 82efd47: Take a newer saved body into a shared live document once, however many editors have it open. Each open editor used to apply it to its own copy, and the merge kept every copy, so the text appeared twice.
- 0ab7e59: Stopping a run keeps what it wrote. The partial reply and any tool calls that finished before Stop are saved to the thread as the turn's stopped reply, so a reload shows the same text followed by "Stopped", the next turn's model sees it, and the thread gets its title. Before, Stop expired the run's execution lease and the run's own save was refused, so the thread lost the reply. If that save still fails, the run is left for the stale-run projection retry instead of being dropped.

  A stopped run's "Stopped" line stays under its reply, or under its prompt when it wrote nothing, after later turns finish. A reloaded thread links each saved reply to its run, and a run loaded without its events is placed by its end time, so the line no longer drops to the bottom of the transcript.

- 2e8f454: Compile with `noImplicitOverride` and `noFallthroughCasesInSwitch`, and, where the code already passes them, `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. Optional fields that legitimately hold `undefined` are now typed `T | undefined`. No runtime behavior changes.
- 90395b3: Show voice chat's composer button as a five-bar voice waveform instead of a sine wave.
- 7ee0542: AgentKit chat now shows "Worked for Ns" under every finished reply that took a second or more, including replies with no tools or reasoning. With no steps, the row opens to the run's details, such as cost and model, and stays plain text when there are none to show.
- Updated dependencies [0ab7e59]
- Updated dependencies [0ab7e59]
- Updated dependencies [798991f]
- Updated dependencies [0ab7e59]
- Updated dependencies
- Updated dependencies [b14bed7]
- Updated dependencies [0ab7e59]
- Updated dependencies [2e8f454]
  - @agent-native/agentkit@0.221.0

## 0.220.0

### Patch Changes

- ddd3bd1: An agent run ended by a SQL write now sends its one `agent_run_terminal` too: runs the server reaps (`reaped: true`), stopped runs (`status: "aborted"`), runs the reaper repairs from their event log, and runs that fail or are released before their worker starts. The event carries `turn_id` and the run's user, except an anonymous visitor's. An aborted run is reported by the SQL write that stopped it, so aborted events no longer carry `model`, `engine` or `attempt_count`. `run_started` also carries `turn_id`, and so do `$ai_trace` and `$ai_generation` for agent chat runs.

  The browser now sends `agent_turn_submitted` once per agent request it submits and the server accepts (not yet for a queued message the server's inbox drain admits), with the same `turn_id`, `initiator` (`user`, `app`, or `system`) and `surface`; continuations repeat the turn's `turn_id` as `system`. `agent_run_outcome` now carries `turn_id`, except for a replay whose turn the server did not name. See the tracking skill for the full contract.

- 4ea7d64: Resume the skill file review when a native file picker closes the composer menu.
- Release all public npm packages with a patch version bump.
- 0c211bc: Keep pending approvals visible in the chat sidebar while the agent waits for a decision.
- b73b8ef: Let `VisualScrubInput` show a different unit suffix than it parses (`displayUnit`), and accept `deg` and `°` interchangeably in degree fields.
- Updated dependencies
  - @agent-native/agentkit@0.220.0

## 0.219.0

### Minor Changes

- 838e1ae: App-registered commands can render an opt-in preview inside the selected row.
- 7b293b2: Expose the terminal status of action tool calls to custom chat renderers while keeping `isRunning` available.

### Patch Changes

- Release all public npm packages with a patch version bump.
- 86429da: Keep the agent chat send button and tabs visible in narrow panels: the composer's model picker truncates instead of pushing the toolbar past the panel edge, and chat tabs shrink before scrolling.
- Updated dependencies
  - @agent-native/agentkit@0.219.0

## 0.218.0

### Minor Changes

- fc038a0: Add opt-in transcript positioning and chart presentation controls to shared chat, including regular tool-call renderers.

### Patch Changes

- 84e4b2e: Add an ownership-aware chat history adapter that combines owned chats, shared chats, and eligible started drafts with independent sections, paging, and failure-safe optimistic mutations.
- Release all public npm packages with a patch version bump.
- 84e4b2e: Keep shared chat rows on one line with the owner's avatar, give every chat row a Copy link menu, and stop the share panel's people search from opening an empty "No people found" list.
- Updated dependencies
  - @agent-native/agentkit@0.218.0

## 0.217.0

### Minor Changes

- 6c3f3cb: Let each command menu add ordered app commands, nested pages, selected-row previews, filter launchers, no-match suggestions, and an embedded chat slot without replacing the shared menu. Apps can also choose a shared wide dialog, supply search and empty states, report when dynamic result components contain rows, control selection and result placement, and opt into custom footer content or portal containers.
- 4c43f86: Let each settings shell declare app-owned pages, ordered navigation sections, nested routes, custom controls, optional widget, chat, and toggle slots, and expose the shared theme-family setting to app-owned pages.
- 9e4119f: Expose the shared toast notification helper from the toolkit UI package.

### Patch Changes

- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.217.0

## 0.216.0

### Minor Changes

- 31a1f1e: Allow hosts to customize the shared AgentPanel page header share trigger content.

### Patch Changes

- Release all public npm packages with a patch version bump.
- Updated dependencies [b28df00]
- Updated dependencies [b28df00]
- Updated dependencies [b28df00]
- Updated dependencies
  - @agent-native/agentkit@0.216.0

## 0.215.0

### Minor Changes

- f8f4b9e: Expose optional transcript layout, post-widget text, and worked-summary controls for chat hosts.
- 0b58010: Allow hosts to provide an action icon for the shared context banner.
- 4fd6b35: Add chart tick intervals, horizontal-bar spacing controls, and direct icon actions.

### Patch Changes

- Release all public npm packages with a patch version bump.
- 11a11d9: Expose opt-in transcript positioning and typography controls on chat surfaces.
- aa79d54: Move the shared work-summary disclosure indicator to the leading edge and give the row a full-size click target.
- Updated dependencies
  - @agent-native/agentkit@0.215.0

## 0.214.0

### Minor Changes

- 05d1481: Add app-scoped theme family preferences and shared chat presentation controls.

### Patch Changes

- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.214.0

## 0.213.1

### Patch Changes

- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.213.1

## 0.213.0

### Minor Changes

- b58658d: Allow organization owners to opt in to current-member A2A delegation with capped member permissions and durable audit provenance. Improve app discovery and Dispatch routing for connected analytics and customer credit questions.

### Patch Changes

- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.213.0

## 0.212.1

### Patch Changes

- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.212.1

## 0.212.0

### Patch Changes

- 71749d3: Ask for confirmation before a resource becomes visible to the whole organization. `ShareButton` and `ShareDialog` now hold a private-to-Organization change until it is confirmed; Cancel leaves the saved access and cache untouched, and a failed save stays open to retry. Core adds `useShareVisibilityTransition` (request, confirm, cancel) and the toolkit adds `ShareVisibilityConfirmDialog` and `ShareGeneralAccessRow` for apps that compose their own sharing surface. `useShareButtonController.handleVisibilityChange` stays as a deprecated alias for `visibilityTransition.request`, so it also waits for confirmation; its promise resolves once the change is saved, rejects when a direct save fails, and for a held change stays pending through confirmation failures (retry is possible) until it saves or is cancelled or invalidated (`ShareVisibilityNotSavedError`). Visibility requests from a closed surface are ignored, and a pending visibility change never carries over to another resource. Saved share and visibility changes to chats also refresh the chat history lists.
- 9d61445: An agent's connection request card now stays in the chat. Saved chat history keeps `connection.requested` and `connection.updated`, so the card survives a thread reload or page refresh, and a chat that is waiting on an open connection request no longer shows the "server says this chat is no longer running" notice while the server's run has ended by design.
- 96e2cf6: Discover and rank authorized workspace apps across the organization directory, and add Lab-gated installs from reviewed, pinned community app templates.
- Release all public npm packages with a patch version bump.
- ae5a212: Keep the model picker's OpenAI sections distinct when Builder.io credits and an OpenAI key are both connected.
- 71749d3: Keep visibility controls busy and locked across sharing-surface remounts until physical saves settle. Load organization details only for confirmation, preserve search-specific empty states in sectioned chat history, and document malformed history-pagination requests returning HTTP 400.
- 71749d3: Add independent sections to `ChatHistoryRail` (per-section preview, Show all, paged load-more, loading skeleton, error and empty states), owner and access-basis row details, a per-row `hideActions` flag, and a pure `OwnershipFilter` with `filterByOwnership`. `VisibilityBadge` now takes translated `labels` instead of hardcoded English (omitted labels keep the legacy English text); use the localized `VisibilityBadge` and `OwnershipFilter` from `@agent-native/toolkit/app/sharing`.
- 9fcbe67: `TooltipTrigger` no longer opens its tooltip when a closing menu, popover or dialog returns focus to the trigger after a click. Keyboard focus still opens it.
- 66ae94a: Add `UnsupportedDeviceGate` and an `unsupportedDevice` option on `AppProviders`. On touch screens smaller than an iPad it replaces the signed-in app, before the sign-in screen, with a short notice that offers the OS share sheet and an "Email me the link" action, so someone who opens the app on a phone can continue on a larger device.
- Updated dependencies [d24c71c]
- Updated dependencies
  - @agent-native/agentkit@0.212.0

## 0.211.0

### Patch Changes

- 4fdf78c: Preserve file attachments when nested drop handlers stop event propagation.
- ab1a9e8: Keep the hosted harness picker exclusive to Agent-Native Desktop.
- 67514ae: Mark block menu actions and drag moves from the editor drag handle as user edits, so collaborative saves keep them.
- b451cb2: Improve Gong setup with a click-to-connect flow that appears only when workspace permissions allow it.
- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.211.0

## 0.210.2

### Patch Changes

- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.210.2

## 0.210.1

### Patch Changes

- de17c2f: Fix path-mounted Chat commands and embed telemetry, bound raw SQL operations and protect private chat transcripts, show long-running tools earlier, and compress workspace Vercel immutable asset header routes to one pattern per app.
- 3a73a99: Check managed HubSpot OAuth readiness before connecting and guide workspace owners through setup.
- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.210.1

## 0.210.0

### Patch Changes

- 6c7c90e: Enable Brain to query Gong with shared organization credentials, keep excluded connection requests settled, and add a bounded CRM-context account-call recipe.
- 7028ea5: A new chat no longer requests dev checkpoints before its first run has saved the thread, so local Code chats stop logging a 404 for every first message.
- 7ade653: Links in an extension that open a new tab (`target="_blank"`, Cmd/Ctrl/Shift-click, or middle-click) are now opened by the host page, http/https only and with noopener, instead of as popups of the sandboxed iframe, so pages like HubSpot records load instead of rendering blank. The extension iframe's sandbox and `window.open` are unchanged.
- 4c34d33: Keep share links placed at the bottom after the people and access sections when the share panel has People and Agents tabs.
- Release all public npm packages with a patch version bump.
- 108b9d9: Keep MCP audit rows and attribute them correctly. A NUL or other control character in an MCP client's self-reported name or version, or a NUL in any other audit value, is now stored as U+FFFD instead of failing the insert and losing the row, and a failed audit write is logged and reported through `captureError` while the audited action still completes. Writes made through `/_agent-native/actions/<action>` with a verified MCP OAuth or connect token now record as `mcp` by the agent, with the credential's OAuth client id, even when the request also sends the frontend header. An approved A2A tool call that runs after its pause now records the paused task's run, thread, turn and network ids. The audit-log event details show the self-reported client, the OAuth client and the approval, with `mcp-client-accepted` labeled as unverified.

  Breaking: the signatures of `recordActionAudit` and `recordOrgAdminAuditEvent` changed. Both now require an `attribution`, made only by `auditAttribution(ctx)` inside an action or `routeAuditAttribution(event)` in a Nitro route, and a call without one throws `AuditAttributionError` instead of losing its row. To migrate, move `caller`, `threadId`, `turnId` and `runId` out of `ctx` (which keeps only `actionName`, `userEmail` and `orgId`) and pass `attribution: auditAttribution(ctx)` with the action's run context, or `attribution: routeAuditAttribution(event)` from a route. Admin changes recorded by hand, such as Restrict personal API keys and the service provider choice, now keep the MCP client, OAuth client and approval instead of storing nulls.

  An A2A call approved on its review page now records `approval: "a2a-review"`, shown as "Approved on the agent action review page", instead of the agent-chat label. Its replay runs outside the paused task's journal again, so an earlier identical call in that task cannot stand in for it. A call's approval (agent chat, an accepted MCP elicitation or the A2A review) and the replay's task ids are held by that call's execution frame, not its run context, so they reach the approved action's own audit rows, including a row it records itself, and not another action it calls, a recursive call, or a later call with a kept context. Two limits remain: a raw (non-`defineAction`) entry called directly from an action's body shares that action's frame, and a wrapper around an entry's `run` must keep its `ACTION_EXECUTION_KEY` (spread the entry) for the action to keep its approval. Without async-local storage no approval is recorded. A service principal's refusal of another call, whether a child action or an agent run started inside an approved action, a dispatcher's approval pause of another call, and its refusal of a call with invalid arguments carry none of the enclosing action's approval; only an action's refusal of itself keeps it, along with that call's reported client, OAuth client, network ids and thread, turn and run ids. An action's approval ends when the promise its `run` returned settles, not when a stream or iterator it returned is consumed, so a timer, an unawaited write, or work done later while consuming that stream records none of it. The dev action bridge runs each call in its own frame, like the HTTP action route. The action entry exposes no frame-evidence helpers, and request input or `ActionRunContext` fields never become evidence. Trusted server dispatcher APIs (`executeAgentToolCall`, `runAgentLoop`) can still supply approval and attribution. The approval pause's denied row, and the agent loop's row for a call it refuses for invalid arguments, now carry the run id.

- ca67d21: Advertise MCP tool input schemas that pass the Anthropic, OpenAI and Gemini schema rules Core pins. A root `anyOf`, `oneOf` or `allOf` is flattened into one object, and the schema description lists the argument sets it combined. Hand-written JSON schemas get the same keyword stripping as Zod schemas. A typeless `const` or `enum` gets an explicit type taken from its values, so Codex no longer narrows `{ "const": 1 }` to a string. A string `const` is advertised as a one-value `enum`, which Gemini honors, and `maxItems` moves into the description, because Gemini refuses a forced call to a large bounded array. Gemini's `enum` holds strings only, so an `enum` that lists a number, boolean or `null` keeps its type and lists its values in the description instead; one value becomes a `const`. Over MCP every rewrite only widens what the schema accepts, boolean subschemas included. The in-app copy does too, except that it admits no array directly inside an array, because the in-app Gemini adapter drops `$ref`, so nothing there can recurse. Actions still validate calls against their own schema.

  A schema reference that does not resolve, including one that names an inherited property such as `#/$defs/__proto__`, now fails with a named error instead of disappearing when its branch is flattened. References spelled as encoded pointers or `$anchor` names are rewritten to plain pointers first, and one into a `oneOf` branch or a `not`, which stripping rewrites or removes, is moved into root `$defs` so it still resolves; an `$id` below the root, a non-local `$ref` and `$dynamicRef` are refused. A `const` that its own `enum` does not list, a `const` or `enum` with no value of the position's `type`, such as `{ "type": "string", "enum": [1, 2] }`, or an empty `enum`, `anyOf` or `oneOf`, is refused the same way, since that position accepts no value, and so is a root schema no object satisfies, such as an `allOf` with a string branch, which flattening used to advertise as an object schema. A root `$ref` whose target is an object schema counts as one. These checks read JSON Schema 2020-12, the dialect MCP assumes, so `defineAction` now asks schema libraries for 2020-12, which Zod emits with `$defs` and `prefixItems` tuples. A schema is checked when its `$schema` is absent or the official 2020-12 URI. One that names another dialect, such as draft-07, or an unknown URI, gets none of these checks beyond an object root. It is offered stripped and without `$schema`: the stripping still types a typeless `const` or `enum` and describes a non-string `enum` as above, but its root is not flattened, a string `const` stays a `const`, and `maxItems` stays. A property or definition named `__proto__` or `constructor` keeps its own entry through every rewrite. In the in-app agent and over MCP, an app action with such a schema is left out of the tool list and logged as an error, so the other tools keep working. So is an action whose input schema is not an object, which over MCP used to fail the whole tool list, including a `false` schema, which the in-app agent used to take as no schema. Each converter reads an input schema once, into a plain copy that it checks and converts, and never edits the schema or a schema library's output in place. A getter, a value JSON cannot hold such as `NaN` or a BigInt, a cycle, an object that is not plain, or one whose reads throw leaves the action out with the position and reason, instead of being checked as one value and advertised as another. Only an action whose schema library emits no JSON Schema is still offered as taking any object; when finding or running the library's emitter, a check or the conversion throws, `defineAction` keeps the reason with the tool it builds, and the action is left out, also when it is copied with that tool. Another action defined with the same schema is judged by its own tool. Other surfaces that describe actions, such as A2A agent cards, the action manifest and WebMCP, tool-search summaries and the framework prompts, still list such an action with its stripped schema or any-object parameters. Over MCP the instructions do not name it either, and `tools/call` answers it as an unknown tool. A remote MCP tool gets the same checks, and one that fails them is held back when its server's tools are listed: the server stays connected with its other tools, and its integration status names the unusable tool and why. Reconnecting the server from Integrations lists its tools again over the same connection, so calls already running on it are not interrupted. Those lists run one at a time per server, so an older answer cannot replace a newer one. When that list fails at the transport, because the server refuses it over HTTP, as it does once an OAuth grant is revoked, or cannot be reached at all, the server is left as a failed connect leaves it: its tools are no longer offered, a call to one fails because the server is not connected, and Reconnect reports it disconnected. Choosing Reconnect again connects it from the start, which starts OAuth for a server whose OAuth grant was revoked. A list the server answers with a JSON-RPC error, or one that times out, keeps the connection and the tools listed before, and Reconnect answers with the error.

- 79545c9: Give resource icons their own color palette, readable at 4.5:1 contrast in light and dark themes.
- ff3a8dd: Support disabling an open DatePicker and controlling focus when its calendar closes.
- 0cfbd4d: Include the MIT license text in the published package.
- ed34578: Open clicked external links from sandboxed extension frames in a separate browser tab, with the frame handshake nonce kept out of the extension URL.
- 7337569: Resolve personal scope for local ChatGPT plan access and explain the requirement in settings.
- 7028ea5: Switch and Checkbox color their checked state from `aria-checked`, so wrapping one in a `TooltipTrigger asChild` no longer leaves its track transparent.
- 41e43db: Use the plain web search label in onboarding setup.
- Updated dependencies [41f86eb]
- Updated dependencies
- Updated dependencies [0cfbd4d]
- Updated dependencies [69b873f]
  - @agent-native/agentkit@0.210.0

## 0.209.2

### Patch Changes

- ce4eca0: Fix chat recovery retry actions, storage setup controls, and Builder account connection flow.
- Release all public npm packages with a patch version bump.
- 95aa388: Restyle dropdown, context, and menubar menus to the shared menu design: 28px rows, 10px menu radius, full-width separators, and a 20px check column.
- 36fc751: First-run onboarding step events carry `optional`, true when the screen offers a skip, so Analytics funnels can tell a skip from drop-off. First-run extensions declare it with `optional: true`.
- f99e655: Add Report a problem to the bottom of the app sidebar, the agent panel menu, and the command menu. It previews what the recorder captured, stores the full report as a private blob only after the user confirms, and sends the agent a summary of at most 8 KB that includes the report's ref; apps without agent chat copy the summary instead. If storage fails, the dialog says the report was not attached. The new read-only `read-problem-report` action lets the agent, or an MCP client, read slices of the report by event type and time. Only the reporting user, in the same organization, can open it.
- f99e655: Add `readVisualScrubInputs()`, which returns what each mounted scrub input is showing, so an app can include its inspector values in a recorder report.
- 95aa388: Keep the share popover's email field and send button at the standard 36px height on every screen size.
- Updated dependencies
  - @agent-native/agentkit@0.209.2

## 0.209.1

### Patch Changes

- e90b90a: One-click Builder.io account creation now records `cta_clicked` for its `builder_connect_clicked` click, like the sign-in popup path, and tags its `builder_connect_failed` event with `connect_url_kind: "provision"`. The tracking docs now name `builder_connect_clicked`, the event that counts clicks on both paths.
- 5b201d1: Keep the outer corners of joined button groups rounded when hidden helper elements (file inputs, dialogs) trail the last button.
- ce01559: When a run no longer has a tool the conversation used or loaded earlier, calling it returns `Error: Tool no longer available` instead of `Unknown tool`, the run's first request names loaded tools that went away, and a call the user approved stops the run instead of handing the model a "go ahead". Action entries accept an optional `revision`; one-time approvals record it, and "Always allow" takes the revision of the approval the user clicked (`set-tool-approval-policy` accepts `approvalId`), so a changed revision asks the user again. Existing approval rows keep matching entries without a revision. The chat approval card no longer offers "Always allow" for approvals that cannot persist. `resolveAdditionalActions` also receives `threadId`, `requestedTurnId`, and `internalContinuation` for chat.
- Release all public npm packages with a patch version bump.
- c139e35: Expire queued chat submissions when their retry window closes, and require peer support before sending deadline-bound retries.
- c139e35: Fix server expiry preservation during queued prompt recovery and localize the older-server retry message.
- e5a64ae: Expose a run's resolved thinking effort on its request run context and to `onEngineResolved`. `onEngineResolved` is also called before each model call, so the run context follows a rate-limit fallback to another model and the lower effort an empty-response retry steps down to; an action records the model and effort its call actually used. `runAgentLoop` reports these through `onModelSettings`. Each custom agent profile loop runs in its own copy of the run context, carrying its own model and effort and starting with no tool-search or extension reads, so an action called there records that profile's model and parallel profiles never overwrite each other or the run. Delegated A2A and `ask_app` runs keep the run context on the model and effort each call uses the same way. Export the composer's `MentionChip` so sent messages can draw mentions exactly as the composer does. `InlineMarkdown` protects spans in one pass, so a shorter span is never matched again inside a longer one's label, and a span can name the one occurrence it protects with `at`. The `@` popover can show why host mention items failed to load, with a Retry action, through `mentionItemsError` and `onRetryMentionItems`; Retry is a row above the items, so the arrow keys reach it and Enter or Tab runs it. The composer handle's `setText` and the new `initialReferences` prop take chips for ranges of the text, so a restored draft gets its chips back in place, with a space after a chip that ends it. The `@` that `insertTextAtCursor` places opens a popover that filters as you type, and picking from it keeps the space before the `@`. A chip's plain text is spaced from a word right beside it, so the text always reads each chip as its own `@name`.
- e6e1f56: Keep explicit sidebar URL intent reliable across remounts and manual closes.
- 73da788: Give suggestion chips more breathing room above the chat composer.
- Updated dependencies
- Updated dependencies [c139e35]
  - @agent-native/agentkit@0.209.1

## 0.209.0

### Patch Changes

- fadfb1b: Give the share panel one compact design in every app: underline tabs for the built-in and app-owned tabs, a 360px popover, and a single-row invite field with an inline role picker.
- 7407dca: Keep the Connect AI setup card rendering and its setup links working when a setup analytics call throws.
- 980bd9f: Realtime voice sessions use reasoning effort values supported by GPT-Live.
- 7407dca: Dispatch an `agentNative.guidedQuestionsSubmitted` window event (`GUIDED_QUESTIONS_SUBMITTED_EVENT`) once per guided question submit whose `onSubmitMessage` resolves `{ delivered: true }`, so apps can observe answers without owning the flow.
- Release all public npm packages with a patch version bump.
- d6a3ea3: Wait for a new chat tab to render a submitted model override before handing it the prompt, so a first prompt sent with a model choice (such as a new Slides deck) is no longer rejected while the model list is still loading.
- Updated dependencies
  - @agent-native/agentkit@0.209.0

## 0.208.0

### Patch Changes

- 9cb95d8: The workspace switch menu closes after persistence while session and query refresh continues.
- afe2ee7: Preserve completed tool history and render legacy Plan blocks through their authoring controls.
- Release all public npm packages with a patch version bump.
- 4434457: Stamp dev-rendered JSX with source provenance, add a CSP-safe React Motion Text runtime, and allow accessible slider thumb labels.
- 0fb4de3: Add an isolated, file-scoped Google Sheets connection for Analytics exports and localize Figma token-validation errors across settings and hydration flows.
- cde733c: Render registered block failures through the shared error boundary and show a neutral placeholder while a renderer suspends.
- Updated dependencies [0fb4de3]
- Updated dependencies [afe2ee7]
- Updated dependencies
- Updated dependencies [0fb4de3]
  - @agent-native/agentkit@0.208.0

## 0.207.1

### Patch Changes

- Release all public npm packages with a patch version bump.
- 77c15ee: Recover AgentKit run cursors from trusted protocol metadata, compact omitted event ranges, and retry transient first-run status failures.
- e913bfb: Scrubbing a numeric design control after a typed edit now starts from the committed value instead of the previous one.
- 1c4a192: Add an explicit cancellation hook for active visual scrub inputs.
- 4452c7f: Selecting the current workspace now saves it as the active workspace.
- Updated dependencies
- Updated dependencies [77c15ee]
  - @agent-native/agentkit@0.207.1

## 0.207.0

### Minor Changes

- 128f43e: Export a shared `AgentMark` icon for agent identity and use the same mark in the creative context panel.
- 5debd13: `dbAdminBasePath` is now a deprecated runtime getter. Migrate string consumers to `getDbAdminBasePath()` so workspace paths resolve after mount metadata loads.
- e818cf9: `McpInstallActions` from `@agent-native/toolkit/app/sharing` renders a share dialog's "Add to Cursor" and "Add to VS Code" rows plus a link to the app's other agent guides. It reads the server name and MCP URL from the app's connect identity and its labels from the shared guides, so a share dialog installs the same entry as Settings → MCP server.

### Patch Changes

- 3d09f9f: Keep active request copying in the chat actions menu with visible feedback, and route subjective UX proposals to human review.
- dfcc0de: Keep earlier chat images available to later turns, and verify thread access before replaying a completed turn.
- eae7aa3: Keep joined buttons distinct with theme-aware separators and rounded outer corners.
- 43d0aa8: Retry transient chat route verification without replacing a restored tab, and only confirm a legacy snapshot fallback after the host save succeeds. Keep the exported chat header prop optional for existing consumers.
- a9c8414: Show sign-in recovery for invalid or expired verification email links, preserving safe return paths and existing sessions.
- 19cd58b: Fix chat turns that died or looked broken for recoverable reasons. A turn that yields to a connection request is recorded as awaiting input instead of a truncated run (no synthetic auto-continue, no chained successor), and automations record the yield as a typed connection_required failure and pause. Stale connection cards retire with their run, and a chat that does not own a pending connection resume no longer shows a stuck "Connection failed" banner. A failed peer-app call shows the app name once with a short reason and keeps its participant after the run finishes. Peer-app failures carry typed codes so the caller stops retrying an unfixable peer, and a peer that needs a connection returns a do-not-retry result. An org A2A secret equal to the deploy secret is refused, and the resulting identity demotion is logged.
- aa34418: Never persist inline image or file bytes in chat storage: thread snapshots, queued messages, run events and dispatch payloads keep a durable URL or an explicit omitted marker instead of `data:` URLs. Chat now reports typed, localized upload and attachment errors (including a "Retry without attachment" action for provider-rejected files), replays earlier attachments and the original ask in long threads, keeps a provider ownership check from failing on one unreachable provider, marks interrupted tool results as unknown-outcome errors, and no longer records experiment assignments when a model was chosen explicitly.
- 18384b3: Keep joined button controls at the same height.
- ccddd3a: Preserve image attachments and user-selected output dimensions throughout agent chat and Design generation.
- 2f52659: Load the sidebar chat body on demand while preserving automatic opens and commands sent before the body is ready.
- Release all public npm packages with a patch version bump.
- e818cf9: Device-flow browser approval links use the same configured public origin and base path as MCP identity and OAuth discovery, so an internal proxy host does not leak into the URL the CLI opens.

  The MCP server settings and `/mcp/connect` page add **Add to Cursor**, **Add to VS Code**, and **Add to VS Code Insiders** install links, a VS Code guide, and a Codex guide that uses `codex mcp add` and `codex mcp login`. The app now names its own MCP server through a public `GET /mcp/connect/identity` route: production keeps the bare name (`agent-native-mail`), while beta, preview, and local deployments put the environment first (`beta-agent-native-mail`), so one client can hold both. Because no production name starts with `beta-`, `preview-`, or `local-`, beta `mail` and a production app named `mail-beta` (`agent-native-mail-beta`) never share an entry; `mcp.serverName` cannot start with those prefixes. Settings, the connect page, install links, and `npx @agent-native/core connect` all use that name instead of each deriving one from the hostname. Install links carry only the server name, transport, and MCP URL. Use `buildMcpInstallLink` from `@agent-native/core/shared/mcp-connect-content` and `useMcpConnectIdentity` from `@agent-native/core/client/mcp-connect-identity` to build them elsewhere. When both `VITE_APP_BASE_PATH` and `APP_BASE_PATH` are set, the connect page, the identity route, and the MCP OAuth metadata now resolve the base path the way the MCP server mounts it, with `VITE_APP_BASE_PATH` first, instead of advertising `APP_BASE_PATH`. `connect` and `@agent-native/skills` now escape every control character they write into Codex's `config.toml`, in server names from `--name` and in URLs and header values, so no name or value can break the file. A server name that is not a plain identifier (letters, digits, `-` and `_`, at most 64 characters) now fails the connect page and identity route with an error naming `mcp.serverName`, instead of being published into copyable `claude mcp add` and `codex mcp add` commands. The connect routes resolve that name before minting a token, so a refused name never leaves an issued token behind. A name derived from the app id or hostname is shortened and cleaned to fit instead of refused, and one that had to change ends in `__` and a 53-bit hash of the original, such as `agent-native-acme-notes__<hash>` for `@acme/notes`. No derived name used as is contains `__`, so a cleaned name never matches another app's plain derived name, and two cleaned names match only on a hash collision. A configured `mcp.serverName` is used as given, so it can still match another app's configured or derived name. An app with no `app.id`, template, or slug takes its name from the public URL that OAuth discovery advertises rather than the request's host, so one served behind a proxy under an internal hostname can get a new name; set `mcp.serverName` to keep the old one. `GET /mcp/connect/identity` stays mounted when `mcp.connect` is `false`, so Settings and share dialogs still show the server; its new `connect` field is then `false`, and they show the server URL without install links, client guides, or the connect-page link, since none of those can sign in. The identity's URLs are the public URL MCP OAuth discovery advertises (`APP_URL` or `WORKSPACE_OAUTH_ORIGIN` when set) rather than the request's `Host`, so a link installed behind a proxy signs in against the same resource. Listing and revoking tokens keeps working when the server name is refused. `connect` now stops with an error on an empty `--name` before it starts the browser approval.

- ecfe037: Preserve opaque uploaded file IDs and show an error when retrying without attachments fails.
- d7da131: Revisits paint the last known action results instead of a skeleton. Action query results are persisted per signed-in user and org in IndexedDB, restored before any action request is issued, then refetched in the background. Entries are dropped on sign-out, session end and org switch, after an hour, when a refetch returns 403 or 404, or when the cache schema version changes. Mutations are never persisted. Set `persistInBrowser: false` on an action definition to keep its reads out of the browser cache.
- d44b119: `sendToAgentChat({ submit: false, context })` can name its prefill chip with the new `contextLabel` option; without it the chip uses the generic app-context label. A prefill the composer cannot hold alongside its current context is refused with a `context-too-large` result before the draft changes. A replacement prefill is no longer removed by the cleanup of an earlier send that was still in flight.
- cdc66e3: Expose lightweight sidebar helpers and controlled assistant popovers so public pages can defer the assistant runtime until requested.
- f8930b5: Keep invalid verification errors visible through sign-in continuations and scope unsent app context to its target chat thread.
- d7da131: Start a hinted visitor's action reads while the session still resolves, and refresh only the action queries a write or sync event can affect. `useActionQuery` takes `resources` and `useActionMutation` takes `resources`, so a query tagged for a resource refetches only when a change to that resource lands, and a sync event naming its `resourceType` narrows the same way. Queries and writes without resources keep the broad refresh.
- d4854b8: Let `ShareButton`'s `quickCopy` accept a `className`, so a host can size the joined share and copy-link control. With `basicSharingOnly`, the admin role and the email note are no longer offered.
- 3451273: The sign-in page now records first and last touch with Core's shared capture instead of its own older copy. Visitors who land on a sign-in page keep the marketing site's forwarded referrer and landing page, ad click ids, and last touch, and a later tagged visit replaces an untagged first one. `captureAttribution()` takes a `landingPath` option for pages that stand in front of the path the visitor asked for.
- 70bf54c: `ShareButton` accepts `basicSharingOnly` for sessions that can run only the list, share, unshare, and visibility actions, such as a scoped MCP App widget session. It omits the access-request review, the agent-context link, and the people suggestions there instead of showing sections that always fail.
- Updated dependencies [19cd58b]
- Updated dependencies [aa34418]
- Updated dependencies [ccddd3a]
- Updated dependencies
- Updated dependencies [ecfe037]
- Updated dependencies [41700be]
  - @agent-native/agentkit@0.207.0

## 0.206.0

### Minor Changes

- 58b7507: Refresh Builder and BYOK model catalogs, including Claude Haiku 5.5, current provider IDs, and model picker options.

### Patch Changes

- e88f35c: Prevent new AI chat work from dispatching without an eligible provider, and provide a consistent Connect AI flow.

  `createProductionAgentHandler` now requires the `assertAiSetupReady` callback. Existing callers must provide a readiness assertion before upgrading; refusals can use the existing `onRunNotStarted` callback to retain the user's prompt and retry context.

  AgentKit transports must provide `assertAiSetupReady`, or clients for transports where shared Agent-Native provider setup does not apply must set `aiSetupReadiness: "not-applicable"` explicitly.

- 80e66f8: Persist a sanitized first-prompt title for chat threads without replacing an existing title, hide prompt context from extracted previews, match context tags by exact name, and remove unused browser-installer dependencies from serverless functions.
- 58b7507: Show custom-agent model choices using the active engine's supported models and label Builder fallbacks clearly.
- 0889356: Redirect the deprecated Dispatch integrations route into Settings and preserve mounted OAuth return paths.
- 3f0fe0f: Let an app open the extension iframe's `img-src` and `media-src` to remote origins.

  The sandboxed extension iframe shipped `img-src 'self' data: blob:` and `media-src 'self' data: blob:`, so an extension could not show a product photo, avatar, or CDN asset without proxying the bytes through the app. `extensions.iframeImageSources` and `extensions.iframeMediaSources` (env `AGENT_NATIVE_EXTENSION_IFRAME_IMAGE_SOURCES` / `AGENT_NATIVE_EXTENSION_IFRAME_MEDIA_SOURCES`) now replace those two lists, comma-separated, defaulting to the previous values. Each entry is validated as a single CSP source expression, so a configured value cannot terminate the directive and append a new one. `connect-src` stays `'self'`. A remote image or media origin is an explicit egress permission: the browser requests that URL, so it can carry data out of the sandbox. API calls still go through the permission-gated host bridge.

  The configured lists reach every extension frame: the server render route, and the client-rendered `srcDoc` frames in `ExtensionViewer` and `InlineExtensionFrame`, which read them from the authenticated `/_agent-native/extensions/iframe/display-sources` endpoint. The lists are validated again wherever the policy is built, so a resolved config mutated after validation cannot inject a directive, and a client that cannot load valid lists falls back to the default policy.

- e174642: `ExtensionViewer` and `ExtensionViewerPage` accept optional `headerActions` for the toolbar's trailing controls, so an app can show its notifications bell on extension pages. The default is still the agent toggle.
- d6f1e18: Downscale large chat images for vision and preserve a URL-backed copy for retries.
- Release all public npm packages with a patch version bump.
- 792ba44: Mask run failure messages and diagnostic details in session replays, preserving the default privacy marker with app-specific text selectors.
- 8f0ffa5: Preserve browser session correlation across signup and same-origin agent chat, resolve onboarding identity before handoff, keep credential and local endpoint outcomes accurate through dismissals and pending saves, and preserve attempts across idle session rotation.
- d6f1e18: Hydrate readable images and documents from owned storage URLs into model requests and report attachment processing failures to the model.
  Send resized image payloads through their durable URLs so multiple references stay within the request's inline data limit.
- d6f1e18: Preserve image MIME types through shared chat attachments, report active engine configuration errors instead of treating them as missing provider credentials, validate queued image sizes before decoding, keep legacy queued messages readable, and avoid misleading storage setup guidance for generic upload failures.
- be0d784: Add opt-in, privacy-masked session replay for signup and login pages.
- 68deb1e: Show known-new chat homes immediately while chat history loads.
- af7acb9: Open the Agent runs popover next to its button instead of the top-left corner of the window.
- 217260d: Start a signed-in visitor's early session read from the top of `<head>`, before the page's stylesheets and module preloads, instead of from the body after them, where it waited for every stylesheet to load. `AppProviders` reports the read during the server render, so pages that skip the session check still start none.

  Toolkit now requires `@agent-native/core` 0.205.1 or later, the first release that exports `@agent-native/core/shared/ssr-session-bootstrap-slot`, which `AppProviders` imports.

- 6e9fccf: Improve onboarding telemetry attribution and setup completion redirects.
- Updated dependencies [e88f35c]
- Updated dependencies [d6f1e18]
- Updated dependencies [80e66f8]
- Updated dependencies
- Updated dependencies [d6f1e18]
- Updated dependencies [f3d2b81]
  - @agent-native/agentkit@0.206.0

## 0.205.0

### Patch Changes

- b7e32e4: A chat that still shows a run as running after the server stopped tracking it now reloads the thread and refreshes the app's data, instead of waiting for the user to retry; a status check that cannot reach the server shows its own notice rather than "running" or "done". Threads created without a request org adopt their run's org so Human Review can open them, and a one-time migration backfills existing ones. A classifier that cannot run now emits `$ai_sentiment_failed` with a coarse reason, a failed trace write is counted and logged once per run, a thumbs-down for a run with no persisted trace is saved instead of answering 404, and the thumbs-down popover gains reason chips and Copy details. A run that ends `connection_required` now leaves a note for the thread's next run (named providers, who can connect them) so the agent stops retrying the same unconnected provider, and the card says who can grant it. Pre-model reference retrieval and the per-turn screen, URL and selection blocks report a typed status (`ok`, `empty`, `timed_out`, `failed`) and add a one-line context note only when degraded; traces record the context statuses and the requested reasoning effort. Tool search ranks an exact tool-name query first.
- ab41d2b: Record actions called by outside agents over MCP, WebMCP, or A2A as the agent acting for the user, not as the user. Rows recorded before this change read the same way, and the Settings audit log names the protocol ("Agent via MCP").
- de66ff4: Make Clips object storage optional during onboarding, keep local recordings previewable and downloadable, and clarify Builder account setup with a retry action when connection status cannot be read.
- 947f911: Keep agent chat on a turn the server recovers after a crash: an open chat follows the successor run live, a reload no longer shows the interrupted attempt as a failed run above the answer, and a failed run's card stays in its own turn instead of moving below newer replies.
- 4fe4088: Clips users can skip first-run setup and start recording without connecting storage.
- cbc151c: Show names for DeepSeek V4.1 Flash and Z-AI GLM 5.3 Flash in the model picker, and label DeepSeek V4.1 Flash "DeepSeek Flash" instead of "Flash" on the closed picker.
- 3dc0aeb: Add responsive overlay and triggerless options to the shared agent sidebar and Share button.
- 9236359: `useCollabReconcile` takes an optional `isEditorClean(liveMarkdown)` from the host. When the host reports the live document holds no unsaved text, a lead client adopts a newer snapshot right after the catch-up sync instead of waiting out the 2.5 s peer settle. Hosts that leave it unset keep the wait.
- 1b1d976: Distinguish confirmed automation work, explicitly declared no-op skips, and undelivered failures in run history and automation status. Preserve failure causes and recovery codes without pausing legitimate no-op runs.
- Release all public npm packages with a patch version bump.
- f325447: Keep agent-panel settings navigation inside apps mounted below a base path.
- cc79bd1: Re-enable the stuck-run banner's Retry and Cancel buttons when aborting the run fails, instead of leaving them disabled with a spinner.
- 8418b84: Run the once-a-minute scheduled sweep on Vercel and Cloudflare Workers. Vercel builds now add a cron job that calls the sweep with `CRON_SECRET`, and Cloudflare builds add a Cron Trigger whose `scheduled` handler calls it with a token signed by `A2A_SECRET`, so scheduled automations, queued event automations, and stale-run cleanup no longer stop on those hosts. Vercel Hobby rejects a deployment whose cron runs more than once a day, so Hobby projects must set `AGENT_NATIVE_VERCEL_CRON_SCHEDULE` to a daily expression such as `0 9 * * *` before deploying this version. Both schedulers request the public sweep path, so a custom `runtime.frameworkRoutePrefix` or app base path is honored. A workspace Vercel deploy takes each app's cron from that app's own build, so every app in the workspace must build with this version of `@agent-native/core`; the deploy fails and names any app whose build scheduled no sweep. The Automations page now names a missing trigger secret and no longer claims event automations still run on a host without a scheduler or in a build with recurring jobs turned off.

  On a cold Cloudflare Worker, framework routes no longer return 404 or wait out the readiness timeout: the request telemetry hook no longer throws where `AsyncLocalStorage.enterWith()` is unavailable, and pending plugin initialization is passed to `waitUntil` so it can continue after the response is sent.

- 004f2a9: Continuing a stopped agent run no longer repeats the steps it already finished. A run the server ends after its worker died now saves its finished tool calls to the thread, a new message after an unfinished turn tells the agent what that turn already did, and the run failure card offers Continue, which resumes the stopped run's own turn so a finished send or charge is not run again. AgentKit transports can implement the new optional `continueRun`.
- 701c672: Keep a typed `@` in the agent composer. It now suggests mentions and the host's Add-menu context sources (such as Design context pickers and Integrations) inline, with focus left in the prompt. Picking a source runs it or opens its picker as a dialog. Only an explicit pick makes a chip: Enter or Tab on a highlighted suggestion, or a click. Otherwise the text stays plain, so a literal like `@builder.io` is sent as written, Enter sends the text even while a search is still running, and typing Space after an exact name no longer converts it. One Escape dismisses the suggestions for that `@`. Sent messages show chips only for real mentions, not for any `@word`.
- ae5aed6: An MCP App widget document now stays a widget for its whole life: `isMcpAppWidgetEmbed()` keeps its first positive answer and marks `<html data-agent-native-mcp-widget>`, `useIsMcpAppWidgetEmbed()` subscribes to that change, a directory widget capability token identifies a widget without the chat-bridge query flag, and `/_agent-native/embed/start` always adds the flag for directory widget tickets. `AppProviders` emits a first-paint script that sets the marker before the server-rendered skeleton paints, and `AppShellSkeleton` renders blank in a widget so the app's own sidebar never flashes.
- Updated dependencies [b7e32e4]
- Updated dependencies [e7416e0]
- Updated dependencies
- Updated dependencies [5c5e00e]
- Updated dependencies [004f2a9]
  - @agent-native/agentkit@0.205.0

## 0.204.0

### Patch Changes

- c8bbbd4: Clarify Builder setup choices in the shared first-run onboarding flow.
- 4ba5ea5: Render action chat UI in the AgentSidebar conversation.
- Release all public npm packages with a patch version bump.
- 4c1d77f: Open the "Connect storage to upload files" popover only after the composer's Add context menu finishes closing, anchored to the + button, so it no longer slides across the screen and disappears.
- Updated dependencies
- Updated dependencies [bed3b01]
  - @agent-native/agentkit@0.204.0

## 0.203.1

### Patch Changes

- b717c70: Move AgentKit usage below message actions and round credits to one decimal place.
- Release all public npm packages with a patch version bump.
- 2842af8: Keep failed spawned-agent cards visually neutral in chat.
- Updated dependencies
  - @agent-native/agentkit@0.203.1

## 0.203.0

### Patch Changes

- 8944abb: Accept SVG files in agent chat again, as reference attachments. A dropped file that can't be added now shows a short, wrapping error naming the file instead of a clipped list of accepted types, and prompt composers without their own error surface show the rejection inline instead of ignoring the file.
- 6b0f888: Show per-run provider or Builder credit costs in chat, and keep historical usage without billing metadata unclassified across usage dashboards.
- d317d31: Keep model choices current and show the Builder.io included-services count immediately.
- Release all public npm packages with a patch version bump.
- 6f748b3: Keep ocean renderer tuning and color modules out of the signup hydration entry chunk.
- de755c7: Keep signup wave backgrounds empty until the ocean is ready and position them clear of the marketing copy.
- Updated dependencies [3d573d7]
- Updated dependencies
- Updated dependencies [3d573d7]
- Updated dependencies [4738d38]
  - @agent-native/agentkit@0.203.0

## 0.202.0

### Minor Changes

- c8fa837: Render hosted sign-in pages on the server, blur the signup form panel backdrop, and use the shared Calendar wave across signup pages and the homepage hero.

### Patch Changes

- b22060c: Report why agent runs fail. `agent_run_outcome` now carries a `cause` (one of `AGENT_TROUBLE_CAUSES`) for a failed or interrupted run whose error code names one. It never carries the run's error message, and a code that is not an identifier, such as a sentence a route error set as its `data.code`, is sent as `unrecognized_code` (`agentErrorCodeForTelemetry`), so Analytics groups every other failure by its code. Stopped runs are reported unsampled under their own per-page cap, thumbs-up or thumbs-down feedback sends `agent_feedback_submitted` with the browser session, and every pageview carries `agent_signals: 1` so Analytics counts cancelled runs, thumbs-down, and quick backs only for sessions whose client reports them. Every pageview also carries a `page_load_id` that stays the same until the page reloads, so Analytics can tell a return to the previous page from a page another tab opened.

  A turn the server refuses at its start, such as a chat with no model connected (`AGENT_CHAT_AI_SETUP_REQUIRED`, now named `no_model_connected`), reports its outcome under the turn id the server recorded. Framework route errors now keep a thrown error's `data.code` as `code` in the JSON body; before, the client only saw the HTTP status, so a chat with no model connected read as `forbidden`. A provider error whose HTTP status sits on a wrapped cause, like the Ollama provider's `status_code`, is now classified as `http_<status>`, so it reads as `provider_error` and gets the same retry handling as any other provider's status. `agent_chat_stuck_detected` now fires once per run, and only while the stuck banner shows. A session replay's console errors now carry `exception: false` for a plain `console.error` and `exception: true` for an exception Monitoring captured, so Analytics can tell which errors could have become issues. A session replay network event for a request the browser cancelled because the page was navigating or reloading now carries `pageLeaving: true`, so Analytics doesn't read it as a network failure.

- a983e22: Wrap agent prompt suggestions onto up to two lines, and fade the edge of the row when more suggestions are scrolled out of view.
- 123cf36: Keep Builder setup CTAs on the shared account chooser with one-click activation.
- a652cbc: Make agent activity details readable, bounded, and keyboard accessible.
- ef0662e: A collaborative editor no longer doubles a peer's text when a saved revision carrying it arrives before the peer's Yjs update. The editor now catches its live document up before merging any snapshot that is not collab-backed, not only revision-less ones. A failed catch-up is retried twice before the editor merges the snapshot without it.
- ae80a65: Use a subtle dark surface for chat composers instead of an idle border.
- a9879f8: Status checks that get refreshed mid-request now return the fresh answer instead of reporting the server as unreachable, so chat no longer gets stuck on "Couldn't confirm AI is ready" with prompts waiting to send. Retry on that message now clears the stuck state.
- Release all public npm packages with a patch version bump.
- edc7f35: Shareable resources can take access requests. Set `accessRequests: true` on `registerShareableResource`, and a signed-in viewer who gets `denied` from `get-resource-access-status` sees `canRequest` and can call `request-resource-access` with an optional note. The owner and people shared directly as Admin, while their access still resolves, get an inbox notification and the `core.access-requested` email, which link to `/access-requests/<id>`; `approve-resource-access-request` grants through the same organization and recipient rules as `share-resource`, never lowers a stronger role, even one granted mid-approval, and emails the requester `core.access-granted`, returning `email` as `sent`, `skipped` (no email set up, or a test identity), or `failed`, while `decline-resource-access-request` records the decision without telling the requester, who can ask again after seven days. Requests are capped per requester and per owner each day, and asking again while a request is open notifies no one twice; a request whose send was cut off before anyone was told can be asked again, which sends it again under the same idempotency keys. `useResourceAccessGate` now offers `requestAccess` and checks the status every half minute while a request is open; `useAccessRequestReview` and `useResourceAccessRequests` read requests for review, the list returning the newest 50 with `hasMore`. Toolkit's `ResourceAccessScreen` takes a `request` prop for Request access with a note, `AccessRequestApprovalPage` is the review page an app mounts at `/access-requests/:requestId`, and the share panels of `ShareButton` and `ShareDialog` list pending requests with Allow and Decline for people who manage access.
- 053539c: Add `get-resource-access-status`, which tells an app what a link the viewer can't open should say: `denied` (it exists, but not for them), `missing`, `trashed` (only to people who could open it), `signed-out`, or `allowed`. It never returns the resource's title, owner, visibility, or workspace, and signed-out callers learn nothing about existence. Shareable resources can declare an `availability` rule, such as not being in the trash, which joins the lightweight access projection. Apps read the status with `useResourceAccessGate` from `@agent-native/core/client/sharing` and render Toolkit's `ResourceAccessScreen`. A registration's `canManageAccess` hook now always receives the whole row, including during lightweight access checks. A registration can also declare a `fallbackAccessContext: { columns, resolve }`, such as the authority a space lends its members, which the status uses when the viewer's own context can't open the resource. Its columns join the lightweight projection, so `resolve` gets the row already loaded; `resolveAccess` and the share actions don't read it.
- 84e173d: Agent chat rechecks provider readiness before submission and shows pending feedback while it checks.
- fa322d4: Route explicit local chat handoffs through the ChatGPT MCP App host.
- dfff955: Chat and composer pieces no longer make large host editors re-render in a loop: a closed file storage setup popover stops measuring its anchor on every render, and the assistant chat reports its message count only when the count changes.
- Updated dependencies
  - @agent-native/agentkit@0.202.0

## 0.201.1

### Patch Changes

- 88908c5: Fix Builder OAuth origins and status checks for hosted previews, preserve signup errors when Sentry is unavailable, and bind organization A2A identities to verified membership.
- cc3c820: Explain Builder.io's included services in first-run onboarding and keep the list collapsed until expanded.
- a78f2a0: Clarify queued-message controls with Send now and Send next labels and contextual tooltips.
- bdb9e68: Keep explicit light mode on the shared composer border tokens.
- bb72f96: Give shared chat composers a subtle border in dark mode.
- Release all public npm packages with a patch version bump.
- 5d05eb6: Keep queued messages attached to the composer without a vertical scrollbar.
- cbfea3c: Restore storage connection guidance and spacing in the file upload popover.
- b88b078: Declare the Tailwind typography plugin imported by the toolkit stylesheet and
  show a localized unsupported-file message in the shared composer. Keep Core's
  sync guard aligned with the Design and Slides tab variants already in main.
- Updated dependencies
  - @agent-native/agentkit@0.201.1

## 0.201.0

### Patch Changes

- 2e9fa5f: Continue an AgentKit chat turn automatically, in the same turn, when the server stopped it at its run time limit: at most three times per message, counted durably on the server, never after an error, stop, or credential or rate limit. Finished steps and cross-app delegations are reused instead of sent again, the chat shows a Resuming status with Stop still available, and past the cap the turn ends with Continue.
- 1bbb9fa: Send first-party analytics events, sign-in and sign-up events, replay uploads, and server events from hosted beta apps to beta Analytics instead of production Analytics.
- 43694e6: Use Builder.io wording and one-click account activation across setup, recovery, voice, files, design, and Code Agents.
- 7c73c56: Generate chat titles on the engine and model the first prompt was sent with, and report a failed title call instead of returning an empty title.
- af93f72: A non-lead collaborative editor no longer adopts a newer snapshot over a live document that already holds typing the snapshot predates. The lead-failover adoption deleted a collaborator's concurrently typed text for every peer, because a peer's save lags the shared Yjs state.
- af93f72: `useCollaborativeDoc` returns `flushUpdates()`, which resolves once every local edit has reached the server (or `false` when delivery failed), so a caller that also saves the same edit to SQL can send it through the document first and peers never apply the text twice. `SharedRichEditor` accepts `requestInitialSeed` and `onInitialSeedError`, so an editor that is not Content's can have the server seed an empty live document once instead of every client seeding its own copy; while that seed is pending the editor is read-only, and it does not emit an `update` for the editability change.
- af93f72: `useCollabReconcile` takes `quietSeedEditability`, which `SharedRichEditor` sets for a server-seeded document. Without it the editability flips around the initial seed emit `update` again, as they did before server seeding was shared, which Content relies on to report an edit typed before the seed settled; with it they stay silent, so Plan's save-on-update does not save an unchanged document.
- af93f72: `SharedRichEditor` takes `onRemoteSnapshotChange` and reports a collaborator's text arriving through the live document, so an editor that saves from the document can save what their typing left unsaved. `useCollabReconcile` also adopts a new `value` that arrives after its `contentUpdatedAt` did; the render in between used to mark that revision applied and the new value was never adopted.
- af93f72: `SharedRichEditor` accepts `requestCollabSync`. For a snapshot without a revision, an editor on a live document now catches up with the server's Yjs state before adopting the snapshot, because on a polling-only host a collaborator's saved text reaches a tab before the Yjs updates that carry it, and applying the snapshot first inserted that text twice.
- af93f72: Actions can declare `changeResource(input, result)` so their `action` change event also reaches every collaborator who can read that resource, not only the actor. A collaborative editor that never adopts a newer snapshot because its lead peer was not notified now adopts it itself after a grace period, and a server-merged save is no longer mistaken for the editor's own echo.
- Release all public npm packages with a patch version bump.
- 2e9fa5f: Owners and admins now run on their organization's credentials (Builder.io connection, model provider keys, and other keys) ahead of their own, which stay as the fallback; members keep their own first. Key saves default to the organization for owners and admins and ask who can use the key. When the role can't be read, every key form, Email included, says so with a retry instead of saving.
- c46307b: Keep one queued message action menu open at a time and clear stale selections when rows or actions disappear.
- 81a5946: Upgrade Tiptap to 3.31.4 so shared editors no longer freeze and crash the tab on Macs whose Chromium reports touch support when a code block or another React node view is inserted while the editor is focused.
- Updated dependencies
  - @agent-native/agentkit@0.201.0

## 0.200.0

### Minor Changes

- 53f0c01: Default direct Anthropic and OpenRouter connections to Claude Sonnet 5.5, align the Builder model picker with the current gateway catalog, and refresh model labels.

### Patch Changes

- 4aa4088: Keep AgentKit activity icons beside their labels.
- bf2b2ae: Add `useAgentKitStopButton` so hosts that render AgentKitChat directly, like the Chat app, can stop an active run.
- 73c2373: Report a chat send that failed because an attached file had nothing to upload with the `attachment-unreadable` submit reason, so hosts can say which part failed.
- 563e22a: Creating a Builder.io account from "Create and activate" or "Create Builder.io account" is now one `POST /_agent-native/builder/provision` request with no popup window, so popup blockers no longer stop it; only connecting an existing account opens Builder's sign-in window, and composer runtimes without the consent popover never create an account.
- 73c2373: Add an optional `submit()` to the composer handle so a host can send the current draft (with its attachments) as if send were pressed, used to resume a prompt held back by missing AI setup.
- 0c17540: Allow image attachments to be removed without opening the preview.
- Release all public npm packages with a patch version bump.
- 5113a23: Make follow-up queueing reliable, preserve each prompt's run options, and keep internal context out of user-visible text.
- 9a09590: Keep useful agent activity labels visible while a run is active.
- 73c2373: A prompt refused for missing AI setup now keeps what its retry needs (references, model, engine, effort, request mode) and a refusal marker in the thread, so the setup card finds it after a reload; the server lets only one tab send the after-setup resend of a refused run. The composer's `onBeforeSubmit` receives the draft it is holding and the handle gains `getDraftSnapshot()`, so a host resumes only a draft that was not edited while connecting. An unreadable provider 403 during a key check is retryable instead of a rejected key, and a misconfigured Builder host is no longer reported as a credit-service outage.
- 73c2373: A refused prompt's refusal marker and retry context now survive a client thread save and reload, and the references stored with it are validated against the composer's bounded reference shape. The after-setup resend claim is released when the thread's run slot is busy and swept with a compare-and-delete, provider 408 and 425 answers during a key check are retryable, and the composer's draft snapshot tells apart a replaced attachment that has the same name and compares every field of each reference, so a held-back draft is resumed only when nothing it would submit changed.
- 73c2373: Answer chat turns the server refuses before a run starts (AI setup missing, no usable model credential) in the thread itself: the prompt and a typed failed run are persisted server-side, the chat shows the connect card with a retry, and the refused prompt is sent again once after Builder or a provider key is connected. Run lifecycle analytics now carry the canonical user id from the request context and count refused turns as `run_no_reply`.
- 73c2373: `onAgentRunComplete` now receives `{ turnContinues }` so an observer can tell a finished turn from a run that handed off to a continuation run. The retry marker on a recovery message now survives a reload, so a refused prompt is sent again only once across cards, tabs, and reloads, and only AI-setup refusal cards are hidden once a later run starts.
- 4bee69d: Explain oversized agent chat requests and improve actionable failure recovery feedback.
- 7ec9079: Align the composer context menu spacing and text contrast with its nested menus.
- 73c2373: Report Builder credit-service outages and unverifiable provider key checks as typed, retryable failures instead of generic 500s and "rejected key" 400s, and accept OpenAI project keys restricted from listing models.
- Updated dependencies
- Updated dependencies [5113a23]
  - @agent-native/agentkit@0.200.0

## 0.199.0

### Minor Changes

- a80ad13: Add official Sign in with ChatGPT plan access for local open-source apps.

### Patch Changes

- 452757b: Show the Builder credit notice only after an organization reaches its credit limit.
- 6f27cff: Keep visible assistant output from reintroducing a Thinking status row.
- a1e74f5: Gate ChatGPT plan access behind an opt-in lab and simplify account management.
- a1e74f5: Count a connected ChatGPT plan as a model provider in Settings, offer its models as the default, and simplify the ChatGPT account row with a disconnect confirmation.
- ebface7: Harden the boundaries behind the most-reported breakage. A closed chat stream now asks the server for the run's real state before the UI shows an outcome, and a user message sent during an active run waits instead of erroring. Sign-in state is one shared fact with one navigator, so reloads no longer flash to sign-in. Credential state is one typed value, so the credits banner and chat errors agree and activation can no longer replace an organization's Builder connection. Attachments resolve through one typed reference. Background automations record their real failure cause and pause after repeated identical failures instead of re-failing every tick. Error capture classifies and aggregates floods, groups one error into one issue, and filters third-party noise at one boundary. Tool-call errors keep a redacted reason, and human-in-the-loop pauses are no longer counted as errors. Expected action failures are typed 4xx responses, action hooks back off and stop on terminal errors, and a guard rejects new bare `throw new Error(...)` in actions. The shared command menu opens from the focused agent composer.
- Release all public npm packages with a patch version bump.
- 5b643b7: Restore a saved collapsed sidebar before the first paint, so it no longer draws expanded for one frame.
- c13429a: Preserve saved file references when retrying a failed chat request.
- Updated dependencies
  - @agent-native/agentkit@0.199.0

## 0.198.8

### Patch Changes

- 4e85ccd: Keep the full-page chat history popover below its header.
- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.198.8

## 0.198.7

### Patch Changes

- 48586af: Restore compact nested composer context menus while keeping chat actions at the top level.
- Release all public npm packages with a patch version bump.
- b147194: Keep the chat history popover open after selecting it from the chat menu.
- 3ba09b7: Copy complete Visual Edit instructions by default and show Builder.io for Builder credit connections.
- Updated dependencies
- Updated dependencies [3ba09b7]
  - @agent-native/agentkit@0.198.7

## 0.198.6

### Patch Changes

- 0670eb1: Improve chat activity status, tool error disclosure, and composer feedback.
- 77540af: Keep Sonner toast actions inside the toast when content and actions share a narrow viewport.
- df12726: Wait for the chat menu to close before opening its history popover.
- Release all public npm packages with a patch version bump.
- 4dfe557: Keep homepage submissions in the active full-page chat and hide unavailable request ID actions.
- Updated dependencies
  - @agent-native/agentkit@0.198.6

## 0.198.5

### Patch Changes

- Release all public npm packages with a patch version bump.
- Updated dependencies
  - @agent-native/agentkit@0.198.5

## 0.198.4

### Patch Changes

- 85a87e6: Split ChatFirst navigation from its pane bundle, preserve queued chat intent through provider preparation, and keep client-only SSR stubs constructible.
- cefc33b: Align full-page chat headers to the pane edges and remove the extra gap below them.
- 7a25922: Support Manual and Automatic Gong MCP OAuth registration.
- df67544: Keep icon upload validation and transfer errors visible in the shared picker, with localized feedback for unsupported image formats and failed uploads.
- 2fdd284: Chat history reports load failures and offers a retry instead of hiding undo controls.
- c82ae28: Resolve migrated Labs choices against existing feature flag settings while preserving explicit Off and showing inherited mixed settings.
- Release all public npm packages with a patch version bump.
- c650ba5: Keep the Docs server bundle from loading the rich editor for file-storage setup.
- 9fa81ab: Keep shared chat drafts editable while a message is being sent.
- 20d3bb8: Restore typed workspace connection requests when chat resumes OAuth or a custom credential resolver finds no connection.
- Updated dependencies [85a87e6]
- Updated dependencies
- Updated dependencies [20d3bb8]
  - @agent-native/agentkit@0.198.4

## 0.198.3

### Patch Changes

- Release all public npm packages with a patch version bump.
- ce1245c: Preserve queued chat intent through asynchronous preparation and resumed runtime streams.
- e6de282: Keep the current route and filters available to agents when the sidebar is closed.
- d2b14cf: Respect host submission guards when selecting agent suggestions.
- Updated dependencies
- Updated dependencies [ce1245c]
  - @agent-native/agentkit@0.198.3

## 0.198.2

### Patch Changes

- Release all public npm packages with a patch version bump.
- 63c4c02: Restore Agent Observability to Settings and align its dashboard with the redesigned Settings surface.
- Updated dependencies
  - @agent-native/agentkit@0.198.2

## 0.198.1

### Patch Changes

- 0b127e9: Clear chat input immediately on submit and show the pending response status in the transcript.
- 4873d09: Preserve host composer submission guards while a message is pending.
- d09fdb0: Keep full-page chat headers and history controls aligned with the conversation surface.
- Release all public npm packages with a patch version bump.
- d25ddc1: Preserve host and local submission gating in chat composers.
- affa25c: Keep provider readiness checks quiet around chat composers.
- b1bbe7e: Remove unused MCP chat display imports flagged by full-tree lint.
- 905b078: Preserve both host and command submission gates in the AgentKit composer.
- 6a627af: Declare copied radio-group dependencies and the protected integration setup import in Toolkit eject manifests.
- Updated dependencies [0b127e9]
- Updated dependencies
  - @agent-native/agentkit@0.198.1

## 0.198.0

### Minor Changes

- afbee14: Move runtime-backed React surfaces and generated source corpus out of Core's default package path, and move AgentKit's React entrypoints to Toolkit in a breaking AgentKit release. Follow the [Core 0.198.0 upgrade guide](https://github.com/BuilderIO/agent-native/blob/main/packages/core/docs/content/upgrading-core-ui.mdx) when updating an existing app or consuming AgentKit directly.

### Patch Changes

- 20cd76f: Fix Toolkit server builds when collaboration code imports `ySyncPluginKey`, and declare the docs app's optional database and source-map upload packages.
- bbe8cbf: Align user-message copy, edit, and timestamp controls together beneath the message at the logical end. Keep assistant footer grouping unchanged, constrain long timestamps, and expose user actions on touch devices.
- 8853f61: Show composer context sources at the root level, open the same Add menu from + or @, and support single-select dialogs.
- 8853f61: Let chat hosts clear an accepted composer draft immediately while preserving standalone failure recovery and newer text, references, and attachments.
- Release all public npm packages with a patch version bump.
- 8853f61: Keep context launchers disabled with the composer, expose the disabled textbox state to assistive technology, and hide chat suggestions until AI is ready.
- 8853f61: Add a searchable gallery layout to the shared context picker, reusing template-library cards for visual references with keyboard-accessible selection.
- 8853f61: Keep composer panels aligned as their host resizes, and stack context descriptions within narrow agent sidebars without horizontal overflow.
- 8853f61: Align the shared + and @ launcher above the composer with searchable categories and optional descriptions. Reuse scoped mention discovery for registered resource and agent references, report failed searches, and reserve discovery results for each source so files cannot crowd out connected agents.
- 8853f61: Connect AgentKit context menus to app-scoped provider credentials and currently available MCP tools.
- b6ffae6: Keep What's new available in the legacy settings fallback.
- 8853f61: Recheck submission gates after asynchronous preparation, dismiss context pickers when their source is disabled, and cancel stale skill requests. Preserve same-named uploads as separate attachments, keep mention panels within resized viewports, and honor RTL navigation and long labels in context menus.

  Share full-mode default actions across the + and @ launchers without losing uploads, image-picker handoff, scheduled tasks, automations, opt-in extensions, integration setup, skill creation/import, or terminal controls. Host actions override matching default IDs; lighter modes do not mount full-mode resource hooks. Keep skill review/save/cancel on the existing resource adapter, with duplicate-save protection and stale-request cleanup.

  Route special-mode submissions through the normal host acceptance lifecycle, passing mode instructions separately as `composerModeContext` so hosts can revalidate captured integration context before dispatch. Retain the draft, mode, and attachments when preparation or submission fails.

  Keep context actions reachable when a composer sits near the viewport top: use available space below the frame when the above-frame panel is too short, and recalculate placement as the visible viewport changes for mobile keyboards or zoom.

- Updated dependencies [8853f61]
- Updated dependencies [8853f61]
- Updated dependencies [8853f61]
- Updated dependencies [8853f61]
- Updated dependencies
- Updated dependencies [8853f61]
- Updated dependencies [afbee14]
- Updated dependencies [8853f61]
  - @agent-native/agentkit@0.198.0

## 0.23.1

### Patch Changes

- f2e8ffe: Center empty chat composers correctly and make send buttons circular across shared chat surfaces.
- 023ee9b: Keep home chat visible while provider readiness is checked.
- 47985fe: Show a busy state while the composer checks AI readiness before submitting.
- Release all public npm packages with a patch version bump.
- fa62fdf: Improve provider setup controls, status retry backoff, and suggestion contrast.

## 0.23.0

### Minor Changes

- a20f0b4: Move the toolkit's Button, Switch, Select, and Input to shadcn new-york-v4 sizing. Buttons are 36px by default and 32px at `sm`, with new `xs`, `icon-xs`, `icon-sm`, and `icon-lg` sizes. `outline` is now the v4 bordered outline (`border bg-background shadow-xs`, with `bg-input/30` in dark mode) instead of an accent fill, and a new `outline-destructive` variant (outline with red text) marks destructive row actions; it maps to the design-system `danger` intent with `outline` emphasis. Switch is 32x18 with a `size` prop (`sm` is 24x14), SelectTrigger and Input take `size="sm" | "default"` (32px or 36px), Toggle is 36px (`sm` 32px), and TabsList is 36px. Alert sets `text-sm` on the root, so titles are 14px, and AlertDescription uses relaxed leading. Adds the shadcn `InputGroup` (`InputGroupAddon`, `InputGroupInput`, `InputGroupButton`, `InputGroupText`, `InputGroupTextarea`) for fields with icons or inline actions. Dispatch's local Button, Switch, Input, Tabs, Toggle, and AlertDialog now re-export the toolkit's, so its tabs and toggles follow the same heights and its confirm dialogs stack above toolkit dialogs. The Dispatch app search matches the 32px toolbar buttons beside it. Settings row, retry, and group-heading buttons use `outline` instead of `secondary`; dialog Cancel buttons stay `secondary`.

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.22.3

### Patch Changes

- 880740b: Match attached Connect AI card spacing and stacking across chat surfaces.
- 55c9666: Support host-owned inline recipient atoms, exact mention aliases, selection restoration, and IME-safe keyboard handling in the shared prompt composer.
- 55c9666: Let hosts style the shared composer for non-agent prompts: a stacked `@` menu density with larger avatars, `insertTextAtCursor` on the composer handle, a `requireAgentEngine` opt-out so a missing API key never blocks a human comment, data attributes on inline mention pills, filtering of host-supplied `@` items by the typed query so Enter picks the matching item, and an `@` inserted through `insertTextAtCursor` (an @ toolbar button) now opens the mention menu.
- Release all public npm packages with a patch version bump.

## 0.22.2

### Patch Changes

- d462819: Move framework chat surfaces to AgentKit while preserving chat history, recovery, context, attachments, model selection, runs, and message actions. This removes the old assistant-ui transcript and stream owners, the `AssistantChat.createAdapter` prop, the public `AssistantMessageActionBar` export, and the adapter APIs `createAgentChatAdapter`, `createCodeAgentChatAdapter`, `createAgentChatRuntimeAdapter`, `codeAgentTranscriptEventsToContent`, and `codeAgentTranscriptHasPendingApproval`, plus their adapter-only options and event types. Use AgentKit `runtime` or `createTransport` for custom chat implementations.
- 797b3e2: Allow editors to keep the latest local intent for overlapping changes, merge independent server edits, and persist local collaborative undo and redo.
- e76947b: Return safe, source-specific Figma errors and preserve composer feedback for failed context operations.
- Release all public npm packages with a patch version bump.
- adc7497: Anchor storage setup to upload controls and keep it hidden until an upload is requested.
- 797b3e2: Let collaborative editors observe remote document changes separately from local edits and save acknowledgements.
- ed3801e: Remove nonessential source comments.
- e7b6fcc: Share a joined quick-copy control, People/Agents tabs, and agent destinations between Content and Clips.
- e76947b: Close composer context pickers when the composer becomes disabled.
- 2397f94: Center shared prompt-home content and list composer context options without menu search fields.

## 0.22.1

### Patch Changes

- 7e8a10a: Expose setup guidance when chat and uploads require configured providers.
- Release all public npm packages with a patch version bump.

## 0.22.0

### Minor Changes

- dbb10d5: Remove the split auth marketing UI and route app entry pages through the shared sign-in flow.
- 39a89d0: Allow localized search placeholders for composer context categories and reuse the standard upload label for the first context-menu action.
- 39a89d0: Add connected cascading composer context menus with declarative search, list, link, loading, error, retry, and pagination behavior, plus persistent footer actions for existing links or modal workflows. Apps register authorized data loaders or local choices instead of rebuilding picker views. Allow host file-staging adapters through PromptComposer and AgentKitComposer while preserving shared upload controls and attachment chips, with an opt-out from ordinary text-file inlining when the host already extracts those files. Document scope resets and source-version refreshes, with localized defaults in every supported locale.
- 39a89d0: Add opt-in hierarchical composer context menus, attachment status and recovery controls, bounded immutable context snapshots, and a shared quick-start submission handle. AgentKit awaits a beforeSend hook and carries the same context metadata through immediate and queued submissions. Composer drafts, files, and context can be staged before provider setup while submission remains gated; hosts can use `submissionDisabled` without disabling staging.
- 39a89d0: Add declarative context dialogs for URL attachment and paginated multi-selection, with validation, cancellation, batch callbacks, and localized shared controls. Expose the additive picker configuration through AgentKit while preserving existing submenu pickers.

  Add read-only website composer source requests and the server-side readComposerWebsiteSource helper. Website references retain bounded extraction status, warnings, rendering provenance, and explicit truncation, while failed extraction remains an error.

- 39a89d0: Add shared prompt-home layout, controlled template/recent library tabs, and template cards with semantic design-system controls, native link slots, and explicit loading, empty, and error states. Include home geometry in Toolkit styles and the app-shell ejection unit, with localized component documentation.
- 39a89d0: Add a shared semantic template preview dialog with an inset viewport size, responsive thumbnail rail, keyboard selection, explicit loading/error/empty states, and app-owned rendered content. Align template menus beside captions, reveal them on hover or keyboard focus while keeping them visible on touch devices, and preserve direct primary activation and consistent card dimensions.

### Patch Changes

- 39a89d0: Preserve staged composer context when submitting through composer modes.
- Release all public npm packages with a patch version bump.

## 0.21.3

### Patch Changes

- Release all public npm packages with a patch version bump.
- 6ff4d47: Keep the shared agent chat composer visible above mobile keyboards.

## 0.21.2

### Patch Changes

- Release all public npm packages with a patch version bump.
- 2ba6541: Link Custom keys to API settings and keep the composer surface opaque.

## 0.21.1

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.21.0

### Minor Changes

- 21fdd86: Add the shared serializable icon contract and reusable resource icon picker.

### Patch Changes

- 21fdd86: Allow the resource icon picker to open from a persistent anchor outside a closing menu.
- 4917d34: Refresh the Builder model catalog and display current versions in the chat picker.
- Release all public npm packages with a patch version bump.
- ac01083: Align PDF attachment limits with their serialized message budget.
- 185e25d: Move the auth page Learn more link beside the marketing copy and show a GitHub icon on the open-source project link.

## 0.20.9

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.20.8

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.20.7

### Patch Changes

- 2427195: Add Claude Opus 5.5 and GPT-6 Sol/Luna to direct API model selection.
- d43305d: Allow editors to keep the latest local intent for overlapping changes while still merging independent server edits.
- Release all public npm packages with a patch version bump.

## 0.20.6

### Patch Changes

- Release all public npm packages with a patch version bump.
- e973e00: Move the auth form to the top of the page on small screens and hide the learn-more link there.

## 0.20.5

### Patch Changes

- 58b0779: Expand the shared font picker with curated Google Fonts.
- 3ecc476: Preserve Alt/Option modifier metadata through design scrub gestures for mirrored padding edits.
- Release all public npm packages with a patch version bump.
- 15ec2fb: Keep chat lifecycle state and queue rows clear of stale UI overlap, and reserve space for the share dialog close control.

## 0.20.4

### Patch Changes

- 5ede9f7: Keep editor recovery bases stable and combine non-overlapping concurrent edits before asking the user to recover a draft.
  Keep optional Node SQLite cache code from breaking Cloudflare Pages bundles.
- Release all public npm packages with a patch version bump.
- ffafd84: Keep tall dialog content inside the viewport with internal vertical scrolling.
- 424d0cd: Add `sortFontFamilyOptions` to alphabetize font family picker options (keeping "Inherit" pinned first), and use it in the Design and Slides typography font pickers.

## 0.20.3

### Patch Changes

- 901376b: Keep composer controls balanced, keep popovers within the viewport, and prevent first-run prompts from racing model authentication.
- b35949b: Distinguish acknowledged editor saves from external revisions during concurrent document reconciliation.
- 116c315: Keep embedded Design editor agent chat aligned with the shared sidebar and use concise OpenAI model labels.
- Release all public npm packages with a patch version bump.

## 0.20.2

### Patch Changes

- Release all public npm packages with a patch version bump.
- c9cb7de: Remove retired Macros app references from dispatch and toolkit surfaces.

## 0.20.1

### Patch Changes

- 9f08f5d: Fix "Connect Builder.io" doing nothing when it is clicked before the first Builder status read lands. `BuilderConnectPopover` rendered an ordinary enabled-looking trigger for the whole duration of that read, then discarded any click that arrived during it — on a cold serverless instance that window is seconds long, which is exactly when a brand-new signup reaches the Connect AI step. The trigger now holds the intent, marks itself `aria-busy`, and opens the provisioning consent choice as soon as the capability resolves. It never replays the intent into `flow.start()`, because that reaches `window.open` and browsers only permit it inside the click that asked for it; when the resolved capability has no consent choice to show, the intent is released and the now-resolved trigger answers the next click synchronously.

  `useBuilderConnectFlow` also exposes `statusReadSettledCount`, which increments whenever a status read settles regardless of outcome. `statusResolved` alone cannot bound a caller waiting on a read: a second failure leaves it `false` with no observable change, so a queued click keyed on it would wait forever. `retry()` now returns whether a read actually started, so a caller cannot wait on a disabled flow that will never read. The composer runtime adapter contract (`ComposerBuilderConnectFlow`) declares `retry` alongside it, so a non-core runtime can supply it and get the same behavior in `TiptapComposer`.

- cd40555: Give the sidebar chat rail's "more chats" control a disclosure chevron that
  flips with its state instead of the `IconDots` glyph the chat rows above it
  already use for their overflow menus. Hosts are free to pass the same label for
  both disclosure states — Brain, Assets, Factory, Plan, and Dispatch all pass a
  plain "Chats" — so the glyph was the only part of the control that could report
  state, and it never moved. Pressing it did expand the rail, but the button
  looked like a menu trigger that had silently failed.
- 1f43d89: Let apps opt into persistent sidebar scroll controls and edge cues.
- 25dc407: Unmount dismissed tooltips immediately so an exiting tooltip cannot consume Escape before the overlay beneath it handles the key.
- e32e1d5: Show on filter and sort triggers when the list they control is narrowed, via the new `FilterTriggerIndicator` primitive.
- Release all public npm packages with a patch version bump.
- 657bba1: Reserve a minimum gap between a menu item's label and its shortcut hint in `ContextMenuShortcut`, `DropdownMenuShortcut`, and `MenubarShortcut`. Previously the shortcut relied solely on an auto margin to push itself to the right edge, which collapses to zero when the menu's width is sized to fit its own widest row (e.g. "Send backward ⌘↓" in the Slides layer-order context menu), crowding the label and shortcut together.
- 25dc407: Improve visual numeric fields with parentheses, powers, opt-in per-target mixed-value math, and Option-drag scrubbing. Keep shared fields focused after Enter by default, with opt-in canvas focus return for Design inspector fields. Add optional text-value commits for unit-aware fields and an opt-in searchable font-family picker.
- 6ba23d3: Show a tooltip on every icon in the collapsed app sidebar rail. Sidebar link components now forward refs and unknown props, so the tooltip triggers around nav links, nav groups, and the brand mark actually attach, and the compact org switcher uses the shared tooltip instead of a native `title`.

## 0.20.0

### Minor Changes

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
- 210c7d0: Add shared composer and clipboard primitives for a composable PromptBar, agent-authored next
  actions, a recessed message queue, contextual tool and slash discovery, voice
  controls, compact assistant actions, stable focus, accessible multiline input,
  and semantic elevation that remains correct across light and dark surfaces.

### Patch Changes

- 743039f: Clear a submitted prompt composer's persisted localStorage draft even when the host closes or unmounts the composer before the submit promise resolves, so an abandoned draft no longer resurfaces on the next mount. Also guard against a late-resolving submit from an unmounted composer clearing a newer draft that a fresh instance persisted under the same scope in the meantime.
- bd3e96e: Show a connection label instead of an unavailable model in the composer.
- b83d472: Clarify the difference between live voice chat and message dictation.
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

- 97564cd: Add reusable AppSidebar in toolkit and core, support top-left configurable alpha badges, and update app layouts to match the new sidebar design.
- 64e6346: Keep collaborative editors from briefly reverting edits received from another editor while SQL catches up, or indefinitely postponing accepted external content during presence updates.

  Advance the edit baseline when peer-delivered content already matches an accepted snapshot, preventing false conflicts on subsequent edits.

  Preserve subsequent local edits when an accepted replacement arrives through live sync before its saved revision, without treating identical shared changes as conflicts.

  Receive collab-backed canonical revisions through fresh Yjs sync receipts instead of inserting the same accepted text again from SQL. Preserve local edits and the confirmed merge base across delayed or failed delivery.

- 64e6346: Keep local rich-text changes from being rolled back while a controlled editor toolbar returns focus to the document.
- a30a54d: Undo and redo hotkeys now work right after committing a value in a numeric scrub field, which keeps focus after Enter.
- 587297c: Use GPT-Live as the default realtime voice transport with delegated app tools.
- Release all public npm packages with a patch version bump.
- 7a9238c: Support `.eml` chat attachments and present upload errors in a compact, dismissible banner.
- ccad889: Add an `unstyled` mode to `SharedRichEditor` so hosts can edit text in place without the shared prose typography or wrapper box.

## 0.19.7

### Patch Changes

- 35eb1e6: Align dropdown submenu trigger icon spacing with menu items (`gap-2`).
- 4676e71: Show popular OpenRouter models in the chat picker and preserve custom selections.
- Release all public npm packages with a patch version bump.

## 0.19.6

### Patch Changes

- e8b291e: Use the shared mouse-reactive wave animation as the branded auth background across all templates.
- 4915b82: Style Tiptap collaboration carets and labels so remote presence indicators stay compact and non-disruptive.
- Release all public npm packages with a patch version bump.
- 3bde94f: Reduce avatar border and presence-ring weight across shared app surfaces.

For the full list of releases, see the [changelog archive](./changelog/archive/CHANGELOG.md).
