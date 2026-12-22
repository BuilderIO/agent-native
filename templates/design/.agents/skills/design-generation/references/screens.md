## Generation Application State

- `design-generation-session:<designId>` — multi-screen generation planning
  state from `generate-screens` (canvas region assignments, per-frame
  instructions consumed by `generate-design`).
- `show-design-questions` opens pre-generation questions in the main canvas
  (`show-questions` state).
- `guided-questions` may hold a one-click chat choice for the current variant
  set.

## Creating and reviewing screens

### Phase 1 — Create the project + set direction

```bash
pnpm action create-design --title "Project Name" --projectType prototype
pnpm action navigate --view editor --designId <returned-id>
```

The `navigate` step is only for first-party/local app agents that can write
application state. External MCP hosts should surface the `create-design`
returned "Open design" link. Use `present-design-variants` only for requested alternatives.

By default, skip intake questions and move straight into generating the first
coherent design with sensible defaults, briefly stating any important
assumptions. Only call `show-design-questions` BEFORE generating when intake
questions are explicitly enabled for the deployment and `show-design-questions`
is available on a brief or ambiguous first prompt to a **new** design. The
editor renders a full-canvas overlay; answers come back as a chat message. Size
the question count to how much is actually unresolved — most prompts warrant 2-4 questions, not the full
1-8 range — and never ask about something the prompt already specified (a
stated color, audience, or layout is settled; don't re-ask it as a choice).

Skip the questions entirely when:

- the prompt is already specific enough to generate from (names the audience,
  purpose, and a visual direction, e.g. "a dark, data-dense analytics
  dashboard for ops engineers" or "re-skin this with my brand colors");
- it's a tweak/edit/refinement to an existing design rather than a new one —
  go straight to `edit-design` (see Phase 3 and "Making edits" below);
- the user already answered a question set for this design and is now
  iterating — don't re-ask settled ground on follow-up prompts for the same
  design; or
- the user says "decide for me," "surprise me," "just build it," or similar.

Only ask about topics (form factor, aesthetic direction, features/content,
interactions/polish, exploring variations) the prompt leaves open. Never
re-ask a topic the prompt or an earlier answer already settled.

Asking on every prompt is as much a failure mode as never asking: a detailed
prompt that already answers the obvious questions should generate
immediately, and a design already in flight should not be interrupted with a
second questionnaire.

```bash
pnpm action show-design-questions \
  --designId "<id>" \
  --title "Quick questions about your todo app" \
  --questions '[{"id":"form_factor","type":"text-options","question":"What form factor?","options":[{"label":"Desktop web app","value":"desktop"},{"label":"Mobile app","value":"mobile"},{"label":"Both / responsive","value":"responsive"},{"label":"Decide for me","value":"decide"}],"allowOther":true}]'
```

Favor choice-first questions (2-5 concrete options, `allowOther: true`, and a
"Decide for me" option when any answer is acceptable) over open-ended
`freeform` text, and avoid `multiSelect` unless the question genuinely allows
combining multiple answers — stacking multi-select questions multiplies
follow-up ambiguity instead of resolving it.

**Carry the form-factor answer through to generation — do not just ask and discard it.** Map the answer to the design's device SET, not to separate per-device screen files. Device widths of the SAME page are width-preview frames of one document (see the `responsive-layout` skill), never a `mobile.html` + `desktop.html` pair. Pass the answer through `generate-design`'s `devices` param — `("mobile"|"tablet"|"desktop")[]`, default `["desktop","mobile"]`:

- An exact pixel size in the original user request defines one fixed-size canvas. Use those exact dimensions and pass `fixedCanvas: true` unless the user explicitly asks for device variants; then preserve exactly those requested devices. `present-design-variants` takes the same `fixedCanvas: true` for a single fixed canvas. An empty `devices` list is the same as leaving it out, never a fixed canvas. Keep each action prompt to one distinct exact canvas size; make separate calls scoped to each screen when a request names different sizes.
- Ads, banners, social posts/stories, flyers, posters, logos, and other static artwork are fixed canvases, not responsive apps. Do not add mobile or tablet frames unless the user explicitly asks for device variants; if they do, preserve exactly those choices and add no others. If a `present-design-variants` chat caption is generic, pass the original request separately as `brief` so its size and output type stay attached to the variants.
- For a follow-up on an existing fixed artboard, read its exact frame geometry first. Content-only edits keep that size. When regenerating it for a resize or named-format follow-up (for example, “make it taller” or “now a story version”), target the same file with `generate-design`, pass `fixedCanvas: true`, and include one `canvasFrames` entry with exact numeric `width` and `height` plus its current placement. Preserve the unchanged dimension and resolve the new one from the conversation or the named format's canonical preset (Instagram Story is 1080×1920). Never let device defaults add frames.
- If the prompt/answer names specific devices, generate EXACTLY those, deduped ("mobile" only → one mobile frame; "mobile, tablet, desktop" → all three).
- If no exact pixel size or form factor is specified — or the answer is "Both / responsive" or "Decide for me" — default to `["desktop","mobile"]`: a Desktop base + a Mobile frame only. Never auto-add a tablet, a redundant desktop, or a stray duplicate frame.

The WIDEST requested device is the base/primary frame; narrower devices become width-preview frames of the same document (never at the primary width). Device frame sizes: mobile 390×844, tablet 768×1024, desktop 1440×900. `present-design-variants` takes explicit `width`/`height` per variant to size its exploration screens (see Phase 2). Pass the original request in `brief` when the chat caption is generic; dimensions and output intent come from that brief, never variant labels or feature text.

### Phase 2 — Requested alternatives only

For requested alternatives, present 2–5 directions (three if unspecified).
Call `present-design-variants` for both first-party and external MCP-host
flows. It saves each candidate as a normal
overview-board screen, then renders an inline chat choice with one button per
screen name.

```json
{
  "designId": "<the design id>",
  "prompt": "Pick a direction",
  "brief": "<the original request, including its exact canvas dimensions>",
  "variants": [
    {
      "id": "a",
      "label": "Editorial Serif",
      "width": 1440,
      "height": 900,
      "content": "<!DOCTYPE html>...full self-contained HTML..."
    },
    {
      "id": "b",
      "label": "Bold Brutalist",
      "width": 1440,
      "height": 900,
      "content": "<!DOCTYPE html>..."
    },
    {
      "id": "c",
      "label": "Soft & Spacious",
      "width": 1440,
      "height": 900,
      "content": "<!DOCTYPE html>..."
    }
  ]
}
```

Each `content` is a complete, self-contained document (Alpine.js + Tailwind via CDN, full `<head>`, CSS variables in `:root`). Variations should be **structurally and compositionally distinct** — different layout grammars, hierarchy, density, and focal points — never just color swaps. When the design has supplied tokens, keep its tokens, typography, components, and imagery rules fixed across variants; vary those only when the user explicitly asks to explore a replacement. Label the directions with concrete names ("Editorial split", not "Variant A").

Pass `width`/`height` on every variant to match the form-factor answer (mobile ≈ 390×844, tablet ≈ 768×1024, desktop ≈ 1440×900) — the example above is desktop-sized. When the original brief specifies exact pixel dimensions, use that exact size on every variant; Design will preserve it even if a variant supplied another size. Static artwork has no responsive frames whatever `fixedCanvas` says. Omit `content` only for open-ended app exploration: a fixed canvas, attached reference image, layout spec, or supplied tokens reject direction-only variants. When `content` is omitted, `present-design-variants` infers a size from the brief/label/description text and the width/height you pass still wins when given.

Wait for the user's pick before refining. Once they choose, keep the selected
screen, delete the unchosen variant screens with `delete-file`, and continue
from the kept screen by calling `get-design-snapshot` with the selected
screen's `fileId`, then calling `edit-design` on that same `fileId`. Use
`mode: "replace-file"` when expanding the representative placeholder into the
full chosen direction. Do not call `generate-design` after a variant pick. If
inline chat choice buttons are unavailable in the host, ask the user to tell you
the preferred screen name. Do not ask them to paste HTML or a generated handoff
summary; the variants are already real screens on the board.

### Phase 3 — Save with `generate-design` (when not using variants)

Skip variants and call `generate-design` directly for: a brand-new first
renderable file, multi-screen additions to an existing design, or one-shot
prompts where the direction is unambiguous. For refinements to an already-picked
design or selected screen, use `get-design-snapshot` followed by `edit-design`
instead.

```bash
pnpm action generate-design \
  --designId "<id>" \
  --prompt "Description of the design" \
  --files '[{"filename":"index.html","content":"<full HTML>","fileType":"html"}]' \
  --tweaks '[{"id":"accent","label":"Accent","type":"color-swatch","options":[...],"defaultValue":"#0EA5E9","cssVar":"--color-accent"}]' \
  --devices '["desktop","mobile"]' \
  --canvasFrames '[{"filename":"index.html","x":0,"y":0,"width":1440,"height":900}]'
```

#### Build multi-section screens skeleton-first

The canvas drafts each call's content in as it lands, so a screen built in
stages reads like a designer blocking it out, and the user sees its structure
within seconds instead of a blank frame until the last byte. Build a new
screen with several sections (a page, a dashboard, a library view) in this
order:

1. Call `generate-design` with the skeleton: the real document shell (head,
   fonts, runtimes, `:root` tokens, the `<body>` background) and one
   placeholder per section, each holding placeholders for its main parts. Size
   and lay out every placeholder (`w-`, `h-`, `min-h-`, `flex`, `grid`, `gap`)
   with no other styling and no content, and mark each with `data-skeleton`
   and a `data-layer-name` naming the part it becomes ("Album Grid", "Filter
   Chips"). Keep each section's skeleton on one line so its later `search` is
   short and exact.
2. Fill one section per `edit-design` call, top to bottom: replace that
   section's skeleton line with its finished markup. Repeated items stay one
   list (an Alpine `x-for` or static rows) inside their section.
3. No `data-skeleton` element survives the last call. Then continue with Phase
   5 as usual.

Write a single component, a fixed-format artwork, an email, or an edit to an
existing screen in one pass.

Pass the `devices` param (`("mobile"|"tablet"|"desktop")[]`, default `["desktop","mobile"]`) so a new design renders the right device frames: the widest device becomes the primary `canvasFrames` placement and each narrower device is added as a width-preview frame of the SAME document — not an extra file. Default to Desktop + Mobile when the form factor is unspecified; never auto-add a tablet or a redundant desktop. When you also pass `canvasFrames` explicitly, size the primary to the widest device (mobile ≈ 390×844, tablet ≈ 768×1024, desktop ≈ 1440×900) — a screen saved without a placement falls back to a generic default that won't match the intended device. For genuinely distinct screens generated together (Home / Dashboard / Checkout — NOT per-device copies of one page), call `generate-screens` first; it returns the matching `canvasFrame` to forward to each `generate-design` call.

#### Non-web sizes — ad units, print one-pagers, social sizes

`canvasFrames` accepts exact `width`/`height` in px, so "create a 300x250
ad" style requests work the same way — use the requested dimensions verbatim
and pass `fixedCanvas: true`. Keep each action prompt to one distinct exact
size; use separate calls for screens with different dimensions. This also
applies to exact-size email and social assets. The editor's own Frame tool preset
list (`shared/frame-size-presets.ts`) documents the
canonical sizes to reuse instead of guessing:

- **Ad units (IAB standard)**: Medium Rectangle 300×250, Leaderboard 728×90,
  Wide Skyscraper 160×600, Mobile Leaderboard 320×50, Billboard 970×250.
- **Print (96dpi CSS px, matching this app's PNG/PDF export unit)**: US
  Letter 816×1056, A4 794×1123, A5 559×794, Tabloid 1056×1632. Design print
  one-pagers with real multi-column layout, tables, and a footer — a
  fixed-size print artifact has no responsive fallback, so lay out the exact
  canvas once. The editor's Download PDF export renders these at a
  print-quality floor (2x raster, ~192dpi) regardless of the export panel's
  default scale setting.
- **Social and platform assets**: LinkedIn Single Image Ad 1200×627 (distinct
  from LinkedIn Cover 1584×396), Meta Feed Square Ad 1080×1080, Meta Feed
  Landscape Ad 1200×628, Instagram Portrait Post 1080×1350, Instagram Story
  1080×1920, Open Graph Image 1200×630, YouTube Thumbnail 1280×720, X Promo
  Graphic 1200×675, Email Header 600×200, X Post 1200×675, and Facebook Cover
  820×312.

Frame geometry is always numbers — `"width": 800`, never `"800"` or `"800px"`. String dimensions are rejected.

At small ad-unit sizes (320×50, 160×600), text commonly runs 9-11px — smaller
than this skill's general 16px body-text floor — because there is no room to
reflow. Higher-resolution exports make edges sharper, but do not increase text's
relative size when the asset is displayed at its intended dimensions.

### Promotional artwork typography at delivery size

For ads, social graphics, flyers, posters, and banners, size and space type for
the fixed canvas and where the asset will appear. The web prototype type scale
and page section rhythm above are not defaults for artwork. If the user supplies
a `design.md` or brand guide, use its typography, spacing, color, and voice as the
source of truth and ground the output in those tokens.

Use the canvas's shorter edge as a starting measure: on feed graphics and
poster-like formats, a headline around 6–10% of that edge and supporting text
around 2.5–4% often gives a clear first hierarchy (about 65–108px and 27–43px
on a 1080px square; 38–63px and 16–25px on a 1200×627 canvas). Treat these as
starting ranges, then adjust for the brand's typeface, copy length, composition,
and intended display scale; raise type or recompose if the display-size check
fails. Choose weights by role from the brand-approved type tokens: give the
headline the strongest available emphasis, keep date/details quieter, and give
the CTA enough emphasis to scan. If the brand offers one weight, use size,
position, or contrast for hierarchy instead of inventing another. Estimate
displayed type size as `authored px × displayed width / canvas width`: 36px type
on a 1080px-wide asset appears about 12px tall in a 360px feed slot. A 2× export
adds pixel density, not apparent size. On short banners and small ad slots, use
a compact message and size type against the available height instead of
carrying over those ratios. Set line length, line height, safe margins, and
spacing from the actual canvas so the headline leads and supporting copy stays
readable. When text does not fit, shorten or recompose it before shrinking
every line.

### Phase 4 — Offer tweaks where useful

`generate-design` accepts a `--tweaks` array — choose meaningful knobs bound to CSS custom properties the design's `:root` block actually defines. Surface controls users will actually want to adjust (accent color, density, radius, dark-mode toggle, font choice). Don't ship a generic preset; let the design's structure pick the knobs. When a user asks to add a tweak control to an existing design, preserve the existing useful tweaks and add/update only the requested definitions — read the current file with `get-design-snapshot` first if source edits are needed, and persist the complete updated tweak list through `generate-design`.

### Phase 5 — Screenshot, fix, and eyeball before calling it ready

Call `take-design-screenshot` on each changed screen
using the returned verification targets. For an exact-size screen, capture
only its specified viewport by passing `widths: [width]` and
`heights: [height]`. Fix everything its `diagnostics`
report flags — real computed contrast ratios, horizontal/container overflow,
broken images, zero-size or off-screen text, console errors — before reporting
the design as ready; this is the same "visually inspect the result" pass, done
against the real rendered DOM/CSS instead of by eye. If Chromium isn't
available in the current environment, it returns `{ ok: false, reason }`
instead — fall back to a careful read of the HTML. The
returned screenshot `url` is for human review (embed it as `![...](url)` in
your reply); also still scan the rendered output yourself for anything the
diagnostics don't catch — broken hierarchy, empty/loading/error states for app
UI, and whether the copy/content still sounds real.

For fixed promotional artwork, inspect the exact-size screenshot at 1:1 and at
the intended display scale (for example, as a feed thumbnail). Confirm the main
message reads first and the supporting copy remains legible at that scale; if
it fails, revise the type, spacing, or copy and capture it again. Export scale
alone does not fix type that is too small for the intended display.

After generation or a broad update, leave the user in the screen overview
(`navigate --view editor --editorView overview`) when the work involves
multiple screens or artboard placement — it's the primary editing surface for
selecting, moving, resizing, and entering focused single-screen editing via a
frame's Interact button. Reserve single-screen mode as the default landing
view only when the user asked to focus one specific screen.

Interact's Capture to the canvas saves the running page of an HTML screen as a new screen beside it through `capture-screen-to-canvas`, which needs the live page's `html` from that preview and fails with `capture_needs_live_page` without it; a URL page cannot be captured, and a running app's live frame is copied with `navigate` `copyLiveFrame: true` instead (`full-app-build`).
