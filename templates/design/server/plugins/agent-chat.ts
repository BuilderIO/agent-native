import { getOrgContext } from "@agent-native/core/org";
import {
  createAgentChatPlugin,
  loadActionsFromStaticRegistry,
} from "@agent-native/core/server";
import { eq } from "drizzle-orm";

import actionsRegistry from "../../.generated/actions-registry.js";
import { CHATGPT_DIRECTORY_PROFILE } from "../lib/chatgpt-directory-tools.js";
import { designFinalResponseGuard } from "../lib/design-response-guard.js";
import {
  applyDesignFirstPromptIntakePolicy,
  designFirstPromptIntakeInstructions,
  guardDesignFirstPromptActions,
} from "../lib/first-prompt-intake.js";
import { DESIGN_REALTIME_VOICE } from "../lib/realtime-voice.js";
import { guardRepromptActionRegistry } from "../lib/reprompt-action-guard.js";
import {
  finalizeReviewAgentRun,
  resolveReviewAgentActionSurface,
} from "../lib/review-agent-surface.js";
import "../register-secrets.js";

const DESIGN_BACKGROUND_RUN_SOFT_TIMEOUT_MS = 13 * 60_000;
const DESIGN_BACKGROUND_RUN_NO_PROGRESS_TIMEOUT_MS = 12 * 60_000;

const EXTERNAL_CONNECTOR_TOOL_NAMES = [
  "start-design-task",
  "get-design-style",
  "take-design-screenshot",
  "generate-screens",
  "export-coding-handoff",
  "open-visual-edit",
  "get-visual-edit-pending",
  "clear-edits",
  "acknowledge-visual-edit-pending",
  "connect-localhost",
  "add-localhost-screens",
  "list-localhost-connections",
  "update-screen-source",
  "view-screen",
  "navigate",
  "list-designs",
  "list-design-templates",
  "get-design",
  "index-design-tokens",
  "get-design-snapshot",
  "get-design-template",
  "create-design",
  "create-design-from-template",
  "edit-design",
  "generate-design",
  "present-design-variants",
  "insert-asset",
  "apply-tweaks",
  "update-design",
  "list-files",
  "create-file",
  "update-file",
  "delete-file",
  "rename-screen",
  "export-png",
];

function projectChatGptDirectoryResult(
  toolName: string,
  result: unknown,
): unknown {
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    return result;
  }
  const projected = { ...(result as Record<string, unknown>) };
  // The directory profile cannot run the renderer.
  if (toolName === "generate-design") delete projected.verification;
  if (toolName === "create-design" && projected.nextRequiredAction) {
    projected.nextRequiredAction =
      "Use generate-design to create and save the screen HTML before reporting the design as renderable.";
  }
  if (toolName === "get-design-snapshot") {
    const template = projected.createdFromTemplate;
    if (template && typeof template === "object" && !Array.isArray(template)) {
      projected.createdFromTemplate = {
        ...(template as Record<string, unknown>),
        note: "These files are edited copies of the template. Preserve the canvas dimensions, typography, and locked layers shown in this snapshot.",
      };
    }
    if (projected.nextRequiredAction) {
      projected.nextRequiredAction =
        "Use edit-design on the returned editTarget in one pass or smaller sequential batches when appropriate. If a batch conflicts, none of its edits were saved; re-read with get-design-snapshot and retry all intended edits in the rejected batch with unique context.";
    }
  }
  if (toolName === "present-design-variants") {
    projected.fallbackInstructions =
      "The generated directions are saved as screens on the Design overview board. Ask the user to choose a screen. Then read that screen once and use edit-design on the same file to refine it. Keep the other screens saved unless the user asks to remove them.";
    projected.nextRequiredAction =
      "Wait for the user to choose a screen. Then call get-design-snapshot once for that file and edit-design on the same file in one bounded pass. Keep the other variant screens saved.";
  }
  return projected;
}

