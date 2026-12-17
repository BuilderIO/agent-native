export const DESIGN_STEERING_SKILL_NAME = "design-steering";

// The first ~500 chars carry the steering: Codex weighs the start of server
// instructions most and Claude Code truncates them at 4,096 chars. The rest is
// the original guidance, kept as written.
export const DESIGN_MCP_INSTRUCTIONS =
  `Design defaults (override any): plan new inline screens with start-design-task and a brief naming the audience, the job, a one-line visual idea, which brand or tokens to follow and any references. 8px grid. View every screenshot and fix problems before finishing. Say "untested" for interactions nothing exercised. Guide: skill://${DESIGN_STEERING_SKILL_NAME}/SKILL.md (read as a resource if no skills).\n\n` +
  "Infer visualIntent from the brief and use the returned style where the user leaves choices open. Use get-design-style only to refine parameters. Inspect saved screens with take-design-screenshot where available. Resolve a named template or prior design first with list-design-templates / list-designs; copy with create-design-from-template, then adapt with edit-design — never regenerate a copied screen with generate-design. For new-design exploration use create-design then present-design-variants (2-5 variants) and surface the returned open link; do not navigate. Hand-off goes through export-png for a screen image or export-coding-handoff for code. The coding handoff requires approval because its raw and ZIP URLs grant bearer access for seven days. Persist early: create or update the design and its files as soon as a coherent candidate exists. " +
  "Read back the saved file after every visual mutation. For a running localhost app, use open-visual-edit and keep each route/state/viewport as its own URL-backed screen. FULL APP DESIGNS: when the open design has a fusionApp (its screens are a live Builder branch container), the app code lives in that branch. Make every app code change (styles, components, copy in source, data, routes) by calling send-builder-message with the designId and a precise prompt; it delegates to Builder on that branch, streams its work into this chat, and returns when the change is done and the screens reload. When the canvas reports a Builder app is up and waiting for its build prompt, call send-builder-message with the designId and firstPrompt: true. Use apply-builder-edits only for edits already queued from the canvas (queue-builder-edit); one delegation per request, then report what changed. Never answer an app code change on a Builder app design by asking the user to connect Builder or to copy a prompt. On a Builder app design, pending live visual edits (text, styles, hidden or layer state) are app code changes too: call get-visual-edit-pending, then pass its prompt to send-builder-message with visualEditRevision set to that revision; send-builder-message clears the handoff when Builder finishes. Never route them through the localhost source tools or write consent, which only exist for connected localhost apps. Canvas annotations (strokes and notes from Annotate) on a Builder app design are the user describing changes to the app: work out what each mark points at and asks for, and delegate that change with send-builder-message. The annotation strokes are not part of the app or the design, so never try to edit or delete them. Update a selected screen with update-screen-source, and use add-localhost-screens for additional canvas frames. KEY VISUAL HANDOFF: after the user edits a live screen, call get-visual-edit-pending with the visual-edit designId before asking for copy/paste. It returns the latest source prompt and revision even when the Design tab is closed; apply that prompt to the connected app, then call acknowledge-visual-edit-pending with the same designId and revision only after the source change is verified, and call get-visual-edit-pending again to confirm it cleared. Never acknowledge a handoff you did not apply. To discard the handoff, call clear-edits with the exact revision and publisherId, and pass its tweakSelectionsRevision as expectedTweakSelectionsRevision; it stops if another collaborator has since changed the tweak selection revision. The page-local get-visual-edit-prompt tool is an equivalent fallback only for browser-capable hosts.";

