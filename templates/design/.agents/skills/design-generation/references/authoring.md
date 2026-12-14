# HTML authoring

## Technology Stack

Web prototypes use:

- **Tailwind CSS v4** — via `@tailwindcss/browser@4` CDN (NOT the old v3 CDN)
- **Alpine.js 3.x** — via `alpinejs@3.15.11` CDN with `defer` attribute
- **Web fonts** — for distinctive typography
- **CSS Custom Properties** — for theming and tweaks panel integration

## Pages

A design has one or more pages. A page is its own infinite canvas: it holds its own frames (screens) and its own canvas objects (shapes, text, paths), and nothing drawn on one page appears on another. `list-design-pages` returns each page with its frame ids. `create-design-page` adds an empty page and creates no screen; add frames to it afterwards with `create-file` and its `pageId`.

Pass `pageId` to put work on a specific page: `create-file`, `view-screen`, `navigate`, `add-localhost-screens`, `open-visual-edit`, `create-journey-canvas` and `add-session-replay-screenshots-to-board` all take it, and omitting it means the first page. `capture-screen-to-canvas` puts the capture on the page of the frame it came from. Take the page from `view-screen` when the user is already on one, instead of assuming the first.

`move-file-to-page` moves a frame between pages. `delete-design-page` refuses a page that still holds frames (`page_not_empty`), so delete or move them first; a page's own board is removed with it. `rename-design-page` and `reorder-design-pages` change the name and order. Each page keeps its canvas objects in a board file named `__board__-<pageId>.html` (the first page keeps `__board__.html`); never create, edit or delete a board file by hand.

## HTML Structure Requirements

### The save gate rejects malformed markup

Every path that persists model-authored HTML — `generate-design`, `create-file`,
`present-design-variants`, `edit-design`, `update-file`, canvas edits — runs an
integrity check, and a **new** file is held to it strictly. Import paths
(design files, localhost, templates, duplication) deliberately do not fail closed:
that markup comes from a real app or an existing design, and rejecting it would
block bringing work in rather than prevent a bad generation.
Rejections name the file, line, column, and offending source line — fix exactly
what it points at instead of re-sending the payload differently. Blocked: an
attribute quote that is never closed; an unclosed element or a closing tag with
no opener; content ending mid-tag (a payload cut off in transit); a
`<style>`/`<script>` missing its opener or closer; duplicated editor-managed
style blocks; more than one `<html>`/`<body>`.

This exists because the HTML parser never throws — it recovers silently and
renders a page, just not the one you wrote. An unterminated quote in `<head>`
swallows every following tag into that attribute, so the Tailwind runtime stops
applying and the screen renders unstyled with no console error to show it.

Saves may also return non-blocking `warnings` (e.g. utility classes with no
reachable Tailwind runtime). Fix those before reporting the design as ready.

### Mandatory Elements

Every `index.html` must include:

```html
<!DOCTYPE html>
<html lang="en" class="scroll-smooth">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title><!-- Design title --></title>

    <!-- Tailwind v4 browser runtime -->
    <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>

    <!-- Alpine.js — MUST be deferred -->
    <script
      defer
      src="https://cdn.jsdelivr.net/npm/alpinejs@3.15.11/dist/cdn.min.js"
    ></script>

    <!-- Load the chosen type families and weights -->
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=...&display=swap"
      rel="stylesheet"
    />

    <style>
      /* Required: hide elements until Alpine initializes */
      [x-cloak] {
        display: none !important;
      }

      /* Required: CSS custom properties for theming */
      :root {
        --color-primary: #0f172a;
        --color-accent: #0ea5e9;
        --color-surface: #1e293b;
        --color-text: #f8fafc;
        --color-text-muted: #94a3b8;
        --font-heading:
          "<HEADING_FONT>", sans-serif; /* pick per Font Recommendations below — do not default to Space Grotesk */
        --font-body:
          "<BODY_FONT>", sans-serif; /* pick a pairing, not a repeat of every other generation */
        --radius: 12px;
      }

      /* Base styles */
      body {
        font-family: var(--font-body);
        min-height: 100vh;
        min-height: 100dvh; /* fill the frame — see Full-height frames below */
      }
      h1,
      h2,
      h3,
      h4,
      h5,
      h6 {
        font-family: var(--font-heading);
        text-wrap: balance;
      }
      p {
        text-wrap: pretty;
      }

      /* Respect users who ask for less motion */
      @media (prefers-reduced-motion: reduce) {
        *,
        *::before,
        *::after {
          animation-duration: 0.01ms !important;
          animation-iteration-count: 1 !important;
          transition-duration: 0.01ms !important;
          scroll-behavior: auto !important;
        }
      }
    </style>
  </head>
  <body class="bg-[var(--color-primary)] text-[var(--color-text)]">
    <!-- Root wrapper fills the device viewport: prefer min-h-screen over inline height:100vh -->
    <div x-data="{ /* component state */ }" class="min-h-screen">
      <!-- Content -->
    </div>
  </body>
</html>
```

