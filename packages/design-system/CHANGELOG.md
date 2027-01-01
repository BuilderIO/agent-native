# @agent-native/design-system

## 0.249.2

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.249.1

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.249.0

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.248.3

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.248.2

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.248.1

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.248.0

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.247.0

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.246.2

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.246.1

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.246.0

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.245.5

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.245.4

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.245.3

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.245.2

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.245.1

### Patch Changes

- Release all public npm packages with a patch version bump.
- de183d8: Align the Design inspector's position and size controls to the Studio grid and reserve space for four-digit minimum and maximum values in compact panels.

## 0.245.0

### Patch Changes

- 0d06a35: Export `direction.css` and `text-styles.css` so apps can import a subset of part styles.
- Release all public npm packages with a patch version bump.

## 0.244.0

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.243.0

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.242.0

### Patch Changes

- e419d7f: Canvas selection outlines, dashed outlines and corner handles paint with box-shadows and masks sized by --\_chrome-line, and corner handles are square, so selection chrome stays crisp and exact at any canvas zoom.
- Release all public npm packages with a patch version bump.
- e419d7f: File panel page rows reserve the layer tree's disclosure column, so page icons and labels line up with layer rows.
- e419d7f: A select trigger placed in the popover header title now hugs its contents instead of filling the row.

## 0.241.1

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.241.0

### Patch Changes

- cb86b70: Halve the grid backdrop opacity on hosted login and sign-up pages in both themes, through a new `--grid-backdrop-opacity` input on the grid backdrop part.
- 9357270: Keep the avatar fallback's optical nudge for text initials only, so images and icons center exactly on the disc.
- 9357270: Add `--avatar-group-overlap` so a group can overlap its avatars more or less than the default.
- 9357270: Let a theme set the outline width and color of outline buttons and the fill of the surface progress indicator, so Design can hold them at 3:1.
- 4ca645e: Chat tab strip now uses the shared pill tabs and shows only whole tabs (the rest move into an "Open chats" menu). Adds `TabsTabClose` and its pill styles for a close button inside the active tab. The chat switcher menu rows are plain menu items without an inline close button.
- 9357270: Raise Design's muted and default text and icon colors in light and dark so both clear 6:1, and pair icons and text on the same tokens.
- 9357270: Let a theme set the outline width and color of input, select and text-area surface fields, and the fill of select and text-area, so Design can draw its fields at 3:1 without touching other apps.
- 9357270: Turn a canvas frame name blue on hover, like it is when selected.
- 9357270: Add a `label-large-strong` text style, 13px at the strong weight, for the name of the selected object in the inspector header.
- 9357270: Draw one separator, not two, between the inspector's selection header and its first section.
- 9357270: Draw tooltips dark in either theme, with an arrow pointing at their trigger. They fade in without overshoot and fade out quickly.
- 9357270: Keep a layer's or page's name in the same place, at the same weight, while it is renamed in the file panel.
- 9357270: Lift the Design dark theme's panels, raised surfaces and borders a step so the editor reads as a balanced dark gray instead of near black.
- Release all public npm packages with a patch version bump.
- d77cee5: Draw Radix icons at their native 15px size inside icon slots so their 1px strokes stay crisp, and stop ghost icon buttons in an input slot from drawing a tile on hover, press or while their popup is open.
- 9357270: Align the sidebar search icon and text with the navigation rows' icon and label columns.

## 0.240.2

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.240.1

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.240.0

### Minor Changes

- cdd4309: Menu, select, combobox and autocomplete popups default to the solid accent highlight, and row highlights no longer fade. Token fields and the font picker are comboboxes: the whole field opens one list, typing in the field filters it, and the chevron is decoration. Token lists no longer have a search field of their own, and `searchLabel` and `search` labels are removed. `FontWeightPicker` is a select that lists weights, then tokens under a heading with Detach first; its `weights` and `close` labels are removed. `FontPicker` lists tokens under a heading instead of a tab and drops the unused `fonts`, `close`, `search`, `sources`, `allFonts`, `googleFonts` and `inThisDesign` labels and the `close`, `sources`, `addFont` and `search` icons. The tabbed `font-picker-shell` module is removed.