const STEERING_SKILL_MD = `---
name: ${DESIGN_STEERING_SKILL_NAME}
description: >-
  Defaults for designing with Agent-Native Design over MCP: how to plan with
  start-design-task, write a brief, avoid generic
  AI-looking output, review screenshots, and run Diverge. Use before creating or
  restyling a screen. The user can override any rule.
metadata:
  visibility: exported
---

# Design steering

These are defaults, not constraints. If the user asks for something different, or supplies brand tokens, a reference or exact copy, follow them and skip the matching rule.

## 1. Plan once

For a new inline screen, call \`start-design-task\` before writing anything. Skip it for routine edits, template copies, questions and preview-only requests.

- \`task\`: \`new\` for one direction, \`variation\` for requested alternatives, \`reference\` to reproduce a supplied layout.
- \`direction\`: the audience's job plus one concrete, subject-specific visual decision. Not "clean and modern".
- \`outline\`: one entry per screen, section or state.
- \`guides\`: only the relevant ones.
- \`visualIntent\`: infer layout and tone from the brief. Pass \`styleId\` only if the user names a preset.

Apply the returned style and tokens across related screens wherever the brief leaves choices open. The plan creates nothing; it is guidance.

### Brief checklist

Before building, settle (silently, or ask one targeted question if a missing choice would change the result):

1. The job this surface does and who it is for.
2. One-sentence visual thesis.
3. Token source: the user's tokens or brand guide first, then the returned style.
4. Exact copy, data, dimensions, references and anything that must stay untouched.

Visual authority order: the user's current request and brand constraints, then the design's own \`:root\` tokens, then the returned style, then generic defaults. A banned default below stops being banned the moment the user's material uses it.

## 2. Build

1. Create a project with \`create-design\` only if none exists.
2. Save the screen with \`generate-design\`, then refine it with \`edit-design\`, reading the file back after each mutation.
3. For several distinct screens, reserve them with \`generate-screens\` first and keep the returned filenames.

Write semantic HTML with CSS custom properties, editable text and real content. Every color, font and radius references a \`:root\` variable; no hex literals in markup.

See [references/quality.md](references/quality.md) for anti-slop lists and layout rules.

## 3. Review before finishing

1. Call \`take-design-screenshot\` for each screen and viewport you built (desktop and mobile for responsive UI; the exact size for fixed artwork).
2. Look at every image. Check hierarchy, overflow, contrast, spacing, and that requested content is all present.
3. Fix confirmed problems with \`edit-design\` and re-screenshot the same viewport.
4. Click through the primary links and buttons. Controls that look interactive must work; otherwise render them as plain content.
5. Report plainly what you verified and what you could not. Never claim an interaction or size you did not test.

## 4. Diverge (only when the user wants something unexpected)

Pass \`experiment: true\` to \`start-design-task\` when the user asks for bold, surprising or exploratory work. Then follow [references/diverge.md](references/diverge.md).

## 5. Alternatives and handoff

For requested alternatives use \`present-design-variants\` with 2-5 structurally distinct, complete documents, wait for the choice, then edit the chosen file. Do not regenerate the set after a pick. Hand off with \`export-png\` or \`export-coding-handoff\`.
`;