**Full-height frames.** Overview frames now default to at least the device
viewport height and grow to fit their own content at their own width.
A short page must still fill its frame instead of leaving a
stubby box. The mandatory `body` rule above sets `min-height: 100dvh` (with a
`100vh` fallback) for exactly this. Put full-height intent on the top-level
wrapper with Tailwind's `min-h-screen` rather than raw inline `height: 100vh` —
the editor keeps device-anchored full-height utilities pinned to the device
viewport, so a full-height hero fills the frame without triggering runaway
growth.

### Alpine.js Patterns

**State management** — use `x-data` on the highest-level container:

```html
<div
  x-data="{
  currentPage: 'home',
  mobileNav: false,
  theme: 'dark',
  items: [
    { id: 1, title: 'Item 1', active: false },
    { id: 2, title: 'Item 2', active: true }
  ]
}"
></div>
```

**Conditional rendering** — use `x-show` with transitions (not `x-if` for simple toggles):

```html
<div
  x-show="mobileNav"
  x-cloak
  x-transition:enter="transition ease-out duration-200"
  x-transition:enter-start="opacity-0 -translate-y-2"
  x-transition:enter-end="opacity-100 translate-y-0"
  x-transition:leave="transition ease-in duration-150"
  x-transition:leave-start="opacity-100"
  x-transition:leave-end="opacity-0"
>
  <!-- Mobile nav content -->
</div>
```

**Lists** — always use `<template x-for>`:

```html
<template x-for="item in items" :key="item.id">
  <div class="p-4 rounded-lg bg-[var(--color-surface)]">
    <h3 x-text="item.title" class="font-semibold"></h3>
  </div>
</template>
```

**Two-way binding** — use `x-model` for form elements:

```html
<input
  x-model="searchQuery"
  type="text"
  placeholder="Search..."
  class="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius)] px-4 py-2 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] outline-none focus:border-[var(--color-accent)]"
/>
```

**Click outside** — use `@click.outside`:

```html
<div x-show="dropdownOpen" @click.outside="dropdownOpen = false" x-cloak>
  <!-- Dropdown content -->
</div>
```

## Responsive Design Patterns

### Breakpoint Strategy

| Breakpoint | Width     | Target                       |
| ---------- | --------- | ---------------------------- |
| (default)  | < 640px   | Mobile phones                |
| `sm:`      | >= 640px  | Large phones / small tablets |
| `md:`      | >= 768px  | Tablets                      |
| `lg:`      | >= 1024px | Laptops                      |
| `xl:`      | >= 1280px | Desktops                     |
| `2xl:`     | >= 1536px | Wide screens                 |

### Mobile-First Layout Patterns

```html
<!-- Stacked on mobile, side-by-side on desktop -->
<div class="flex flex-col lg:flex-row gap-6">
  <aside class="w-full lg:w-64 shrink-0"><!-- Sidebar --></aside>
  <main class="flex-1"><!-- Main content --></main>
</div>

<!-- 1 col -> 2 col -> 3 col grid -->
<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
  <!-- Cards -->
</div>

<!-- Hide on mobile, show on desktop -->
<div class="hidden md:block">Desktop-only content</div>
<div class="md:hidden">Mobile-only content</div>
```

### Mobile Navigation Pattern