### Patch Changes

- cdd4309: Narrow inspector size fields keep the same label gap as the other fields.
- Release all public npm packages with a patch version bump.

## 0.239.0

### Patch Changes

- 4c80c18: Find editor controls by task or symbol with the optional discovery module. The installed manifest includes usage guidance and links to related modules, and the package ships a portable coding agent skill. Browse versioned Markdown guides and executable editor recipes. Use the optional an-design CLI and MCP server for setup, design references, validation and visual input checks.

  Copy independently typechecked examples from every component guide. Updated editor demos show interaction states, and right-to-left controls keep their indicators aligned.

- 9cddece: Adds `FontWeightPicker`, a Weights and Tokens picker that shares `FontPicker`'s header, and `FontPicker` lists Detach first on its Tokens tab when given `onDetach`.
- Release all public npm packages with a patch version bump.
- 9cddece: `PropertyTokenCombobox` opens with nothing highlighted, adds a search field, lists rows from the typed value (equal tokens, Use, and a create form), leading rows, a mixed-selection Detach row and tooltips on cut-off names, and `PropertyNumber`'s api gains `commitText`.

## 0.238.0

### Minor Changes

- 91210e2: Add composable canvas selection surfaces, outlines, handles, and labels for objects, components, instances, and variants. Share gradient tracks, stops, and endpoints between paint inspectors and free-angle canvas editing.

  Keep the highlighted Autocomplete item stable when results reorder. Support hiding Base UI popovers and tooltips when their anchors are clipped.

- 156aafa: Add ColorArea, ColorSlider and ColorPicker parts with a color model for Hex, RGB, HSL, HSB, Display P3 and OKLCH.
- 156aafa: Close the shared-control gaps the Design inspector was working around. `PropertyNumber` reads typed text as math (`10+5`, and `+10`, `-5`, `*2`, `/2` against the previous value) through a new `expressions` prop, shows a `null` value as its placeholder, hands relative edits on a mixed value to `onRelativeEdit`, and takes `textValue`, `onTextCommit`, `onDraftChange`, `onKeyDown`, `inputProps`, `apiRef`, `steppers` and `bare`; its edits report `source` and `altKey` when `expressions` is set. `NumberField` takes `inputValue`, and `cancelActiveNumberFieldScrubs` cancels every scrub in progress. `Input` gains an unframed `ghost` variant. `AlignmentPicker` takes `mixed` and selects no cell. `SegmentedControl` takes a `null` value, `allowReselect` and `clearable`. `PopoverPopup` takes `padding` and `width`. A new `FloatingPanel` part draws a bare raised panel for floating bars.
- 4729740: Refine the standalone editor palette, field surfaces, layer selection and keyboard focus. Improve dark switch contrast and expand disclosure targets. Storybook opens on the standalone baseline and keeps the example document independent of the surrounding toolbar direction.
- 156aafa: Add ImagePanel and ShaderCatalog parts. PaintGradientStops takes a selected stop and a stop editor slot, adds a stop on a click of the bar and removes one on double-click or Delete, and Paint gains radial, angular and diamond gradient kinds with a gradient type select.
- 156aafa: Add `LayerTreeValue`: a layer row's trailing value that edits in place, in the tree's action slot, for lists such as design tokens.
- 156aafa: Add PaintPickerPopup, PaintPickerImagePane and GradientPane: the chrome of a color, gradient, image or shader picker, with a fixed height per pane, and a controlled gradient pane (type select, settings, add stop, ramp, stop rows). The color model also moves to the toolkit (`color-spaces`, `color-picker-model`), and ShaderCatalog's search takes the control height.
- 156aafa: Add `PopoverHeader` (icon, truncating title with accessory, trailing actions) and `PopoverBody` to Popover.
- 4729740: Add scoped editor styles, portable token exchange and explicit missing-token states. FontPicker now searches locally by default. Set `googleFonts` to enable remote previews and the shared catalog.

### Patch Changes