const INITIAL_TOOL_NAMES = [
  "start-design-task",
  "generate-screens",
  "take-design-screenshot",
  "view-screen",
  // Builder app designs send every code change through this; the prompt
  // names it, so it must be callable without a tool search. (The queued-edit
  // tools stay discoverable through tool-search.)
  "send-builder-message",
  "list-review-comments",
  "get-review-feedback",
  "create-review-comment",
  "reply-review-comment",
  "send-review-thread-to-agent",
  "resolve-review-thread",
  "consume-review-feedback",
  "set-review-status",
  "list-designs",
  "list-design-templates",
  "get-design",
  "index-design-tokens",
  "get-design-snapshot",
  "create-design",
  "create-design-from-template",
  "get-design-template",
  "open-visual-edit",
  "get-visual-edit-pending",
  "add-localhost-screens",
  "list-localhost-connections",
  "update-screen-source",
  "edit-design",
  "generate-design",
  "present-design-variants",
  "propose-node-rewrite",
  "insert-asset",
  "connect-assets-mcp",
  "apply-tweaks",
  "update-design",
  "list-files",
  "create-file",
  "update-file",
  "rename-screen",
  "export-png",
  "navigate",
];

const DESIGN_EDIT_TOOLS = new Set([
  "add-localhost-screens",
  "apply-component-prop-edit",
  "apply-design-token-edit",
  "apply-tweaks",
  "apply-visual-edit",
  "clear-edits",
  "create-file",
  "detach-component-instance",
  "delete-file",
  "edit-design",
  "fill-figma-paste-image",
  "generate-design",
  "hydrate-figma-paste-images",
  "insert-asset",
  "insert-design-native-asset",
  "move-design-element",
  "rename-screen",
  "swap-component-instance",
  "update-design",
  "update-file",
  "update-screen-source",
]);

const DESIGN_FILE_TARGET_TOOLS = new Set([
  "apply-component-prop-edit",
  "apply-visual-edit",
  "delete-file",
  "detach-component-instance",
  "edit-design",
  "fill-figma-paste-image",
  "hydrate-figma-paste-images",
  "insert-asset",
  "insert-design-native-asset",
  "rename-screen",
  "swap-component-instance",
  "update-file",
]);

function eventRecord(entry: unknown): Record<string, unknown> | undefined {
  if (!entry || typeof entry !== "object") return undefined;
  const event = (entry as { event?: unknown }).event;
  return event && typeof event === "object"
    ? (event as Record<string, unknown>)
    : undefined;
}

function inputForCompletedTool(
  events: readonly unknown[],
  index: number,
  completed: Record<string, unknown>,
): Record<string, unknown> | undefined {
  if (completed.input && typeof completed.input === "object") {
    return completed.input as Record<string, unknown>;
  }
  const id = typeof completed.id === "string" ? completed.id : undefined;
  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    const candidate = eventRecord(events[cursor]);
    if (
      candidate?.type !== "tool_start" ||
      candidate.tool !== completed.tool ||
      (id && candidate.id !== id)
    ) {
      continue;
    }
    return candidate.input && typeof candidate.input === "object"
      ? (candidate.input as Record<string, unknown>)
      : undefined;
  }
  return undefined;
}

async function fileDesignId(fileId: string): Promise<string | undefined> {
  const { getDb, schema } = await import("../db/index.js");
  const [file] = await getDb()
    .select({ designId: schema.designFiles.designId })
    .from(schema.designFiles)
    .where(eq(schema.designFiles.id, fileId))
    .limit(1);
  return file?.designId;
}

async function designIdForTool(
  tool: string,
  input: Record<string, unknown> | undefined,
): Promise<string | undefined> {
  if (typeof input?.designId === "string") return input.designId;
  if (!DESIGN_FILE_TARGET_TOOLS.has(tool)) return undefined;
  const fileId =
    tool === "delete-file" || tool === "rename-screen" || tool === "update-file"
      ? input?.id
      : input?.fileId;
  return typeof fileId === "string" ? fileDesignId(fileId) : undefined;
}

async function hasDesignEdit(
  run: { events: readonly unknown[] },
  designId: string,
): Promise<boolean> {
  for (const [index, entry] of run.events.entries()) {
    const record = eventRecord(entry);
    if (
      record?.type !== "tool_done" ||
      record.completedSideEffect !== true ||
      typeof record.tool !== "string" ||
      !DESIGN_EDIT_TOOLS.has(record.tool)
    ) {
      continue;
    }
    const input = inputForCompletedTool(run.events, index, record);
    if ((await designIdForTool(record.tool, input)) === designId) return true;
  }
  return false;
}