```html
<nav
  class="fixed top-0 inset-x-0 z-50 border-b border-white/5 backdrop-blur-xl bg-[var(--color-primary)]/80"
>
  <div class="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
    <a href="#" class="font-bold">Brand</a>

    <!-- Desktop nav -->
    <div class="hidden md:flex items-center gap-8">
      <a href="#" class="text-sm text-[var(--color-text-muted)]">Link</a>
      <a
        href="#"
        class="text-sm px-4 py-2 rounded-[var(--radius)] bg-[var(--color-accent)]"
        >CTA</a
      >
    </div>

    <!-- Mobile hamburger -->
    <button
      @click="mobileNav = !mobileNav"
      class="md:hidden p-2 cursor-pointer"
      aria-label="Menu"
    >
      <svg
        class="w-5 h-5"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2"
          :d="mobileNav ? 'M6 18L18 6M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'"
        />
      </svg>
    </button>
  </div>

  <!-- Mobile menu -->
  <div
    x-show="mobileNav"
    x-cloak
    x-transition
    class="md:hidden border-t border-white/5 bg-[var(--color-primary)] px-6 py-4 space-y-3"
  >
    <a href="#" class="block text-sm text-[var(--color-text-muted)]">Link</a>
  </div>
</nav>
```

## Common Component Patterns

### Stat Cards

```html
<div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
  <div
    class="p-4 rounded-[var(--radius)] bg-[var(--color-surface)] border border-white/5"
  >
    <p class="text-xs text-[var(--color-text-muted)] mb-1">Label</p>
    <p
      class="text-2xl font-bold tracking-tight"
      style="font-family: var(--font-heading)"
    >
      $12,345
    </p>
    <p class="text-xs text-emerald-400 mt-1">+12.5%</p>
  </div>
</div>
```

### Tab Navigation

```html
<div x-data="{ tab: 'overview' }">
  <div class="flex gap-1 border-b border-white/5 mb-6">
    <template x-for="t in ['overview', 'analytics', 'settings']" :key="t">
      <button
        @click="tab = t"
        :class="tab === t ? 'text-[var(--color-text)] border-[var(--color-accent)]' : 'text-[var(--color-text-muted)] border-transparent hover:text-[var(--color-text)]'"
        class="px-4 py-2 text-sm font-medium border-b-2 -mb-px capitalize cursor-pointer"
        x-text="t"
      ></button>
    </template>
  </div>
  <div x-show="tab === 'overview'"><!-- Overview content --></div>
  <div x-show="tab === 'analytics'" x-cloak><!-- Analytics content --></div>
  <div x-show="tab === 'settings'" x-cloak><!-- Settings content --></div>
</div>
```

### Modal/Dialog

```html
<div x-data="{ modalOpen: false }">
  <button @click="modalOpen = true" class="cursor-pointer">Open</button>

  <!-- Backdrop + modal -->
  <div
    x-show="modalOpen"
    x-cloak
    class="fixed inset-0 z-50 flex items-center justify-center p-4"
    @keydown.escape.window="modalOpen = false"
  >
    <div
      x-show="modalOpen"
      x-transition:enter="transition ease-out duration-200"
      x-transition:enter-start="opacity-0"
      x-transition:enter-end="opacity-100"
      x-transition:leave="transition ease-in duration-150"
      x-transition:leave-start="opacity-100"
      x-transition:leave-end="opacity-0"
      class="fixed inset-0 bg-black/60"
      @click="modalOpen = false"
    ></div>
    <div
      x-show="modalOpen"
      x-transition:enter="transition ease-out duration-200"
      x-transition:enter-start="opacity-0 scale-95"
      x-transition:enter-end="opacity-100 scale-100"
      class="relative bg-[var(--color-surface)] rounded-[var(--radius)] border border-white/10 p-6 w-full max-w-md shadow-2xl"
    >
      <h3 class="font-semibold mb-4" style="font-family: var(--font-heading)">
        Modal Title
      </h3>
      <p class="text-sm text-[var(--color-text-muted)] mb-6">
        Modal content goes here.
      </p>
      <div class="flex justify-end gap-3">
        <button
          @click="modalOpen = false"
          class="px-4 py-2 text-sm rounded-[var(--radius)] border border-white/10 cursor-pointer"
        >
          Cancel
        </button>
        <button
          @click="modalOpen = false"
          class="px-4 py-2 text-sm rounded-[var(--radius)] bg-[var(--color-accent)] font-medium cursor-pointer"
        >
          Confirm
        </button>
      </div>
    </div>
  </div>
</div>
```