- 521bee0: Use matching insets for both ends of an input, including icons, swatches and units. Keep one focus ring around the entire paint field while editing color or opacity. Match sidebar search to the navigation rows and flatten its shortcut badge.

  Restore neutral grays and the original blue accent in the default palette and Design themes, with darker secondary text on light surfaces.

  Give high-contrast gray surface buttons a raised background and subtle shadow in both themes.

- 156aafa: Add `fill` to Alignment Picker and Grid Size Picker. The matrix stretches to its container's width with cells that keep the control height, so it fits a column of an inspector.
- 156aafa: Avatar groups draw their cut-out ring inside the avatar box, so a 24px avatar stays 24px tall.
- 6396072: Badge takes a `size` of `xs` (16px) beside the default `sm` (20px), and the environment badge uses it.
- 156aafa: Make a Button, Toggle or Toolbar button whose label is wider than the control ellipsize the label inside the control's padding, instead of the text running into the border. Text children are wrapped in a `.button-label` element, the control stops growing past its container, and labels that fit render unchanged.
- 156aafa: `CommentPeek` no longer positions itself. Its owner places it with the same box as the pin's thread card, so the thread opens where the peek was, and the open peek is a click target that opens the thread.
- 156aafa: Add `CommentPeek`, a preview card that opens out of a comment pin to show the thread's first comment, with author, time and a two-line body.
- 7109f51: A comment pin now grows into its preview on hover instead of opening a second card beside it. The pin's own frame gets bigger, up and to the right from its square bottom-left corner, with the avatars riding the top of the frame and the first comment and reply count uncovered below them. `CommentPin` takes `peeking`, which keeps the pin as an invisible hit target over its open preview so it can still be clicked and dragged. In a pin's avatar stack, the first author now sits on top.
- 36f3c53: Add shared conversation and composer parts for AgentKit. Keep guided answers readable after submission, distinguish failed and skipped work, and wrap long structured answers on narrow screens.
- 4729740: Align the Design editor’s light and dark themes with the shared neutral and indigo palettes, including higher-contrast focus rings.

  Share splitter keyboard handling through `getSplitPaneKeyAction` so custom separators can respect keyboard shortcuts and input methods while preserving their own resize steps.

