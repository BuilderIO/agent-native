# Reskinning an app onto the design system

Read this before moving an existing app onto `@agent-native/design-system`,
whether by hand or through an agent pipeline. `translating.md` is the method;
this is the checklist of choices an agent gets wrong when it improvises.

A reskin replaces the app's look and keeps its behavior. It never adds
widgets, never changes copy, and never renders something the source app does
not.

## Order of work

1. **Pick the theme first.** Set `data-app-theme` to the app's own theme
   (`mail`, `calendar`, `analytics`, `content`, `slides`, ...) on the root and
   on every portal surface. A pipeline that stamps one theme on every app has
   skipped the step that gives each app its identity. Use `agent-native` only
   when the app is meant to take the umbrella look. A different color
   temperature, accent or radius is a change to that theme's token files
   (`themes.md`), never CSS beside the parts.
2. **Inventory, then map.** Follow `translating.md` steps 1 and 2. Every row
   lands on a part before any markup is written.
3. **Look up the part before writing UI.** Ask Storybook (`docs-list`,
   `docs-show`, see SKILL.md "Asking Storybook"). Use only the props it
   documents. If the manifest has the part, hand-rolling it is a bug.
4. **Map the source's variant, not a guess.** Copy the source element's
   hierarchy: a quiet toolbar action is `variant="ghost"`, not `solid` or
   `outline`. The variants are `solid`, `soft`, `surface`, `outline`, `ghost`.
   Solid is for the one primary action on a screen.
5. **Verify** under both appearances and the app's theme, with the checks at
   the end.

## Parts agents rebuild by hand

| The source has                                         | Use                                                                             | Never                                               |
| ------------------------------------------------------ | ------------------------------------------------------------------------------- | --------------------------------------------------- |
| A view switcher (Day / Week / Month, Agent / Notebook) | `SegmentedControl` + `SegmentedControlItem`                                     | `<div role="group">` of `<button>`s, underline tabs |
| A tab bar that swaps panes                             | `Tabs`                                                                          | buttons styled as tabs                              |
| Left navigation                                        | `NavigationMenu` / `NavigationMenuLink`, or the `Sidebar` and `AppShell` frames | custom link CSS, a left-edge accent whisker         |
| A card with media to its edge (deck, clip, image)      | `Card` (`surface`) with `Inset` (`side`, `clip="padding-box"`)                  | margin or border tricks on the inner element        |
| An icon action                                         | `IconButton`                                                                    | a `Button` with an icon and no label                |
| A link that looks like a button                        | `ButtonLink`                                                                    | `<Button render={<a />}>`                           |
| A page title with actions                              | `PageHeader`                                                                    | a title the nav item already shows                  |

## Toolbars and sizes

- Every control in one toolbar uses the same `size`. Mixed sizes read as mixed
  heights. Sizes come from `size`, never from `h-*`, `px-*` or `text-[..]`
  classes (`guard:no-part-geometry-classes`).
- Do not add a control the source lacks, such as a second dropdown beside a
  view switcher or a settings icon. If the source has N controls, the reskin
  has N.
- An icon button sits in the same row height as the text buttons beside it.

## Surfaces and layout

- Panes sit edge to edge, separated by a 1px hairline from the line roles
  (`--line-subtle`). Do not wrap a workspace, grid, inspector or checklist in
  a floating rounded container to "frame" it.
- Keep the source's column width and page margins. If a page looks narrow or
  cramped next to the source, compare its content width and margins to the
  source before changing anything else. Do not force a centered column the
  source does not have.
- Text content sits directly on the canvas surface. A card is for a group of
  related content, not for the page.

## Tokens only

- Color comes from roles (`--fg-muted`, `--surface-raised`) or scale steps
  (`--gray-11`). No hex, rgb or hsl literal (`guard:no-raw-colors`).
- Type sizes come from the named text styles and the type ramp. An `11px` in
  app CSS is off the ramp.
- Spacing and radius read the spacing and shape tokens. A raw `2px` gap is a
  missing token or a missing part prop.
- Never restyle a part from app CSS (`guard:no-part-class-redefinition`).
  If the look cannot be reached through roles or a part prop, the part's own
  design changes for every theme.

## Checks before a reskin is done

- [ ] `data-app-theme` is the app's theme on the root and on portals.
- [ ] No `role="group"` plus `<button>` clones and no part class in app CSS.
- [ ] Each toolbar has one `size`, and no control the source lacks.
- [ ] Every variant matches the source element's hierarchy.
- [ ] Panes are hairline-separated with no extra container.
- [ ] Content width and margins match the source on a wide viewport.
- [ ] `pnpm guards` passes, and the screen renders under light and dark.
- [ ] Behavior specs for the app still pass.