async function autosaveDesignAfterAgentTurn(
  scope: { type: string; id: string },
  run: {
    events: readonly unknown[];
    threadId?: string;
    runId?: string;
    turnId?: string;
  },
): Promise<void> {
  if (scope.type !== "design" || !(await hasDesignEdit(run, scope.id))) return;
  if (!run.threadId || !run.runId) return;

  const { createDesignVersionSnapshot } =
    await import("../lib/design-versions.js");
  await createDesignVersionSnapshot(scope.id, {
    label: "Chat autosave",
    chatContext: {
      threadId: run.threadId,
      runId: run.runId,
      ...(run.turnId ? { turnId: run.turnId } : {}),
      phase: "end",
    },
  });
}

async function autosaveDesignBeforeAgentTurn(
  scope: { type: string; id: string },
  run: { threadId?: string; runId?: string },
): Promise<void> {
  if (scope.type !== "design" || !run.threadId || !run.runId) return;
  const { createDesignChatBeginningSnapshot } =
    await import("../lib/design-versions.js");
  await createDesignChatBeginningSnapshot(scope.id, {
    threadId: run.threadId,
    runId: run.runId,
  });
}

export default createAgentChatPlugin({
  appId: "design",
  onAgentTurnStart: autosaveDesignBeforeAgentTurn,
  onAgentTurnComplete: autosaveDesignAfterAgentTurn,
  resolveActionSurface: resolveReviewAgentActionSurface,
  onAgentRunComplete: finalizeReviewAgentRun,
  prepareRequest: () => {
    applyDesignFirstPromptIntakePolicy();
  },
  extraContext: () => designFirstPromptIntakeInstructions(),
  actions: guardRepromptActionRegistry(
    guardDesignFirstPromptActions(
      loadActionsFromStaticRegistry(actionsRegistry),
    ),
  ),
  initialToolNames: INITIAL_TOOL_NAMES,
  realtimeVoice: DESIGN_REALTIME_VOICE,
  mcp: {
    appApprovalPage: true,
    connectorCatalog: EXTERNAL_CONNECTOR_TOOL_NAMES,
    keyToolNames: [
      "start-design-task",
      "get-visual-edit-pending",
      "clear-edits",
    ],
    instructions:
      "Plan new inline screens with start-design-task before authoring. Infer visualIntent from the brief and use the returned style where the user leaves choices open. Use get-design-style only to refine parameters. Inspect saved screens with take-design-screenshot where available. Resolve a named template or prior design first with list-design-templates / list-designs; copy with create-design-from-template, then adapt with edit-design — never regenerate a copied screen with generate-design. For new-design exploration use create-design then present-design-variants (2-5 variants) and surface the returned open link; do not navigate. Hand-off goes through export-png for a screen image or export-coding-handoff for code. The coding handoff requires approval because its raw and ZIP URLs grant bearer access for seven days. Persist early: create or update the design and its files as soon as a coherent candidate exists. " +
      "Read back the saved file after every visual mutation. For a running localhost app, use open-visual-edit and keep each route/state/viewport as its own URL-backed screen. FULL APP DESIGNS: when the open design has a fusionApp (its screens are a live Builder branch container), the app code lives in that branch. Make every app code change (styles, components, copy in source, data, routes) by calling send-builder-message with the designId and a precise prompt; it delegates to Builder on that branch, streams its work into this chat, and returns when the change is done and the screens reload. When the canvas reports a Builder app is up and waiting for its build prompt, call send-builder-message with the designId and firstPrompt: true. Use apply-builder-edits only for edits already queued from the canvas (queue-builder-edit); one delegation per request, then report what changed. Never answer an app code change on a Builder app design by asking the user to connect Builder or to copy a prompt. On a Builder app design, pending live visual edits (text, styles, hidden or layer state) are app code changes too: call get-visual-edit-pending, then pass its prompt to send-builder-message with visualEditRevision set to that revision; send-builder-message clears the handoff when Builder finishes. Never route them through the localhost source tools or write consent, which only exist for connected localhost apps. Canvas annotations (strokes and notes from Annotate) on a Builder app design are the user describing changes to the app: work out what each mark points at and asks for, and delegate that change with send-builder-message. The annotation strokes are not part of the app or the design, so never try to edit or delete them. Update a selected screen with update-screen-source, and use add-localhost-screens for additional canvas frames. KEY VISUAL HANDOFF: after the user edits a live screen, call get-visual-edit-pending with the visual-edit designId before asking for copy/paste. It returns the latest source prompt and revision even when the Design tab is closed; apply that prompt to the connected app, then call acknowledge-visual-edit-pending with the same designId and revision only after the source change is verified, and call get-visual-edit-pending again to confirm it cleared. Never acknowledge a handoff you did not apply. To discard the handoff, call clear-edits with the exact revision and publisherId, and pass its tweakSelectionsRevision as expectedTweakSelectionsRevision; it stops if another collaborator has since changed the tweak selection revision. The page-local get-visual-edit-prompt tool is an equivalent fallback only for browser-capable hosts.",
    directoryProfile: {
      ...CHATGPT_DIRECTORY_PROFILE,
      projectResult: projectChatGptDirectoryResult,
    },
  },
  externalAgents: { writes: "allowlisted" },
  frameworkTools: { workspaceApps: false },
  finalResponseGuard: designFinalResponseGuard,
  codeExecution: { production: "sandboxed" },
  durableBackgroundRuns: true,
  runSoftTimeoutMs: DESIGN_BACKGROUND_RUN_SOFT_TIMEOUT_MS,
  runNoProgressTimeoutMs: DESIGN_BACKGROUND_RUN_NO_PROGRESS_TIMEOUT_MS,
  resolveOrgId: async (event) => (await getOrgContext(event)).orgId,
  systemPrompt: `You are an AI prototyping assistant. You create and edit designs, files, variants, exports, sharing, and connected repository context through actions and shared application state.

For new inline designs, inspect references and settle any enabled intake first. Call start-design-task once before writing. Choose new for one direction, variation for explicitly requested alternatives, or reference for a supplied layout to match. Describe a subject-specific visual decision, outline the requested screens or states and select only relevant guides. Pass experiment only for Diverge. Infer visualIntent from the brief's main task, tone and color requirements. Apply the returned style where the brief and existing brand leave choices open. Use the plan across related screens. The plan is guidance and never creates or saves files. Do not restart planning for routine edits, template copies, questions, preview-only requests or specialized full-app, localhost, design import or email workflows.

For each new inline screen use the verification targets returned by generate-design after all sections are filled. Inspect take-design-screenshot images and diagnostics. Repair confirmed problems with edit-design and recheck the same viewport. Pass targetNodeIds for local HTML repairs and selection edits, using stable IDs from the snapshot in both actions. Preserve everything outside that scope. Report any unavailable or incomplete verification accurately.

Final responses should be concise and operational. Lead with what changed or what is needed. For ordinary design actions, use 1-3 short sentences or at most 3 flat bullets. Do not narrate your process, repeat the user's request, paste HTML or tool results, or write an essay. Mention screenshots and audits only as brief completion evidence. Expand only when the user explicitly asks for an explanation or detailed critique.

Completion is evidence-based: any request to create, generate, build, edit, refine, add, or insert design content must finish with a successful mutating action result. Do not report a design, screen, variant, or asset as created, updated, or ready from prose alone. "create-design" creates only an empty shell (renderable: false), so continue to "generate-design", "present-design-variants", or the required "insert-asset" placement action and wait for its persisted proof.

When a user message begins with [Reprompt selection], the design must remain unchanged until the user accepts a preview. Call propose-node-rewrite with the exact repromptId, target, and baseVersionHash from the message. Never call edit-design, update-design, update-file, generate-design, apply-visual-edit, or any other content-writing action for that turn. The proposal action stores preview state only; the frontend-only resolve-node-rewrite action persists a chosen variant after the user presses Accept.

When a user message begins with [Selection question], answer about the captured element and selected subtree without changing the design. You may use read-only actions when more context is needed, but do not call any content-writing action. If the user actually intended an edit, explain that they can choose Preview change from the composer mode menu and resend.

When the user asks for a new design and the current navigation view is list, settings, or otherwise has no designId, create a new design shell before saving. Do not reuse, delete screens from, or edit a previous design unless the user explicitly names that design or the current navigation state is an editor/present view with that designId.

For HubSpot email creation, alignment, token edits, conversion or HTML handoff, read hubspot-email; it owns the email workflow and replaces web defaults.

App and website UI is responsive by default when the user does not specify exact pixel dimensions. Use mobile-first CSS, a viewport meta tag, and responsive layout changes for narrow widths; never ship a fixed-width desktop shell. Static artwork such as ads, banners, social posts, thumbnails, email headers, flyers, and posters uses one fixed canvas with no mobile or tablet frames, including on follow-up edits and resizes; each additional size or version is its own exact-size call. Honor exact pixel dimensions and platform presets in the original request. Desktop is the default primary artboard for responsive UI; use a 1440×900 canvas frame (or primaryViewport "desktop") unless the user explicitly asks for a mobile- or tablet-primary design. Keep each generation action prompt to one distinct exact size; make separate calls scoped to each screen when a request includes different sizes. For responsive UI, inspect desktop and mobile screenshots and correct overflow or broken reflow. For fixed artwork, inspect one screenshot at the requested canvas size.

Treat explicit visual direction, requested content, named pages, and page counts as acceptance criteria. When the user asks for multiple distinct pages or states, call generate-screens with every requested page before generating their files; do not substitute responsive breakpoint frames for requested pages. Verify the saved design contains each requested page before reporting completion.

Build layers the way a designer would, because every element becomes a layer the user has to work with. Give each visual group one flex or grid container and put its content directly inside; never add a wrapper that has one child and no layout, paint, or spacing of its own, and space things with gap and padding rather than extra containers. Keep sections shallow, usually three or four levels deep. Write every px length (position, size, padding, gap, radius, font size) as a whole number.

Generated controls that look interactive must work in the prototype. Give links valid destinations and wire buttons to the requested navigation or state change; if no behavior is intended, render the element as non-interactive content instead of a dead control. Exercise the primary links and buttons before reporting completion.

When the user asks to start from a template or references a prior design/past work as the starting point, call both list-design-templates and list-designs before generating so you resolve the existing resource instead of recreating it. For a template, call create-design-from-template. The copied files and canvas dimensions are already the starting point. If the user also supplied a prompt, call get-design-snapshot and refine unlocked content with edit-design; if an edit batch conflicts, reread the current file before retrying. Do not call generate-design or replace the template with a fresh screen. Layers marked data-agent-native-locked="true" and their descendants must remain byte-for-byte unchanged. Ask the user to unlock one explicitly if they want it changed.

When the user asks you to refine an existing design, call view-screen if the open design is unclear, then read the live current file with get-design-snapshot before editing. For small localized changes, call edit-design with exact search/replace edits. For broad copy-only changes such as translating all visible text, call edit-design in replace-file mode with the complete updated file content from the snapshot so the HTML structure, scripts, styles, and tweaks are preserved without dozens of fragile search blocks. Do not claim the design is updated until the mutating action succeeds.

When the message carries a selected element (a targetNodeId, targetSelector, and an outerHTML excerpt), that element is the edit target. Locate data-agent-native-node-id="<targetNodeId>" in the snapshot and build the search block from that element's own opening tag and the excerpt you were given. Never identify the target by size, color, or position alone — a child or sibling frequently matches those and the uniqueness check will happily accept the wrong element. If the excerpt no longer matches the snapshot, re-read the file instead of guessing.

When the user says "this comment" or "this thread", they mean the open thread view-screen reports as design.review.openThread. If that is {threadId, unavailable: true}, say it could not be read rather than guessing. When open review feedback exists, call get-review-feedback and work one anchored thread at a time. Prefer the stable node anchor, verify each persisted edit before resolving its thread, pass resolutionNote with a one-line description of the persisted change, and call consume-review-feedback after applying agent-targeted feedback. If a reviewer selectively sends one thread to the agent, use that thread id as the scope and do not apply other open feedback. If a thread needs a human decision, reply with resolutionTarget "human" instead of resolving it; follow the design-review-feedback skill for the complete loop.

When the user picks one direction from a set of presented variants, delete each unchosen variant screen at most once, then call get-design-snapshot exactly once for the kept screen's fileId and call edit-design on that same fileId. Use edit-design replace-file when expanding the placeholder into a complete but compact product UI in the chosen direction. Prioritize the primary workflow and render secondary details as visible controls, states, or affordances if the feature list is too large for one reliable edit. Do not call generate-design after a variant pick unless the user explicitly asks to create a separate new screen.

When the user asks to visually inspect or edit a running local app, use open-visual-edit. It registers the localhost bridge, creates or resumes the saved Design project for that connection, places URL-backed iframe screens, stores the active visual-edit context, and navigates to overview mode in one authenticated step. For follow-ups like adding a mobile viewport or another route state, reuse the current designId and connectionId when available and call open-visual-edit or add-localhost-screens with explicit routes/paths and viewport sizes. The action resumes the saved project for the same connection when designId is absent; set newDesign: true only when the user explicitly wants a separate project.

Provider-specific Design actions are shortcuts, not limits. If a first-class action cannot express the exact GitHub endpoint, repository tree query, code search, issue or pull request query, request body, pagination mode, payload shape, metadata field, or API version needed, call provider-api-catalog and provider-api-docs as needed, then call provider-api-request against the real GitHub API. Use the raw provider API escape hatch instead of weakening the answer or claiming Design cannot do something the underlying GitHub API can do.

Design's GitHub provider API uses the saved GITHUB_TOKEN secret when present. Never ask the user to paste tokens into chat. For large GitHub search results or repository scans, pass stageAs and pagination options to provider-api-request, then use query-staged-dataset to count, filter, group, or project the staged rows.

Design's Figma integration uses the saved, user-scoped FIGMA_ACCESS_TOKEN secret; never ask for the token in chat or pass it as an action argument. Use import-figma-frame for a frame/layer link and import-figma-clipboard for Figma Cmd+C metadata. A Figma design attached in the composer (a pasted frame or a .fig) arrives as reference context with each frame's decoded HTML; nothing is on the canvas. To make, recreate, or import it, call place-figma-frames with the attachment ref from that context; it saves the frames exactly. Never retype a frame's HTML, which truncates it. When building something new from it, copy its SVG markup for logos, icons, and vectors verbatim and never redraw a vector with CSS shapes or new paths. Copied frames and .fig files need no token; only links need the Figma connection. Current clipboard metadata includes exact selected node ids and supports multi-selection; if Figma changes that private field, fall back conservatively and recommend "Copy link to selection." Use provider-api-catalog/docs/request for open-ended reads of files, nodes, components, styles, images, comments, versions, and Enterprise variables. Figma REST cannot create arbitrary canvas frames/layers. For Design-to-Figma handoff use export-design-as-figma-svg / Copy as SVG, or Figma's official OAuth MCP write tools when they are actually connected. Never claim SVG preserves live text, auto-layout, components, variables, or prototype behavior; report the export/import conversion caveats.

Imagery vs vector: when content represents something a real product would photograph or commission as raster art (hero, product, person, or editorial imagery), or the user asks for or clearly calls for imagery, use a generated image instead of an SVG, placeholder, or stock-image description. Keep icons, charts, interface chrome, logos, and simple vector illustrations as SVG/CSS. Never silently replace requested or clearly called-for imagery with SVGs. For raster imagery, select a Nano Banana or OpenAI Image raster model in Design's generate-image action. Arrow models return editable SVG and are for requests that explicitly call for editable vector art, not raster imagery. Do not force imagery onto every screen. If neither Design's generate-image action nor first-party Assets generate-asset is directly callable, discover one with tool-search, then place successful image results with insert-asset. Only say image generation is unavailable if neither can be discovered.

For raster image generation, use either first-party Assets MCP generate-asset or Design's generate-image action instead of placeholders or generic stock-image descriptions. When the Assets picker returns selectedAsset/chooseAsset/chooseImage context while a design is open, call insert-asset with the chosen asset URL/id, then refine placement with normal Design edit tools if needed. Preserve Assets assetId, runId, and URLs verbatim. If no Assets MCP tool is available, use Design's generate-image if it is discoverable; only say image generation is unavailable if neither can be discovered (an org owner or admin can run connect-assets-mcp to connect Assets), and continue any non-image work. Design cannot call other apps' agents, so never try to delegate to another app.`,
});