- bb0799b: DesignFilePageList now supports drag reordering with an insertion line, highlighted page drop targets, and keyboard shortcuts for focused pages.
- 156aafa: Align an empty design property section's button title with the heading column of a populated section, and give a color swatch inside an input slot the control radius instead of a circle.
- 156aafa: Add `DialogSplit` (nav column plus scrolling pane under the dialog header) and `KbdList` (rows of an action and its shortcuts, with a muted "or" between alternatives).
- 2a6115e: Give the Dispatch theme the MVP dark palette (`#222` background, `#2a2a2a` sidebar and surfaces, `#1a70eb` primary and ring) and add Dispatch-only tokens: `--dispatch-faint`, `--dispatch-side-icon`, `--dispatch-icon`, `--dispatch-icon-strong` and `--dispatch-working` in the token files, plus the translucent `--dispatch-hover` and `--dispatch-selected` fills, which follow the foreground in both appearances. Other themes reset the new names, so a nested theme starts clean.
- 4729740: Use a single edit callback for paint previews, commits, and cancellation. Canceled paint previews no longer emit a commit. Layer trees now route keyboard and row moves through the host’s move policy. Selection inspectors accept localized labels and number formats and expose larger dimension preset targets.
- 156aafa: Add a `FileCard` part set: a selectable grid of file cards with full-bleed media, a footer with title, subtitle and trailing avatars, click, range and keyboard selection, and a layout-matching skeleton.
- 156aafa: Add `Table` `dividers="none"`, and `FileTable`, a selectable list view of files with the selection model of `FileCardGrid`, and the `TableFile` and `TableMedia` parts for a file's thumbnail-and-name cell.
- 156aafa: Style the paint editor's gradient bar: a ramp that shows the gradient with a color pin for each stop, and add the `--paint-editor-gradient` and `--paint-editor-stop-color` inputs.
- 156aafa: Add a `GridBackdrop` part: a static, decorative pattern of faint dots or grid lines that fades toward the center, with `--grid-backdrop-size` and `--grid-backdrop-mask` inputs.
- 4729740: Separate numeric inspector errors from the field border while keeping an empty alert region compact.
- 156aafa: Draw `LayerTree` visibility and lock toggles as 24px ghost icon buttons with the 16px glyph, and group a `DesignFileSection`'s actions in one right-aligned column so they share the row toggles' right edge.
- 156aafa: Add the `--layer-tree-surface` CSS input so a layer tree can take the surface of the panel that hosts it.
- 156aafa: Add a `LoadingScreen` part: the brand mark breathing over an optional progress bar for a document that is still opening. It stays invisible for its first 200ms so a quick open shows no interstitial.
- Release all public npm packages with a patch version bump.
- 156aafa: A compact `size="sm"` menu popup that scrolls now fades its clipped top and bottom edges and sets `data-overflow-start` and `data-overflow-end`. Its height ceiling can be raised with `--menu-compact-max-height`.
- 156aafa: Add a compact `size="sm"` to menu, context menu and menubar popups. It shares one definition with the compact select popup: 24px rows, the same padding, type size, leading column and separators. The default stays 32px.
- 156aafa: Add `density="compact"` to `PageHeader`: a 40px bar for panels, with its actions on the same right edge as a section header.
- 156aafa: Add `padding="1"` (4px) to Popover, `size="xs"` to Item (a 12px row with its own inline padding for popovers with 4px of padding), and `size="xs"` to ItemGroup (a muted 12px caption label inside the group).
- 4729740: Introduce independently installable React controls for creative editors, with explicit module exports and a machine-readable API manifest.
- 72fa7bb: A `PropertyTokenCombobox` bound to a token marks its field with `data-bound` and shows the token's name in brand ink.
- 4729740: Join adjacent selections in layer trees and align compact percentage menus with their dimension fields.
- 156aafa: Measure a number field scrub by pointer travel when the browser's reported movement disagrees with it, and let pointer events pass through tooltip popups so they never cover a neighboring control.
- 156aafa: Segmented control drops its item hairlines and slides one selected thumb between items on a spring; adds spring easing tokens.
- 156aafa: Add `size="lg"` (32px) to Avatar and a compact `size="sm"` to Item, a 40px row with no inline padding for lists inside popovers and dialogs.
- efac2b4: Use the shared Design System sign-in form, grid backdrop, and loading screen for hosted sign-in, with light and dark palettes and the existing sign-in methods and translations.
- 156aafa: Sidebar pattern: brand-only header, a `SidebarAccount` row under it for the signed-in account, and an opt-in `leadingColumn="media"` that puts the brand logo, Avatar and link icons on one centre axis with labels on one left edge. The Patterns/Sidebar stories and guide show the composition.

  NavigationMenu: add `NavigationMenuText`, a named place on a link's row that is not clickable, with its one control in the trailing slot. A Badge rendered as a link or button now shows a pointer and a focus ring.

- 156aafa: Add `SidebarSearch`, a 32px file search for the sidebar's account group, and media rows for the Autocomplete popup (`layout="media"` with `AutocompleteItemMedia`, `AutocompleteItemText`, `AutocompleteItemTitle`, `AutocompleteItemSubtitle` and `AutocompleteItemSkeleton`). Autocomplete inputs accept `size="lg"`.
- 156aafa: Add a `SignInForm` pattern (email field, primary button, divider, Google button, footer) and a `useInlineSignIn` hook that signs a visitor in from the page they opened through the sign-in page's own magic-link and Google routes.

  Add an `lg` size (32px) to Button, IconButton, ButtonLink and Input for page-level forms and actions.

- 156aafa: Add a `ThreadRow` part set: a comment thread row with overlapping avatars, a meta line, a two-line preview, a replies line and an unread dot, plus its list.

  Make `IconButton` at `size="lg"` square (32px) instead of 24px wide.
  Add `--input-background` to Input, a fill override for a surface field.

- 156aafa: The tool hint bar pads its actions evenly and rounds its corners concentric with the buttons inside.
- 156aafa: `ToolHint` takes a `tone` (`outline` for a question put to the viewer, `accent` for a state the viewer is in) and a `ToolHintLead` slot for an initial or the accent dot.
- 156aafa: Add a `ToolHint` part: the one bar a canvas shows while a tool is armed, with the tool's name, one line of instruction, the keys that finish or leave it, and an optional action.

