# Visual Direction Reference

Use this reference when a new app or workspace needs a visual point of view.
It adapts the useful parts of Impeccable's workflow and of the Design app's art
direction: understand the product, name the surface mode, commit to one
direction, and audit the result for defaults that became the design by
accident.

## Who decides the look

Resolve visual authority in this order, and stop at the first source that
answers the question:

1. The user's explicit product, audience, content, accessibility and brand
   constraints in the current request.
2. The app's existing brand, design system and tokens, or a supplied brand
   guide, Figma file or reference screenshot.
3. A preset from a design-style tool, when the host offers one. Apply its
   palette, fonts, radius and shadow through the app's tokens instead of
   inventing a palette, and keep its composition and imagery notes.
4. The fallback direction in this file.

Supplied tokens are a contract. Do not swap their palette, fonts, component
grammar or imagery policy because a fallback rule below prefers something else.
If the brand's body font is Inter, ship Inter. Following a specified value needs
no apology and no compensating flourish elsewhere. A vague adjective ("make it
pop") is not a request to replace the brand. References can guide composition
and narrative, but they do not transfer their tokens or brand identity unless
the user says so.

A reference screenshot of a UI is a layout spec. Reproduce its regions,
navigation pattern, hierarchy, density, component grammar (tabs or pills, cards
or rows, sidebar or top bar) and proportions. Name what you see before you
build, so the user can correct a misread. Deviate only where the image is
unreadable or an instruction overrides it, and say which.

## The direction contract

Before writing UI, capture these decisions in the app's `DESIGN.md`:

| Decision             | What to record                                                    |
| -------------------- | ----------------------------------------------------------------- |
| Product mode         | `operate`, `read`, `persuade`, or `experience`                    |
| Audience and cadence | Who uses it, how often, and under what conditions                 |
| Token source         | Existing brand, a named preset, or a direction chosen here        |
| Visual world         | A short name and the feeling it creates                           |
| Palette family       | The semantic accent family and neutral undertone                  |
| Type treatment       | Sans-first, editorial contrast, or display-led emphasis           |
| Composition          | Focused workbench, list/detail, document, canvas, or guided steps |
| Shape language       | Quiet corners, crisp geometry, or soft utility surfaces           |
| Anti-references      | Defaults this app must not drift toward                           |

`DESIGN.md` is a portable design contract, not a license to bypass the app's
tokens or component system. If the app already has a brand system, document it
and preserve it. If it does not, choose a direction before styling.

`operate` and `read` surfaces (tools, dashboards, documents) are dense,
restrained and token-driven. `persuade` and `experience` surfaces (landing
pages, launches, showcases) can be atmospheric, full-bleed and animated. Match
the code to the vision: an expressive direction earns its motion and effects; a
minimal one needs restraint and exact spacing.

## Defaults to refuse

Generated UI drifts toward the same few choices. When you are choosing the
direction yourself, replace each default with a decision. Banning one default
alone just moves you to its neighbor, so each line names where to go instead.

- **Fonts.** Instead of Inter, Roboto, Arial, Open Sans or `system-ui`, pick a
  pairing that fits the visual world: an editorial serif with a clean sans, a
  grotesk display with a mono for data, or one variable font pushed across
  weight extremes. Use tabular numerals for figures.
- **Color.** Instead of stock indigo or violet (`#6366F1`, `#8B5CF6`,
  `#A855F7`), a purple gradient on white, or everything in default grays,
  anchor on one family that fits the domain and use one decisive accent for
  hierarchy, not decoration. A neutral with an undertone (warm paper, cool
  slate, ink) reads more designed than pure white and flat gray.
- **Layout.** Instead of a centered hero with one button and a row of three
  icon cards, rounded-everything, faint `0.1`-opacity shadows, blanket glass
  effects or a badge above the headline, give the page one focal point, uneven
  visual weight (a 60/40 or 70/30 split) and flat, confident surfaces.
- **Backgrounds.** On `persuade` and `experience` surfaces, a layered gradient,
  geometric pattern, grain or contextual texture beats a single flat fill. On
  `operate` and `read` surfaces, keep backgrounds flat and let data and type
  carry the page.
- **Copy.** Instead of lorem ipsum or filler ("empower", "seamless",
  "leverage", "revolutionize"), write realistic domain content in a specific
  voice. Copy is design material.

Your own "creative" picks converge too (Space Grotesk everywhere; a teal
accent with a blinking dot and left accent bars). Vary deliberately across apps
you invent so two never share a fingerprint. Never vary away from a brand the
user supplied: consistency with their system is the goal.

## Palette families

Use one family as an accent and keep the rest of the system semantic and quiet.
These are starting points, not a fixed theme library:

| Family           | Good fit                                    | Typical character                 |
| ---------------- | ------------------------------------------- | --------------------------------- |
| Ink / graphite   | Admin, security, sensitive review           | Serious, low-noise, high contrast |
| Cobalt / sky     | Planning, collaboration, scheduling         | Clear, trustworthy, alert         |
| Pine / teal      | Automation, systems, finance, data          | Calm, capable, grounded           |
| Indigo / violet  | Slides, creative tools, research            | Exploratory, focused, expressive  |
| Plum / berry     | Publishing, knowledge, editorial work       | Distinctive, thoughtful, human    |
| Coral / rose     | Communication, people, customer workflows   | Warm, direct, social              |
| Ochre / citron   | Lightweight planning or energetic utilities | Optimistic, sparing, directional  |
| Paper / charcoal | Long-form reading, exports, approvals       | Tactile, restrained, legible      |

An indigo or violet family means a tuned hue and chroma, not Tailwind's stock
values above. Do not make warm beige plus terracotta the universal fallback,
and do not rotate through saturated colors mechanically. Choose the family that
supports the workflow, then verify contrast, dark mode, focus states,
destructive states, and the sidebar boundary.

## Type, spacing and contrast

**Type scale.** Make each heading step at least 1.25× the one below it (1.2×
is enough on dense `operate` and `read` surfaces); smaller jumps read as
"almost the same size". Captions and labels can sit closer to body. Start from
the scale for the product mode and adjust to the visual world:

| Step         | `operate` / `read` | `persuade` / `experience` |
| ------------ | ------------------ | ------------------------- |
| Display / H1 | 30–36px            | 56–96px (≥3× body)        |
| H2           | 24px               | 30–36px                   |
| H3           | 20px               | 24px                      |
| Body         | 14–16px            | 16–18px                   |
| Caption      | 12px minimum       | 12–13px                   |

Set headings tight (1.05–1.15 for display and H1, 1.2–1.3 for H2 and H3) and
body relaxed (1.5–1.7). Keep body copy at 60–75 characters per line with a
`max-width` in `ch`. Use weight contrast, not just size, for hierarchy.

**Spacing.** Keep padding, margins and gaps on a 4/8px grid, in whole pixels.
Gaps inside a group must be visibly smaller than gaps between groups, or the eye
cannot tell where one group ends. On a scrolling page, pick one section padding
and repeat it for every top-level section.

**Contrast pairs.** Check the pairs the app actually ships, in light and dark,
not just text on the page background: 4.5:1 for normal text, 3:1 for large text,
icons and focus rings.

- Muted text on a card, popover or sidebar surface, not only on the page
  background. This is the most common real failure.
- Text on the primary or accent fill, including hover and disabled states.
- An accent used as text (a link, active nav item or price). It often fails on
  surfaces; give it a darker or lighter text token instead of reusing the fill.
- The focus ring and input borders against their neighbors.

## Imagery

Use imagery only when it shows the subject: a product, a person, a place or
real data. Reuse supplied assets and keep their identity; choose crops that keep
the subject recognizable at each size. Source new artwork through a connected
image tool when one is available. Keep UI text, labels and chart annotations as
real text, never baked into pixels. When no suitable image exists, compose with
type, color and layout rather than stock filler or a gray placeholder box, and
never claim an image request succeeded when it did not.

## Variation without chaos

Vary at least two independent axes when sibling apps share a workspace:

- accent family or neutral undertone;
- information density and page composition;
- type contrast and display treatment;
- radius and border language;
- navigation emphasis and use of whitespace.

Keep shared behavior, semantic token names, accessibility, and AgentSidebar
placement consistent. The goal is a family of products, not five unrelated
themes and not five copies of the same starter.

For a batch of apps, keep a small direction ledger in the workspace
`DESIGN.md` or the handoff. Record each app's mode, direction, and palette
family, then choose a new family or a clearly different composition for the
next app unless an existing brand requires reuse. Never copy a sibling's
`global.css` palette block or treat the last app's accent as the generator
default.

## Review vocabulary

Make one named intervention at a time so the agent can reason about the
change:

- `distill` - remove copy, controls, cards, and chrome that do not serve the
  next decision;
- `typeset` - repair hierarchy, measure, line length, and emphasis;
- `colorize` - establish a restrained semantic palette and contrast states;
- `layout` - repair grouping, density, alignment, and responsive composition;
- `polish` - resolve the small visual inconsistencies after the structure is
  right;
- `audit` - check slop, accessibility, responsive behavior, and visual drift.

Do not average several directions into a generic compromise. Deal two or three
coherent options only when a new or explicitly redesigned surface has a real
visual decision to make; for routine operate work, select one fitting direction
and encode only the useful decision in tokens and `DESIGN.md`.

When the output drifts back to a default (Inter, pill buttons, a stock radius)
despite a brand or chosen direction, pin the explicit value in the app's tokens
so it cannot drift again, rather than restating the direction.

## Anti-slop audit

Before handoff, inspect the first viewport and ask:

- Did the app inherit the neighboring app's palette or hero layout without a
  product reason?
- Did any default from "Defaults to refuse" survive that no brand or preset
  asked for?
- Does the first viewport show one job and one next action, rather than a
  capability catalog?
- Are there equal-weight cards, status chips, helper paragraphs, or controls
  that should be removed or disclosed?
- Does the typography fit the product mode instead of decorating the shell?
- Do the contrast pairs above pass in both light and dark?
- Is the AgentSidebar distinct but quiet, with the domain page still primary?
- Are focus, loading, empty, error, dark, and narrow-width states part of the
  same design direction?