### Toast/Notification

```html
<div
  x-data="{ show: false, message: '' }"
  @notify.window="message = $event.detail; show = true; setTimeout(() => show = false, 3000)"
>
  <div
    x-show="show"
    x-cloak
    x-transition:enter="transition ease-out duration-300 transform"
    x-transition:enter-start="opacity-0 translate-y-4"
    x-transition:enter-end="opacity-100 translate-y-0"
    x-transition:leave="transition ease-in duration-200"
    x-transition:leave-start="opacity-100"
    x-transition:leave-end="opacity-0"
    class="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-[var(--radius)] bg-[var(--color-surface)] border border-white/10 shadow-xl text-sm"
  >
    <span x-text="message"></span>
  </div>
</div>
```

## Font Recommendations

Good distinctive font pairings (heading / body). **Rotate through these** — don't
reach for Space Grotesk (or any single pairing) every time; matching the pairing
to the chosen Aesthetic layer is what keeps designs from sharing a fingerprint:

| Heading             | Body              | Mood                 |
| ------------------- | ----------------- | -------------------- |
| Space Grotesk       | DM Sans           | Modern tech          |
| Playfair Display    | Source Sans 3     | Editorial luxury     |
| Sora                | Outfit            | Clean geometric      |
| Bricolage Grotesque | Schibsted Grotesk | Contemporary startup |
| Fraunces            | Work Sans         | Warm editorial       |
| JetBrains Mono      | IBM Plex Sans     | Developer tool       |
| Unbounded           | Sora              | Bold statement       |
| Archivo             | Nunito Sans       | Friendly SaaS        |
| Instrument Serif    | Schibsted Grotesk | Editorial minimal    |

Check the family and weights with `list-google-fonts` (`q`) before adding a
font stylesheet. Unsupported weights can break the entire request. For a
family outside the catalog, include its own stylesheet and confirm the
browser renders the intended face.

## Multi-screen prototypes & navigation

A prototype with more than one screen is **multiple files** in the same design
(e.g. `index.html`, `dashboard.html`, `checkout.html`). The editor shows them
all in the artboard/overview and as screen tabs. This is only for genuinely
distinct screens — the mobile and desktop views of the _same_ page are
width-preview frames of ONE document (the `devices` param + the
`responsive-layout` skill), never a second file.

The preview renders each file in a sandboxed `srcdoc` iframe. A real
`<a href="/pricing">` or `<a href="page.html">` resolves against the _app_ URL
and navigates the iframe to the Design app itself ("Design not found"), nuking
the prototype. **Never link screens with real URLs.** Use one of:

1. **In-screen flows (preferred):** keep the flow in one file with Alpine state
   and `x-show`. Links become buttons:
   ```html
   <div x-data="{ screen: 'home' }">
     <button @click="screen = 'pricing'" class="cursor-pointer">
       See pricing
     </button>
     <section x-show="screen === 'home'">…</section>
     <section x-show="screen === 'pricing'" x-cloak>…</section>
   </div>
   ```
2. **Cross-file screen links:** to jump to another file in the design, use
   `data-screen` (or a bare filename href). The editor intercepts the click and
   switches to that screen instead of navigating:
   ```html
   <a data-screen="checkout.html" class="cursor-pointer">Checkout</a>
   ```
   The target should match the other file's name (`checkout.html` →
   `checkout.html`; the `.html` is optional in the match).
3. **In-page scroll:** `href="#features"` is fine and scrolls within the screen.

External links (`https://…`) are allowed — the editor opens them in a new tab.
Never use `target="_top"` or relative paths expecting a real page load.

## Locked subtrees

Treat `data-agent-native-locked="true"` as authoritative: locked elements and
their descendants stay byte-for-byte unchanged, and the server enforces this.
Ask the user to unlock the layer in the Layers panel if they want it changed.