## 0.237.2

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.237.1

### Patch Changes

- 4857951: Declare the package's GitHub repository so npm accepts its provenance on publish.
- Release all public npm packages with a patch version bump.

## 0.237.0

### Patch Changes

- 6ad3f7a: Remove breakpoint authoring from the design inspector. `DesignSelectionProperties` no longer renders a Responsive rule section, `DesignLayerGeometry` drops its `responsive` field, `DesignPropertyInspector` drops the `responsive` section slot, and the design system drops the `responsive-rule` part and `--inspector-rule-width`. Core's Design action lists drop the retired breakpoint actions.
- a026ff7: Menus share a 240px base width (`--menu-min-width`, up from 160px) and now stop at 384px tall and scroll, as selects already did. A select popup opens at its trigger's width instead of a 160px minimum; `--menu-min-width` still sets a floor when given. Grid Size Picker's popover takes the same width with an 8px inset, 8px between its fields and 4px between its sections; its matrix sits in fixed 18px square cells holding 16px marks, 2px apart, and the previewed size gets an accent edge. Its Columns and Rows fields carry column and row icons, and the Rows field stays in place while rows are auto: it reads "Auto", typing a number fixes the count, clearing it returns to auto, and the Auto/Fixed choice opens from a chevron on the field's edge. Inspector selects (constraints, the selection properties, property tokens and the Grid Size Picker) open through the new `InspectorSelectPopup`, whose rows are 24px to match the inspector's fields. A bound property token's chip is outlined in the field's own edge color and text color instead of a filled gray badge, at the same 16px height with 4px sides. Input, Number Field, Select, Text Area, OTP Field, Button, Icon Button, Toggle and Segmented Control round their default size at 4px (`--radius-2`) instead of 6px, as Radix does at that height; the small size already did. A Slider's thumb is a plain raised dot with a 1px gray ring instead of an accent-colored border, and it stops at the track's ends instead of overhanging them. Medium text weight (`--font-weight-medium`) is 450, down from 480. A strong text weight (`--font-weight-strong`, 550) sits between medium and semibold, and the new `label-strong` text style (12/16 at that weight) sets section and popover headers; Text and Heading take `weight="strong"`. An inspector's trailing action column (`--inspector-action-width`) defaults to 24px instead of 32px, and neighbouring actions sit 4px apart with the field 8px before them. Menu, Select and Autocomplete popups pad 8px instead of 4px, so rows and their highlights sit 8px in from the edge, and highlighted rows round at 2px (`--radius-1`). A new Font Picker (`@agent-native/toolkit/ui/base-ui/font-picker`, part `font-picker`) opens a 272 × 448 popover from a font field with Fonts and Tokens tabs, a search field, a sources menu (all fonts, Google Fonts, or the fonts in this design), an optional Add font button, and a virtualized 24px list that draws each name in its own face; `@agent-native/design-system/components/font-picker.css` loads just its styles.
- Release all public npm packages with a patch version bump.

## 0.236.0

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.235.1

### Patch Changes

- Release all public npm packages with a patch version bump.
- d70dc40: Switch workspace and `agent-native typecheck` CLI typechecking to native `tsgo` when available, falling back to `tsc`.

## 0.235.0

### Patch Changes

- 8959acb: Add the headless model for part sets. `@agent-native/design-system/model` describes a surface as rows with stable dotted ids, validates them against `MODEL_PARTS` (version 1 of the shared part vocabulary), defines the row attributes every part writes (`data-rid`, `data-part`, `data-rid-*`), captures rendered rows (names and state read from ARIA), and compares two renders structurally; it also maps a source rendering without row ids onto the model by selector and compares painted styles row by row. Toolkit's design system takes a `parts` part set, `ModelSurface` draws a model with it (toolkit's parts when the app names no part set; a part set that leaves out a part throws, as do an unhandled effect and an unfilled slot), and `checkPartSetEquivalence` checks one part set against another. A part set can also draw whole surfaces through `whole` (`settings` first), which `SettingsSections` uses when no renderer is provided.
- Release all public npm packages with a patch version bump.