const QUALITY_MD = `# Quality defaults

Fallback heuristics for prompts that leave the look open. Supplied tokens, references and brand constraints win. Each "don't" has a "do".

## Anti-slop

- **Fonts.** Don't default to Inter, Roboto, Arial, Open Sans or system-ui. Do pick a distinctive pairing matched to the aesthetic: an editorial serif, a grotesk display with a mono, or one variable font pushed across weight extremes.
- **Color.** Don't use the indigo/violet palette, a purple gradient on white, or all default grays. Do anchor on one non-default family (clay and terracotta, ink and bone with mustard, charcoal and lime, oxblood and cream, navy and copper, warm paper over pure white) with one decisive accent used for hierarchy, not decoration.
- **Layout.** Don't ship a centered hero with one CTA over three icon cards, rounded-everything, faint 0.1-opacity shadows, blanket glassmorphism, or a badge above the headline. Do use asymmetric 60/40 or 70/30 splits, uneven visual weight, one clear focal point and flat confident surfaces.
- **Background.** Don't use a single flat fill. Do layer gradients, a geometric pattern, grain or a texture that fits the theme.
- **Copy.** Don't write lorem ipsum or filler ("empower", "seamless", "leverage", "revolutionize"). Do write realistic domain content in a specific voice.

Even "creative" picks converge (the same grotesk, teal accent, blinking dot). Vary across designs you had to invent, but never vary away from tokens the user supplied.

## Layout rules

- Spacing on an 8px grid: padding, margins and gaps in multiples of 4 or 8.
- Every px length is a whole number (position, size, padding, gap, radius, font size).
- Group with spacing: gaps inside a card or cluster visibly smaller than gaps between groups.
- One section padding value repeated for every top-level section (about 96-128px desktop, 48-64px mobile).
- Body text at least 16px, labels at least 12px. Adjacent type steps at least 1.25x apart; a display line at least 3x body. Line height 1.05-1.15 display, 1.5-1.7 body; body measure 60-75ch.
- WCAG contrast: 4.5:1 normal text, 3:1 large text. Check muted text on card surfaces and accent used as text, not just text on the page.
- Intrinsic responsive layout (wrap, min/max sizes, auto-fit grids). Nothing breaks under 640px. Responsive by default unless exact pixel sizes are given; fixed artwork (ads, posters) uses one exact canvas.
- Keep the element tree shallow, about three or four levels per section. One flex or grid container per visual group; no wrapper with a single child and no layout of its own.

## Direction, in four layers

Decide before writing HTML: context (audience and the one job), structure (a named topology such as sidebar shell, bento, editorial column, split screen), aesthetic (a named movement, with a different pairing per variant), and stack (mobile-first, tokens for light and dark). Push extremes over safe middles: weight contrast, 3x type jumps, one dominant color with a sharp accent.

Principles: color creates hierarchy, density over decoration, earn every animation, commit to one point of view.

## When the user attaches a reference screenshot

Treat it as a layout spec: same regions, navigation pattern, hierarchy, density and component grammar. Name what you see before building so a misread is caught early, and say where you deviate. If you cannot see the image this turn, ask for a re-attach instead of designing from text alone.
`;

const DIVERGE_MD = `# Diverge

Use when the user wants an unexpected result, or when \`start-design-task\` returned \`experiment: true\`. These are defaults; the brief's hard constraints always win.

1. Set aside the obvious first idea. Privately invent three proposals with radically different silhouettes, organizing principles and ways of using the subject. Keep them internal unless variants were requested.
2. Break one assumption the category takes for granted. In one proposal let the content become the control. In another borrow a mechanism from a distant field. In the third push a defining proportion or gesture to an absurd but usable extreme. Changing finishes, rearranging familiar parts or adding a mascot is too small a move.
3. Choose the most surprising proposal that fully works. It should be unmistakable across a room and invite action. When combining influences, let the stranger one invent the behavior and physical form, and give the quieter one a precise supporting job. Do not average two familiar styles into a bland look.
4. Put the invention, the first gesture and its consequence in the \`direction\` you give \`start-design-task\`, and show two states of the idea in the \`outline\`. Let the returned style support your idea; replace any part of it that pulls you back toward the obvious solution.
5. Build the signature feature for real with editable HTML, CSS and SVG. Tie movement and feedback to actual state. Make one beautifully crafted detail reward a second look, and keep the rest simple.
6. Thumbnail test: cover the labels. If it still looks like the conventional version, redesign the structure before delivery.
7. Keep the brief's hard constraints, data, references and scope. Verify keyboard access, reduced motion, legibility and the complete interaction at the requested sizes.
`;

export const DESIGN_STEERING_SKILL = {
  name: DESIGN_STEERING_SKILL_NAME,
  skillMd: STEERING_SKILL_MD,
  references: {
    "references/quality.md": QUALITY_MD,
    "references/diverge.md": DIVERGE_MD,
  },
};