## Making edits — minimal, scoped "smart" diffs

When refining an existing design, change the **smallest** amount possible. Full
regeneration is slow, expensive, and regresses unrelated parts.

1. **Read before you edit.** Pull the current file with `get-design-snapshot`
   (or `get-design`) so you edit the live content, not a stale memory of it.
   If the design has persisted review comments, fetch the open queue with
   `get-review-feedback` and use `.agents/skills/design-review-feedback` to
   apply and verify one anchored thread at a time.
2. **Prefer `edit-design` for small changes.** It applies one or more
   search/replace blocks to a file's HTML — surgical, cheap, and it preserves
   everything you didn't touch (Alpine state, scroll, other screens):
   ```bash
   pnpm action edit-design --designId "<id>" --filename index.html \
     --edits '[{"search":"<h1 class=\"text-4xl\">Hello</h1>","replace":"<h1 class=\"text-5xl\">Hello there</h1>"}]'
   ```
   Each `search` must match the file **exactly and uniquely** — include enough
   surrounding context to be unambiguous. When a change needs a new container,
   first try styling the existing parent; add a wrapper only when no existing
   element can hold the layout, as a search/replace whose `replace` adds it
   around the original.
3. **Reserve `generate-design` for** net-new files. For large structural
   rewrites of an existing selected file, call `edit-design` with
   `mode: "replace-file"` and the exact `fileId` from `get-design-snapshot`.
   Never resend files you aren't changing.
4. **Treat `:root` as the global spec.** For theme-wide restyles, edit the
   tokens in `:root` rather than touching every element.
5. **Don't add unrequested features** during a refinement pass.

For selecting/editing DOM elements as code layers (layer projection, the
deterministic `apply-visual-edit` slice, and the semantic React/TSX handoff),
read `code-layers.md`.

## Tailwind v4 + motion gotchas

- **Gradients:** Tailwind v4 renamed the utilities. Use `bg-linear-to-r`,
  `bg-radial`, `bg-conic` — the v3 `bg-gradient-to-*` classes silently do
  nothing on the v4 browser CDN.
- **Respect reduced motion.** Wrap non-essential animation so it's disabled for
  users who ask for it (already included in the mandatory `<style>` below).
- Use Tailwind scale steps, not arbitrary `[…px]` values, unless truly needed.

## What NOT to Do

- For aesthetics (fonts, palette, layout, backgrounds, copy), see the Aesthetic
  quality bar above — every banned default there is out unless the user asks.
- Never link prototype screens with real/relative URLs — use Alpine state,
  `data-screen`, or `#` anchors (see Multi-screen prototypes & navigation).
- Never hardcode colors — always reference CSS custom properties (no raw
  `text-white` / `bg-black` / hex literals in markup).
- Never define or rely on a CSS custom property starting with `--agent-native-`
  in generated design content. That prefix (plus `--design-editor-`) is
  reserved for editor-internal state (selection chrome, editor-chrome scale
  compensation, clipboard/surface tokens) — the editor strips any property
  under those prefixes before persisting a cross-screen style capture
  (`isEditorInternalCssVar` in `app/pages/design-editor/portable-style.ts`),
  so a design that
  defines its own theming under that namespace would silently lose those
  values on a cross-screen move. Use `--color-*`, `--font-*`, or another
  design-owned prefix for tokens/tweaks instead.
- Never use the v3 `bg-gradient-to-*` classes — use v4 `bg-linear-to-*`.
- Never use `<script>` blocks with raw DOM manipulation — use Alpine.js directives
- Never inline `onclick="..."` handlers — use `@click`
- Never use `!important` except in `[x-cloak]`
- Never forget `cursor-pointer` on interactive elements
- Never use `<img>` with placeholder/stock URLs — generate real imagery (see
  Imagery below) or use tokened colored divs/gradients only for pure UI
  chrome (icons, avatars-as-initials, decorative fills), never as a stand-in
  for a hero, product shot, or portrait that should be a generated image
- Never set font-size below 16px for body text or 12px for labels
- Never nest wrapper divs that add no layout, paint, or spacing, and never
  write fractional px values such as `left: 256.96px`