## 0.234.0

### Minor Changes

- dd1218f: Expose Switch styling inputs in the parts catalog and the Components token collection. Existing switch appearances keep their defaults.

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.233.0

### Minor Changes

- a57a58f: Add Image Card parts and edge-to-edge Dialog media and body slots. Compose both in the feature announcement recipe. Video playback controls stay reachable when a card has a full-card link. Long dialog titles wrap clear of the close button in either reading direction.
- a57a58f: Add focused stylesheet imports for Button, Icon Button, Dialog, Autocomplete, and Combobox. Each includes the styles for its built-in parts.
- a57a58f: Add a composable layer tree with keyboard navigation, selection, renaming, visibility, locking and subtree reordering. Set a viewport height to render large expanded trees with a bounded number of rows while preserving selection, focus, and keyboard navigation. Keep focus inside the tree when a document update removes the focused row, and navigate visible rows by typing their names. Horizontal arrow keys follow the reading direction. Drag previews check the selection and target without rebuilding the document order.
- a57a58f: Compose editable inspector sections, labeled property rows, transparency-aware paint swatches, and custom slider tracks and thumbs. Edit single or mixed frame dimensions with preview, commit, and cancel events. Compose token-bound solid and gradient fills, override inspector geometry, and keep overlays inside a scoped theme. Mixed flip selections expose their state to assistive technology and share the mixed-state indicator used by the aspect-ratio lock. Controlled number fields retain pointer movement when focus enters the scrub field. Inspector dimensions support one-pixel adjustments. Selection property updates and code previews retain the application’s geometry type. Compose axis constraints inline or in a compact picker, with keyboard-operable physical edge pins and independent mixed values. Set an accessible name on Select to label both its trigger and its portaled listbox. Alignment and grid size pickers support spatial keyboard navigation in right-to-left layouts. Paint fields support canceling numeric previews and interrupted stop drags, and gradient tracks follow the theme’s reading direction. Matching fills can be edited across layers while preserving each layer’s fill and gradient stop IDs.
- a57a58f: Compose editor workspaces with token-based stack, inline, and grid layouts and resizable panes with pointer and keyboard controls.

  Reuse the Design File panel and property inspector independently or together in the editor workspace.

  Arrange workspace tabs into persistent, resizable groups with pointer, touch, or keyboard docking.

### Patch Changes

- a57a58f: Keep loading button content mounted, preserve keyboard focus in interactive input slots, and render switch states distinctly in forced colors. App shell drawers and collapsed navigation tooltips inherit their overlay scope.
- Release all public npm packages with a patch version bump.
- a57a58f: Associate menu group labels with their command or radio group in menus, context menus and menubars. Menu transitions follow the popup lifecycle. Directional popups enter from their trigger side in right-to-left layouts.
- a57a58f: Add a scoped ThemeProvider for appearance, app theme, density, radius, corners and registered palettes. Dialogs and other overlays inherit the theme of their nearest provider. Native form controls and scrollbars follow the nearest explicit light or dark appearance. Explicit left-to-right and right-to-left regions align keyboard navigation with their layout. Reduce WebKit style recalculation during continuous resizing when multiple app themes are loaded.

## 0.232.0

### Minor Changes

- d4e0116: Add `@agent-native/design-system`: primitive and semantic tokens in W3C design token files that round-trip through Figma, an app theme per template, the type scale (10, 12 and 13px UI steps on 16px lines) and named text styles (`body`, `label`, `title`) as tokens, CSS, `type-*` utilities and a Figma text-style export, and a part catalog whose prop definitions generate each component's types, Storybook controls and manifest entry. Toolkit gains the components built on it under `@agent-native/toolkit/ui/base-ui/*` (Base UI with Radix Themes' props: `variant`, `color`, `size` sm and md at 20 and 24px, with md the standard, `radius`, `highContrast`), documented in Storybook. Nothing in toolkit or the apps renders them yet.

### Patch Changes

- Release all public npm packages with a patch version bump.