## Multi-screen consistency contract

When a design has more than one screen, the shared system must be
byte-identical across every screen file, not just similar: the `:root` token
block, the font stylesheet `<link>`, the nav, and the footer should match exactly
between `index.html` and every other screen. Before saving a new or edited
screen, diff its `:root` block against `index.html`'s (or the supplied
tokens) and reconcile any drift instead of letting each screen accumulate its
own slightly-different palette. Consistency is not sameness — keep structure
and layout varied per screen (see "Building on existing code" above) while the
token layer, typography, nav, and footer stay identical.

## Responsive layout & screen states

- **Responsive layout**: a screen adapts to width through its own layout,
  never through per-width overrides. Use wrap, fill/hug, min/max sizes, and
  auto-fit grid columns (`repeat(auto-fit, minmax(<min>px, 1fr))`). Device
  frames are previews of the same document, so an edit in any frame applies
  at every width. Read the `responsive-layout` skill, including how to remove
  width-scoped overrides an older design still has.
- **Design states**: `create-design-state` creates a named alternate
  DOM/Alpine snapshot (`kind: "state"` — Loading, Empty, Error), a static data
  fixture (`kind: "fixture"`), or a placeholder for a live capture
  (`kind: "capture"`). `apply-design-state` updates an existing state row
  (rename, change breakpoint, update fixture/capture data, set the preview
  reference). `capture-design-state` records a running app's current route,
  props, and API data into a `capture` row — it requires the design's source
  to advertise the `captureState` bridge capability (localhost/fusion); for
  inline designs without a live bridge, use `create-design-state` instead.
  `list-design-states` lists all states/fixtures/captures for a design, and
  `delete-design-state` removes one (irreversible; the design itself is
  unaffected).

## Component reuse

Before hand-rolling another near-duplicate card/button/nav item, check
whether the pattern already exists as a recognised component. Once a visual
pattern repeats 3+ times in a design, promote it: call `create-component` on
the selected root element to stamp deterministic
`data-agent-native-component="<Name>"` and `data-agent-native-prop-*`
annotations, so it becomes a recognised component instance for the canvas
outline and the Component inspector section. Use `index-components` to scan a
design's HTML for existing `data-agent-native-component` annotations and
persist the discovered component list before inventing something that may
already exist. `get-component-details` returns a selected instance's name,
props, variants, and source info. `preview-component-prop-edit` previews a
prop/class change on the canvas without saving; `apply-component-prop-edit`
persists it. `open-component-source` navigates to the component's source
location (the design file for inline/Alpine designs, or the resolved external
file for localhost/fusion sources).

## Suggested auto layout

For an absolute/freeform container, first measure its direct children and
present the proposed direction, visual order, gap, four-side padding,
alignment, and sizing — do not mutate source until the user applies the
preview. Inline HTML/Alpine applies the reviewed proposal through one
`apply-visual-edit`-backed content transaction so undo restores the exact
prior structure. Local React uses the semantic source handoff (see
`code-layers.md`, never generic AST rewriting), preserves nested
absolute descendants and responsive logic, and applies the approved proposal
as one reversible source edit.

## Editor extensions

Design editor extensions render in the right inspector slot
`design.editor.inspector` (`create-extension` →
`add-extension-slot-target` → `install-extension`). Read
`editor-extensions.md` for the context shape and the AI-driven
style/artboard change flow.

## Realistic app-state content

For app/product UI (not marketing pages), populate lists and tables with
plausible mid-life data — not a pristine "just signed up" empty account and
not obviously fake placeholder rows (avoid "Lorem Ipsum User", "Item 1", "Item
2"). Include at least one realistically long name/title/label so truncation
and wrapping behavior is visible. Always design the empty state and a loading
skeleton for the screen's primary data surface — don't only show the
happy-path populated state.

## Motion craft

Push motion the same way you push type and color: on purpose, not as a
uniform default. Duration bands: 150-250ms for micro-interactions (hover,
toggle, button press), 300-500ms for panel/sheet/modal transitions, and
500-800ms reserved for exactly one orchestrated page-load reveal (stagger
individual elements 60-100ms apart, capped at about 6 staggered elements —
more than that reads as sluggish, not polished). Ease functions: `ease-out`
for elements entering, `ease-in` for elements leaving. Animate only
`transform` and `opacity` for performance; avoid animating `width`/`height`/
`top`/`left`. Every non-essential animation must respect
`prefers-reduced-motion` (see the mandatory `<style>` block below).

## Imagery

Generate real raster images for content a real product would photograph or
commission as art: hero backgrounds, product shots, portraits/avatars,
testimonial photos, marketing/editorial imagery, and imagery the user asks for
or the brief clearly calls for. Keep utility UI (icons, charts, data tables,
form chrome, dashboard widgets, logos) and simple vector illustrations as
tokened SVG/CSS. Do not force imagery onto every screen, and never replace
requested imagery with SVG.

When using Design `generate-image` for raster imagery, choose a Nano Banana or
OpenAI Image raster model. Arrow models return editable SVG and are for
requests that explicitly call for editable vector art, not raster imagery.

- **Use an image-generation tool** (Design `generate-image` or first-party
  Assets MCP `generate-asset`) instead of `<img>` placeholder URLs or
  colored-div stand-ins — for raster generation, restyling, or editing existing
  screenshots/photos. Pass `callerAppId: "design"` to Assets. If neither tool
  is directly callable, discover one with `tool-search`; only report image
  generation unavailable if neither can be discovered. When Assets itself is
  absent, still try Design `generate-image` if directly callable; otherwise
  discover it with `tool-search`, and report image generation unavailable only
  if neither generator can be discovered. When a user
  attaches an image, use its hosted chat-attachment URL or `upload-image`
  before passing it to Assets. If no image/upload provider is configured, say
  what setup is needed and continue non-image work separately.
- **Write image prompts as art direction, not a one-line label.** Specify
  subject, composition, lens/framing, lighting, and palette, and tie the
  palette/mood back to the design's own `:root` tokens so the image reads as
  part of the same system rather than a stock photo dropped in. If the user
  described an image style, fold it into the prompt so generated imagery
  matches the brand's established photographic/illustration style.
- **Default to `tier: "fast"`** (the cheap Gemini Flash "nanobanana"-class
  model) for exploration and every non-final variant. Only request
  `tier: "best"` for the final, user-approved hero image — not for every pass.
- **Match `aspectRatio` to the layout slot**: `21:9` for a full-bleed hero,
  `4:3` for a card/feature image, `1:1` for an avatar or square thumbnail.
  Mismatched aspect ratios force ugly crops in the browser.
- **Always write real `alt` text** describing the image's content — never
  leave `alt=""` on a meaningful (non-decorative) image.
- **Placement is a two-step pass**: after Design `generate-image` or Assets
  `generate-asset` returns a successful URL, call `insert-asset` with that URL
  to place it. When the Assets picker returns a selected asset, preserve its
  `assetId`, `runId`, and URLs verbatim and call `insert-asset` to place it.
  Then do one `edit-design` pass (using `get-design-snapshot` first) to adjust
  surrounding layout/spacing if the inserted figure doesn't sit flush with the
  rest of the design.
- **Vector illustrations stay inline `<svg>`.** When `generate-design`,
  `present-design-variants`, or `edit-design` saves an `<svg>` with an edge of
  64px or more, each shape and `<text>` becomes its own layer, and each `<use>`
  is replaced by a copy of the shapes it points to. Users can then select,
  move, recolor, and retype each part. Icons smaller than that stay one layer.
  A `<use>` stays one layer when a stylesheet selects it by tag, sizes or
  transforms it, or selects its symbol's parts by `#id`, so style artwork
  with attributes and classes.
  Never rebuild an illustration as divs or export a PNG to make it editable.
  To convert an SVG saved before this, rewrite it with `edit-design`.
- **A moved SVG part keeps its `translate`.** The editor moves a shape inside
  an SVG with an inline CSS `translate` in the SVG's own units, applied
  outside the shape's `transform`. Keep it when you edit the shape. Remove it
  only to fold the same offset into the shape's geometry or `transform`.
