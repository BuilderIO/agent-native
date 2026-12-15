import type { DesignSystemModule } from "../src/discovery.js";

export const guidance: Record<
  string,
  Omit<DesignSystemModule, "path" | "exports" | "types">
> = {
  accordion: {
    purpose: "Organize related sections into expandable panels.",
    intents: [
      "expand inspector sections",
      "collapse settings",
      "disclosure list",
    ],
    useWhen: "Several sections share a disclosure policy.",
    avoidWhen: "One optional section only needs Collapsible.",
    related: ["collapsible", "inspector", "tabs"],
    composition:
      "Pair AccordionTrigger and AccordionPanel inside each AccordionItem. Give items stable values.",
    accessibility:
      "Use a short section heading for each trigger. Keep other actions outside the trigger and verify Enter and Space toggle its panel.",
  },
  "alert-dialog": {
    purpose: "Request a decision before a consequential operation.",
    intents: [
      "confirm deletion",
      "discard unsaved changes",
      "destructive action",
    ],
    useWhen: "Continuing could destroy work or revoke access.",
    avoidWhen: "A reversible edit can offer Undo in a toast.",
    related: ["dialog", "toast", "button"],
    composition:
      "Pair AlertDialogTitle and AlertDialogDescription with distinct AlertDialogCancel and AlertDialogAction controls.",
    accessibility:
      "Name the affected object and give the safer action initial focus.",
    host: "Run the mutation after confirmation and surface any failure.",
  },
  "alignment-picker": {
    purpose: "Choose where children sit inside a flex layout.",
    intents: [
      "align children",
      "justify content",
      "nine point alignment",
      "space between",
    ],
    useWhen: "A row or column needs a visual alignment matrix.",
    avoidWhen:
      "Pinning edges during parent resize belongs in ConstraintControls.",
    related: ["layout-properties", "constraint-controls", "grid-size-picker"],
    composition:
      "Set direction to row or column and dir to the text direction. Read justify and align together in onValueChange.",
    accessibility:
      "Localize positions with getCellLabel, including cells that span the main axis.",
  },
  "app-shell": {
    purpose: "Arrange navigation, a main canvas and an optional side panel.",
    intents: ["editor frame", "responsive sidebar", "navigation drawer"],
    useWhen:
      "Desktop collapse and mobile drawer behavior should share one shell.",
    avoidWhen: "The work area needs rearrangeable panels within it.",
    related: ["sidebar", "dock-workspace", "page-header"],
    composition:
      "Place Sidebar and AppShellCanvas inside AppShell. SidebarToggle and useAppShell share its state.",
    host: "Use sidebarCollapsed for desktop and sidebarOpen for the mobile drawer.",
    accessibility:
      "AppShellCanvas supplies the main landmark. Name the navigation and side panel distinctly, and return focus to SidebarToggle after closing a mobile drawer.",
  },
  "aspect-ratio": {
    purpose: "Reserve a proportional box while media loads.",
    intents: ["thumbnail ratio", "video frame", "prevent layout shift"],
    useWhen: "A preview should keep its proportions across widths.",
    avoidWhen: "Editable dimensions need an aspect ratio lock.",
    related: ["image-card", "file-card", "layout-properties"],
    composition:
      "Pass width divided by height as ratio and choose the crop separately.",
    accessibility:
      "The ratio wrapper supplies geometry only. Give the enclosed image an appropriate alt value or provide captions and keyboard controls for video.",
  },
  autocomplete: {
    purpose: "Suggest completions while keeping free text valid.",
    intents: ["typeahead", "search suggestions", "complete a layer name"],
    useWhen: "Users may submit an original query or choose a suggestion.",
    avoidWhen: "A committed value must identify a catalog item.",
    related: ["combobox", "input", "select"],
    composition:
      "Combine AutocompleteInput, AutocompletePopup and AutocompleteList. Use AutocompleteEmpty and AutocompleteStatus for feedback.",
    host: "Separate the typed query from any action taken on a suggestion.",
    accessibility:
      "Label the query field independently of its placeholder. Announce result counts and verify Escape dismisses suggestions without erasing the typed query.",
  },
  avatar: {
    purpose: "Identify a person or team with a fallback image or initials.",
    intents: ["profile picture", "collaborator initials", "avatar stack"],
    useWhen: "A presence list or comment identifies people visually.",
    avoidWhen: "A selectable file needs a thumbnail and an opening action.",
    related: ["comment-pin", "comment-peek", "file-card"],
    composition:
      "Pair AvatarImage with AvatarFallback and group people in AvatarGroup.",
    accessibility:
      "Provide a name when the avatar is the only identifier. Avoid repeating adjacent names.",
  },
  badge: {
    purpose: "Mark a short status or category alongside content.",
    intents: ["status label", "version tag", "count badge"],
    useWhen: "A file row needs compact metadata such as Draft or Shared.",
    avoidWhen: "A clickable filter needs pressed or selected state.",
    related: ["toggle", "callout", "item"],
    accessibility: "Include the status in text so color is supplementary.",
  },
  blockquote: {
    purpose: "Set off a quotation from surrounding prose.",
    intents: ["quoted feedback", "testimonial", "citation"],
    useWhen: "A reviewer’s exact words are part of the document.",
    avoidWhen: "A warning or next step needs an actionable message.",
    related: ["text", "callout", "comment-peek"],
    accessibility:
      "Keep quoted text in a semantic quotation and identify its author or source in adjacent text. Indentation alone does not identify the speaker.",
  },
  button: {
    purpose: "Run an action or render a button-styled destination.",
    intents: [
      "save document",
      "icon action",
      "busy button",
      "compose a trigger",
    ],
    useWhen: "A named action belongs in a toolbar, dialog or inspector.",
    avoidWhen:
      "An on/off tool needs Toggle and an exclusive choice needs a selection control.",
    related: ["toggle", "toolbar", "link"],
    composition:
      "Use Button or IconButton for actions and ButtonLink or IconButtonLink for navigation. Compose triggers with render on one focus target.",
    accessibility:
      'Give icon-only actions an accessible name. Use type="submit" for form submission.',
    host: "The className, style and render callbacks receive loading and effective disabled state. Loading disables activation.",
  },
  callout: {
    purpose: "Keep an important message beside the affected work.",
    intents: ["inline warning", "connection error", "retry import"],
    useWhen: "An issue and its next steps should remain visible.",
    avoidWhen: "A brief success message can disappear in a toast.",
    related: ["toast", "alert-dialog", "empty"],
    composition:
      "Combine CalloutText with optional CalloutIcon and CalloutActions. Offer a specific recovery action.",
    accessibility:
      "Give recovery actions specific names. Reserve an assertive alert for urgent dynamic failures so routine notices do not interrupt editing.",
  },
  "canvas-selection": {
    purpose:
      "Draw selection bounds, labels and manipulation handles over a host canvas.",
    intents: [
      "resize handles",
      "rotate selection",
      "selection outline",
      "draft bounds",
    ],
    useWhen:
      "The renderer already knows selected geometry and needs interactive controls.",
    avoidWhen:
      "The task is selecting hierarchy rows or computing scene geometry.",
    related: ["layer-tree", "layout-properties", "tool-hint"],
    composition:
      "Layer SelectionOutline with SelectionSurface, SelectionLabel and separate SelectionHandle targets.",
    accessibility:
      "Use nativeButton for a pressable surface. Name handles and offer keyboard and numeric alternatives to dragging.",
    host: "Transform bounds into viewport coordinates. Own hit areas, pointer capture, cancellation, snapping and undo.",
  },
  card: {
    purpose: "Group related content on a distinct surface.",
    intents: ["settings card", "panel grouping", "summary tile"],
    useWhen: "A page contains a bounded collection of related content.",
    avoidWhen: "An anchored popup needs focus and dismissal behavior.",
    related: ["image-card", "floating-panel", "popover"],
    composition:
      "Arrange content with Stack and use Inset for a full-bleed edge.",
    accessibility:
      "Keep structural cards out of the tab order. For a clickable card, provide a named link or button and separate any secondary actions.",
  },
  checkbox: {
    purpose: "Represent an independent choice or a partially selected set.",
    intents: [
      "multiple selection",
      "indeterminate checkbox",
      "select all layers",
    ],
    useWhen: "A Boolean option belongs to a form or multi-item selection.",
    avoidWhen: "Exactly one option must remain selected.",
    related: ["checkbox-group", "radio-group", "switch"],
    composition:
      "Set indeterminate for partial selection. CheckboxIndicator customizes the mark.",
    accessibility:
      "Associate a visible label and explain which items a parent checkbox affects.",
  },
  "checkbox-cards": {
    purpose: "Present several independently selectable options as cards.",
    intents: ["choose export formats", "multi-select cards", "feature options"],
    useWhen:
      "Options merit supporting text or visual examples and can be combined.",
    avoidWhen: "A mutually exclusive preset needs RadioCards.",
    related: ["checkbox-group", "radio-cards", "image-card"],
    composition:
      "Give each CheckboxCardsItem a stable value and a visible option name.",
    accessibility:
      "Give each option a concise label and expose checked state independently of the card border. Verify Space toggles the focused option.",
  },
  "checkbox-group": {
    purpose: "Manage a collection of checkboxes as one list of values.",
    intents: ["batch selection", "toggle many options", "parent checkbox"],
    useWhen: "Several labeled options contribute to the same selection.",
    avoidWhen: "Unrelated Boolean settings should retain independent state.",
    related: ["checkbox", "checkbox-cards", "fieldset"],
    composition:
      "Place Checkbox controls with distinct values under CheckboxGroup. Name the collection with a FieldsetLegend.",
    accessibility:
      "Give the group a shared legend and each checkbox a distinct name. Report a partially selected parent as indeterminate.",
  },
  code: {
    purpose: "Distinguish inline technical literals from prose.",
    intents: ["token name", "CSS property", "inline code"],
    useWhen: "A property name, identifier or value appears in instructions.",
    avoidWhen: "Editable code needs its own editor and keyboard model.",
    related: ["text", "kbd", "blockquote"],
    accessibility:
      "Keep identifiers as selectable text. If a copy action is available, name what it copies and announce whether copying succeeded.",
  },
  collapsible: {
    purpose: "Reveal or hide one region of optional content.",
    intents: ["advanced settings", "expand details", "single disclosure"],
    useWhen: "One region has independent expanded state.",
    avoidWhen: "Several related sections need coordinated disclosure behavior.",
    related: ["accordion", "inspector", "fieldset"],
    composition:
      "Pair CollapsibleTrigger and CollapsiblePanel under the same root. Keep the trigger available when closed.",
    accessibility:
      "Use a named trigger whose expanded state follows the panel. If closing removes the focused control, move focus back to the trigger.",
  },
  "color-area": {
    purpose: "Choose saturation and brightness on a two-axis field.",
    intents: ["saturation brightness", "color square", "custom color controls"],
    useWhen: "A custom picker already supplies hue and needs a spatial input.",
    avoidWhen: "A complete editor needs notation and channels.",
    related: ["color-slider", "color-picker", "color-picker-model"],
    composition: "Pair ColorArea with hue and opacity controls.",
    accessibility:
      "Provide labels for both axes. Arrow keys adjust them and Shift increases the step.",
    host: "Restore the starting value on cancellation.",
  },
  "color-picker": {
    purpose:
      "Edit one color using a visual field and numeric or textual notation.",
    intents: [
      "pick fill color",
      "eyedropper",
      "opacity",
      "Display P3",
      "OKLCH",
    ],
    useWhen: "Users need to change a CSS color or inspect its channels.",
    avoidWhen: "Multiple fills or gradient stops need a paint editor.",
    related: ["color-picker-model", "color-swatch", "paint-editor"],
    composition:
      "Use format for the editing notation and outputFormat for the serialized color.",
    host: "Keep the authored color through previews and restore it on cancellation. Retain manual input when sampling is unavailable.",
    accessibility:
      "Label channels and units and provide editable values alongside the visual field. Announce invalid notation and keep manual entry available without an eyedropper.",
  },
  "color-picker-model": {
    purpose: "Read, transform and serialize colors without React.",
    intents: [
      "parse CSS color",
      "convert color spaces",
      "gamut fallback",
      "rewrite alpha",
      "headless color conversion",
      "convert Display P3 to OKLCH",
      "mix colors without React",
      "serialize CSS colors",
      "preserve wide gamut",
      "calculate sRGB fallback",
    ],
    useWhen:
      "An importer or custom picker needs the same color math as the controls.",
    avoidWhen: "Only a visual preview is needed.",
    related: ["color-picker", "color-area", "color-swatch"],
    composition:
      "Parse with readPickerColor before using displayP3Of or oklchOf. Use gamutFallbacks for narrower representations, mixPickerColors for interpolation and writeColor for serialization.",
    host: "Preserve unclamped linear components through wide-gamut edits. Early conversion to sRGB loses information.",
    accessibility:
      "Return textual color values to the UI and expose any gamut conversion in words. A swatch alone cannot explain a change in representation.",
  },
  "color-slider": {
    purpose: "Adjust hue or opacity along one track.",
    intents: ["hue strip", "alpha slider", "opacity track"],
    useWhen: "A color panel needs a channel with its own gradient.",
    avoidWhen: "A general numeric quantity belongs in Slider.",
    related: ["color-area", "color-picker", "slider"],
    accessibility:
      "Provide a channel-specific label. Arrow keys make small adjustments and Page keys make larger ones.",
    host: "Restore the previous channel value on cancellation.",
  },
  "color-swatch": {
    purpose: "Preview a color or paint over a transparency grid.",
    intents: ["fill chip", "gradient sample", "alpha preview"],
    useWhen: "Users need to recognize paint in a compact row.",
    avoidWhen: "The user needs to edit a color directly.",
    related: ["color-picker", "paint-editor", "button"],
    composition:
      "Pass a CSS color as value and optional background properties as paint. Wrap the sample in a trigger for interaction.",
    accessibility:
      'Label the enclosing control. For a standalone meaningful sample use role="img" and an accessible name.',
  },
  combobox: {
    purpose: "Select known items from searchable results.",
    intents: [
      "filter options",
      "asset selector",
      "multi-select chips",
      "searchable dropdown",
    ],
    useWhen: "Typing helps locate an item in a large catalog.",
    avoidWhen: "A free-form query may be submitted without a match.",
    related: ["autocomplete", "select", "property-token-combobox"],
    composition:
      "Combine ComboboxInput and ComboboxPopup with ComboboxList and ComboboxItem. Use ComboboxChips and ComboboxChip for multiple values.",
    host: "Preserve item identity across filtering and distinguish loading, empty results and failures.",
    accessibility:
      "Label the search input and give every option readable text. Check arrow navigation, Enter selection, Escape dismissal and keyboard removal of selected chips.",
  },
  "comment-peek": {
    purpose: "Preview a thread’s opening comment beside its pin.",
    intents: [
      "comment preview",
      "review annotation",
      "thread excerpt",
      "conversation summary",
      "hover a comment marker",
    ],
    useWhen: "Reviewers need context without opening a conversation.",
    avoidWhen: "Replying and resolving require a full thread surface.",
    related: ["comment-pin", "avatar", "popover"],
    composition:
      "Place CommentPeek in the pin wrapper and compose its header, author, time and body.",
    accessibility:
      "Connect the pin with aria-describedby and expose the preview on focus.",
  },
  "comment-pin": {
    purpose: "Mark a review thread at a point on the artwork.",
    intents: ["place comment marker", "unread comment", "resolved thread"],
    useWhen: "A canvas needs a selectable anchor with a person or count.",
    avoidWhen: "Users need to read or edit the entire conversation.",
    related: ["comment-peek", "canvas-selection", "tool-hint"],
    composition:
      "Compose CommentPinAvatar or CommentPinCount and reflect selected, resolved and unread states.",
    accessibility: "Name the thread and provide a keyboard route to it.",
    host: "Map document coordinates through zoom and pan. Own placement, focus restoration and thread persistence.",
  },
  "constraint-controls": {
    purpose: "Specify how a layer responds when its parent resizes.",
    intents: [
      "pin left and right",
      "resize constraints",
      "center or scale children",
    ],
    useWhen: "An object has independent horizontal and vertical constraints.",
    avoidWhen: "A flex layout distributes its children.",
    related: ["alignment-picker", "layout-properties", "inspector"],
    composition:
      "Use ConstraintControls for a complete field or ConstraintPicker and ConstraintPreview for a custom arrangement.",
    host: "Apply changes in your layout engine and preserve untouched axes across mixed selections.",
    accessibility:
      "Name horizontal and vertical constraints separately. Describe mixed values and make edge, center and scale options available without relying on the diagram.",
  },
  "context-menu": {
    purpose: "Open commands for a particular target.",
    intents: ["right click layer", "canvas context menu", "contextual actions"],
    useWhen:
      "Commands depend on the layer or region under the pointer or focus.",
    avoidWhen: "A frequent command should remain directly visible.",
    related: ["menu", "toolbar", "layer-tree"],
    composition:
      "Wrap the target with ContextMenuTrigger and organize commands in ContextMenuPopup.",
    accessibility:
      "Provide a visible menu button for touch and keyboard access.",
    host: "Retain the target when opening the menu so commands affect the correct selection.",
  },
  "data-list": {
    purpose: "Present labeled values as compact read-only metadata.",
    intents: ["file details", "asset metadata", "key value summary"],
    useWhen: "A single object has several attributes to scan.",
    avoidWhen: "Values need editing or comparison across records.",
    related: ["property-list", "table", "text"],
    composition:
      "Pair DataListLabel and DataListValue inside each DataListItem.",
    accessibility:
      "Keep each label next to its associated value in reading order. Include units and textual equivalents for icons or swatches.",
  },
  "design-file-panel": {
    purpose: "Combine page navigation and a document layer hierarchy.",
    intents: [
      "pages and layers",
      "file navigator",
      "rename page",
      "layer search",
    ],
    useWhen: "An editor needs a file panel with page and layer controls.",
    avoidWhen: "A standalone hierarchy only needs LayerTree.",
    related: ["layer-tree", "design-property-inspector", "sidebar"],
    composition:
      "Use DesignFileContents to coordinate DesignFilePageList, layer tools and the tree viewport.",
    host: "Supply stable IDs. Persist renames through onRenameSubmit and clear the controlled rename state on cancellation.",
    accessibility:
      "Distinguish page navigation from the layer tree by name. Offer rename from a keyboard-accessible menu and restore focus to the page row after commit or cancel.",
  },
  "design-property-inspector": {
    purpose: "Assemble a selection-aware design sidebar.",
    intents: ["selection inspector", "design sidebar", "read only properties"],
    useWhen:
      "The sidebar needs selection identity, header actions and grouped property controls.",
    avoidWhen: "A small form only needs Inspector or PropertyList.",
    related: ["inspector", "property-list", "design-file-panel"],
    composition:
      "Use DesignSelectionHeader, DesignSelectionProperties and DesignPropertySection for custom arrangements.",
    host: "Change selectionKey with the edit target. Supply sections and honor readOnly in custom actions.",
    accessibility:
      "Name the region for the selection and its section headings. Expose read-only and mixed states in words and preserve focus when a property refreshes.",
  },
  dialog: {
    purpose: "Open a focused task in a labeled popup.",
    intents: ["modal settings", "export dialog", "split preferences"],
    useWhen:
      "A discrete task needs space while retaining the editor underneath.",
    avoidWhen: "A short anchored adjustment fits in a popover.",
    related: ["alert-dialog", "popover", "drawer"],
    composition:
      "Compose DialogTrigger, DialogPopup, DialogTitle and DialogClose. Use DialogSplitNav and DialogSplitContent for preferences.",
    accessibility:
      "Provide a title and an obvious close action. Restore focus to a meaningful target after dismissal.",
  },
  "dock-layout": {
    purpose:
      "Validate and transform a serializable layout of split groups and tabs.",
    intents: [
      "restore workspace",
      "move dock tab",
      "validate saved layout",
      "headless docking",
      "validate a persisted workspace",
      "compute tab placement",
      "rebuild a saved dock tree",
      "move a tab without rendering",
      "restore a fixed canvas",
    ],
    useWhen:
      "Commands or persistence code need workspace operations without rendering.",
    avoidWhen: "A fixed two-pane resize only needs SplitPane.",
    related: ["dock-workspace", "split-pane"],
    composition:
      "Check destinations with canPlaceDockTab, apply moveDockTab and inspect the result with dockGroups or dockLeaves.",
    host: "Pass the saved data and available panel IDs to isDockLayout. Use restoreDockSurface to return a previously tabbed panel to a fixed work surface.",
    accessibility:
      "Make the same valid move targets available to keyboard commands and pointer drops. Return the active panel ID to the view so it can restore focus after a move.",
  },
  "dock-workspace": {
    purpose: "Render a controlled workspace of movable tabs and split panels.",
    intents: [
      "dock inspector",
      "rearrange tool panels",
      "workspace tabs",
      "reset workspace",
      "render dockable panels",
      "build a tabbed workspace",
      "dock tool panes in groups",
      "rearrange panels with the keyboard",
      "split editor panels",
    ],
    useWhen: "Users can arrange multiple panels and restore a workspace.",
    avoidWhen:
      "A single boundary needs SplitPane or a headless command only needs dock-layout.",
    related: ["dock-layout", "split-pane", "tabs"],
    composition:
      "Supply panels and layout, apply onLayoutChange and offer onReset for recovery.",
    accessibility:
      "Name each panel and localize arrangement commands so moving tabs does not require dragging.",
    host: "Persist layout separately from panel content and handle unavailable panels on restore.",
  },
  drawer: {
    purpose: "Reveal a side panel or bottom sheet from a screen edge.",
    intents: ["mobile inspector", "bottom sheet", "slide out panel"],
    useWhen: "A temporary panel should reclaim its space when closed.",
    avoidWhen:
      "A permanently visible resizable pane belongs in the workspace layout.",
    related: ["dialog", "split-pane", "app-shell"],
    composition:
      "Compose DrawerTrigger, DrawerPopup, DrawerTitle and DrawerClose. Place final actions in DrawerFooter.",
    accessibility: "Keep a close button available alongside swipe dismissal.",
  },
  empty: {
    purpose: "Explain why a region has no content and offer a next step.",
    intents: ["empty file browser", "no search results", "first project"],
    useWhen: "A successful load produced no items.",
    avoidWhen: "Loading is incomplete or a failed request needs recovery.",
    related: ["skeleton", "callout", "button"],
    composition:
      "Use EmptyTitle with optional EmptyIcon, EmptyDescription and EmptyActions. Offer creation or reset filters according to the cause.",
    accessibility:
      "Use a heading that identifies the empty region. After a search returns no results, keep focus in the search field and announce the result count.",
  },
  field: {
    purpose: "Connect a control to its label, help and validation errors.",
    intents: ["label a field", "show invalid input", "validation message"],
    useWhen: "A single control needs accessible context and feedback.",
    avoidWhen: "A shared legend must name a group of fields.",
    related: ["fieldset", "form", "input"],
    composition:
      "Place FieldLabel, the control, FieldDescription and FieldError inside Field. Use the field name to match server errors.",
    accessibility:
      "Keep the label visible after typing and describe the correction in the error.",
  },
  fieldset: {
    purpose: "Name and optionally disable several related fields together.",
    intents: ["group controls", "section legend", "disable form section"],
    useWhen: "Several controls answer parts of one question.",
    avoidWhen: "A visual section contains unrelated actions or navigation.",
    related: ["field", "form", "checkbox-group"],
    composition:
      "Use FieldsetLegend for the collection and separate FieldLabel elements for individual inputs.",
    accessibility:
      "Use a visible legend for the shared question and distinct labels for individual choices. Explain why a disabled group is unavailable outside the disabled controls.",
  },
  "file-card": {
    purpose: "Display a navigable grid of selectable file previews.",
    intents: [
      "asset browser",
      "project thumbnails",
      "range selection",
      "open document",
    ],
    useWhen:
      "Visual recognition matters and opening must remain distinct from selection.",
    avoidWhen: "Dense file metadata is easier to compare in rows.",
    related: ["file-table", "image-card", "aspect-ratio"],
    composition:
      "Compose FileCardGrid with FileCardMedia, FileCardTitle and optional FileCardTrailing. Use FileCardSkeleton during loading.",
    accessibility:
      "Arrow keys move focus, Space toggles selection and Enter opens a file.",
    host: "Keep file IDs stable and route onOpen separately from selection changes.",
  },
  "file-table": {
    purpose: "Browse and select files in a keyboard-navigable table.",
    intents: ["file list", "details view", "select file range"],
    useWhen: "People compare file metadata and open or select rows.",
    avoidWhen: "An arbitrary dataset needs ordinary table semantics.",
    related: ["file-card", "table", "menu"],
    composition:
      "Give each FileTableRow its fileId. Connect selectedIds and onSelectedIdsChange to the same selection as the grid view.",
    accessibility:
      "Use Up and Down for focus, Space to toggle and Enter to open.",
  },
  "floating-panel": {
    purpose: "Provide a raised surface for controls over the work area.",
    intents: ["floating toolbar", "canvas HUD", "overlay panel"],
    useWhen:
      "A persistent control group needs a visual boundary above artwork.",
    avoidWhen:
      "An anchored overlay must position itself or dismiss on outside interaction.",
    related: ["toolbar", "popover", "card"],
    composition: "Place Toolbar or other controls inside FloatingPanel.",
    host: "Position the panel and keep it clear of active content, zoom controls and safe areas.",
    accessibility:
      "The surface has no implicit dialog behavior. Name the toolbar or region it contains and ensure it does not cover focused controls when zoomed.",
  },
  "font-picker": {
    purpose: "Choose a font family from document fonts, catalogs or tokens.",
    intents: [
      "typeface search",
      "upload font",
      "font token",
      "mixed typography",
    ],
    useWhen: "An inspector needs to preview and switch font families.",
    avoidWhen: "The choice is a numeric font size or a discrete weight.",
    related: ["property-token", "combobox", "layout-properties"],
    composition:
      "Use documentFonts, catalog and tokens to distinguish sources. Reflect mixed when selected layers disagree.",
    host: "Load and license font resources in the host. Wire onUpload and distinguish unavailable catalogs from empty results.",
    accessibility:
      "Expose family names as readable text even when previews fail. Label the search and upload controls and distinguish an unavailable font catalog from no matches.",
  },
  form: {
    purpose: "Coordinate named fields, submission and validation feedback.",
    intents: ["submit settings", "server field errors", "validate form"],
    useWhen: "Several fields are validated and submitted as a unit.",
    avoidWhen: "An inspector previews each edit independently.",
    related: ["field", "fieldset", "button"],
    composition:
      "Group named Field controls and use a submit Button. Present server errors through FieldError.",
    host: "Own the save operation and preserve entered values on failure.",
    accessibility:
      "Label each field and identify validation errors in text. On a rejected submission, make the first invalid field or a linked error summary easy to reach.",
  },
  "gradient-pane": {
    purpose: "Edit a gradient’s type, angle, stops and selected color.",
    intents: [
      "gradient settings",
      "add a color stop",
      "stop percentage",
      "custom gradient popup",
      "reverse stops",
      "edit stop opacity",
      "rotate gradient",
    ],
    useWhen:
      "A paint popup needs a dedicated gradient pane with a custom stop picker.",
    avoidWhen: "An inline ramp or complete stack of fills is the primary task.",
    related: ["paint-editor", "paint-picker", "color-picker"],
    composition:
      "Supply renderColorPicker to edit a stop beside its row. Control the active stop with selectedStopId and onSelectedStopChange.",
    host: "Keep stop IDs stable as positions cross. Use onChange for previews and onCommit for final edits.",
    accessibility:
      "Provide named position and opacity inputs for each stop. Keep the selected stop identifiable when stops share an offset and restore focus after removal.",
  },
  "grid-backdrop": {
    purpose: "Place a decorative dot or line pattern behind content.",
    intents: ["dotted background", "grid texture", "empty canvas illustration"],
    useWhen: "A positioned container needs visual context behind its content.",
    avoidWhen: "A document grid must follow zoom, pan, rulers or snapping.",
    related: ["canvas-selection", "empty", "grid-size-picker"],
    accessibility: "Keep the decorative pattern out of the focus order.",
    host: "Use the renderer for precise document-space guides.",
  },
  "grid-size-picker": {
    purpose: "Choose the column and row count of a layout grid.",
    intents: ["grid dimensions", "auto rows", "choose tracks"],
    useWhen:
      "A compact matrix can express fixed columns and fixed or automatic rows.",
    avoidWhen:
      "A cell needs alignment or a document needs a visual background.",
    related: ["alignment-picker", "layout-properties", "grid-backdrop"],
    composition:
      'Use rows set to "auto" for content-driven growth and onOpenSettings for detailed track options.',
    accessibility:
      "Describe the current column and row counts on the trigger, including automatic rows. Offer numeric controls for sizes that are difficult to choose in the matrix.",
  },
  heading: {
    purpose: "Give pages and regions a semantic heading.",
    intents: ["section title", "document outline", "heading level"],
    useWhen: "Text introduces a navigable section of content.",
    avoidWhen: "A field label or visual emphasis alone is needed.",
    related: ["text", "page-header", "field"],
    composition:
      "Choose the heading level from document structure and its visual size independently.",
    accessibility:
      "Choose a semantic heading level that follows its parent section. Preserve the document outline when changing the visual type scale.",
  },
  "image-card": {
    purpose:
      "Present illustrated content with an optional primary destination.",
    intents: ["template gallery", "illustrated card", "video cover"],
    useWhen: "An image or video introduces content and supporting actions.",
    avoidWhen: "A selectable file browser needs keyboard range selection.",
    related: ["file-card", "image-panel", "inset"],
    composition:
      "Use ImageCardMedia, ImageCardBody and ImageCardActions. ImageCardTarget can extend a heading link or button over the card.",
    accessibility:
      "Keep secondary controls outside the primary link and label meaningful media.",
  },
  "image-panel": {
    purpose: "Accept an image through a chooser or drop zone.",
    intents: ["upload image", "replace photo", "drop files", "generate image"],
    useWhen: "A user should supply or replace image content.",
    avoidWhen: "Existing assets only need browsing and selection.",
    related: ["image-card", "file-card", "paint-picker"],
    composition:
      "Set accept and multiple for the chooser. Use src and fit for a preview and onMake for an optional generation action.",
    accessibility: "Keep file selection available without dragging.",
    host: "Validate accepted files, upload them and report progress or failure. onFiles supplies the selected files.",
  },
  input: {
    purpose: "Collect one line of editable text.",
    intents: [
      "rename layer",
      "single line input",
      "unit suffix",
      "search field",
    ],
    useWhen:
      "A short value needs a text cursor and optional inline adornments.",
    avoidWhen: "Text spans multiple lines or numeric stepping is required.",
    related: ["field", "text-area", "number-field"],
    composition:
      "Add InputSlot for a prefix, suffix or action. className and style callbacks target the frame. The ref and render target the input.",
    accessibility:
      "Pair with FieldLabel and label interactive slots separately.",
  },
  inset: {
    purpose: "Extend card content to its padded edge.",
    intents: ["full bleed cover", "edge to edge image", "flush card divider"],
    useWhen: "Media should follow the surrounding card’s radius and spacing.",
    avoidWhen:
      "A floating overlay needs positioning or a panel needs layout gutters.",
    related: ["card", "image-card", "layout"],
    composition:
      "Wrap only the edge-to-edge content in Inset so neighboring text retains card padding.",
    accessibility:
      "Keep the wrapper presentational. Check that full-bleed media does not clip captions, interactive hit areas or visible focus rings at the card edge.",
  },
  inspector: {
    purpose: "Build a property sidebar from composable sections and fields.",
    intents: ["custom inspector", "property grid", "selection settings"],
    useWhen:
      "The host determines the selection model, field order and available actions.",
    avoidWhen:
      "A finished design-specific header and selection structure are preferred.",
    related: [
      "design-property-inspector",
      "property-list",
      "layout-properties",
    ],
    composition:
      "Compose InspectorHeader and InspectorContent with InspectorSection, InspectorGrid and InspectorField.",
    accessibility: "Name the landmark with aria-label or aria-labelledby.",
    host: "Reset transient drafts when the edit target changes.",
  },
  item: {
    purpose: "Compose a list row with media, text and trailing actions.",
    intents: ["settings row", "connection item", "person list"],
    useWhen: "A row needs a consistent layout with flexible content.",
    avoidWhen: "Rows need tree, menu or selectable file behavior.",
    related: ["file-table", "menu", "layer-tree"],
    composition:
      "Arrange ItemMedia, ItemContent and ItemActions. Group homogeneous items in ItemGroup.",
    accessibility:
      "Set list semantics only for a real list. Keep secondary actions outside the primary interactive target.",
  },
  kbd: {
    purpose: "Display a keyboard shortcut or alternative key sequence.",
    intents: ["shortcut legend", "key combination", "keyboard reference"],
    useWhen: "A menu or hint needs a readable representation of keys.",
    avoidWhen: "A shortcut must be registered or an action activated.",
    related: ["tool-hint", "menu", "tooltip"],
    composition:
      "Use KbdList, KbdListItem, KbdListKeys and KbdListOr for multiple bindings.",
    host: "Bind the command in the host and display the platform’s actual shortcut.",
    accessibility:
      "Give symbol-only shortcuts a spoken equivalent with platform-specific modifier names. Keep the command reachable without memorizing its shortcut.",
  },
  "layer-tree": {
    purpose: "Navigate, select, rename and reorder a hierarchy of layers.",
    intents: [
      "layers panel",
      "organize folders",
      "layer z-order",
      "tree selection",
      "reparent layers",
      "virtualized hierarchy",
      "rename a layer",
      "expand and collapse groups",
      "drag to reorder children",
      "move layers between parents",
      "multi-select nested objects",
      "keyboard navigation in a hierarchy",
      "lock or hide layers",
    ],
    useWhen: "A nested document needs keyboard navigation and editable rows.",
    avoidWhen: "Only a move plan is needed without rendering a tree.",
    related: ["layer-tree-model", "layer-tree-value", "design-file-panel"],
    composition:
      "Supply items and stable IDs. Use renderIcon, renderLabel and renderActions for row content. Set viewportHeight for windowed rows.",
    accessibility:
      "Give the tree a name and label row actions. Use focusItem to reach an unmounted row or revealItem to scroll without stealing focus.",
    host: "Control expanded IDs through onExpandedChange. Use onItemsChange for a replacement list or handle onItemChange and onMove as document commands. Use canMove to veto invalid drops.",
  },
  "layer-tree-model": {
    purpose: "Index a hierarchy and plan subtree moves without rendering.",
    intents: [
      "headless layer tree",
      "validate drop target",
      "move siblings",
      "compute visible rows",
      "plan subtree moves without React",
      "validate reparenting",
      "prevent ancestor cycles",
      "validate a scene graph move",
      "index a hierarchy",
      "compute visible descendants",
      "move selected siblings together",
    ],
    useWhen:
      "Menus, keyboard commands and drag targets must agree on valid moves.",
    avoidWhen: "A complete keyboard-navigable tree is needed.",
    related: ["layer-tree", "design-file-panel"],
    composition:
      "Use indexLayers and visibleLayers for expanded and selected IDs. Reuse createLayerMovePlanner across candidate drops. resolveLayerMove returns an updated list or null for an invalid move.",
    host: "Preserve stable parent IDs and sibling order. Recompute the plan after the document changes and apply a valid move atomically.",
    accessibility:
      "Use the visible row order for keyboard traversal. If collapsing an ancestor hides the focused row, return focus to that ancestor and retain the selection separately.",
  },
  "layer-tree-value": {
    purpose: "Edit a compact trailing value inside a layer row.",
    intents: ["inline layer value", "edit tree metadata", "commit on blur"],
    useWhen: "A row has a secondary value distinct from its name.",
    avoidWhen:
      "The edit renames the layer itself or needs a full numeric scrubber.",
    related: ["layer-tree", "number-field"],
    composition:
      "Place LayerTreeValue in renderActions and forward the row’s tabIndex.",
    accessibility: "Pass a meaningful label for the editable value.",
    host: "onCommit receives a changed nonempty value on Enter or blur.",
  },
  layout: {
    purpose: "Arrange controls in a stack, inline flow or grid.",
    intents: ["vertical stack", "horizontal row", "form columns", "spacing"],
    useWhen: "Editor chrome needs consistent arrangement and spacing.",
    avoidWhen:
      "The operation changes document layout properties or allows pane resizing.",
    related: ["layout-properties", "split-pane", "inset"],
    composition:
      "Use Stack for vertical groups, Inline for adjacent controls and Grid for aligned tracks.",
    accessibility: "Keep DOM order consistent with reading and keyboard order.",
  },
  "layout-properties": {
    purpose:
      "Edit measurements and auto layout with previews, relative expressions and mixed values.",
    intents: [
      "scrub width",
      "relative math",
      "mixed selection",
      "lock aspect ratio",
      "resize a frame",
      "maintain proportions",
      "auto layout",
      "edit multiple numeric values",
      "change clip duration",
      "adjust timeline time in seconds",
      "mixed opacity",
      "relative percentage change",
      "nudge multiple values",
      "preview and undo a single edit",
      "cancel a scrub",
    ],
    useWhen:
      "Selected objects have different measurements, opacity percentages or clip durations and need the same relative operation while preserving their differences.",
    avoidWhen:
      "A single ordinary numeric field needs no document edit lifecycle.",
    related: ["number-field", "alignment-picker", "constraint-controls"],
    composition:
      "Use PropertyNumber with value set to null for mixed values. Supply expressions with the unit and handle onRelativeEdit for math or keyboard nudges. Use LayoutDimensions for linked sizes and AutoLayoutControls for arrangement.",
    accessibility:
      "Provide labels and units. Use onInvalidExpression for actionable feedback.",
    host: "Capture the original values and selected IDs at gesture start. Evaluate each expression against each original with evaluateRelativeEdit. Reject the entire edit if any result is null. Keep previews out of history, cancel by restoring originals and commit one undo step.",
  },
  link: {
    purpose: "Navigate to a resource using link semantics.",
    intents: ["open documentation", "inline navigation", "external URL"],
    useWhen:
      "A destination should support browser navigation and opening in a new tab.",
    avoidWhen: "Activation runs a mutation or toggles state.",
    related: ["button", "tab-nav", "navigation-menu"],
    composition:
      "Use a meaningful destination and preserve href when composing a router link.",
    accessibility:
      "Choose text that identifies the destination independently of surrounding prose.",
  },
  "loading-screen": {
    purpose: "Indicate that a whole document is opening.",
    intents: ["launch editor", "opening file", "document loading progress"],
    useWhen: "The workspace cannot be used until initialization completes.",
    avoidWhen:
      "A small region can display a skeleton while other controls remain usable.",
    related: ["skeleton", "progress", "spinner"],
    composition:
      "Supply label and an optional brand mark. A numeric value gives percentage progress, null shows indeterminate progress and omission shows only the mark.",
    accessibility:
      "Supply a label naming what is opening. Expose indeterminate progress while the amount is unknown and move focus to usable content once ready.",
  },
  menu: {
    purpose: "Group commands and settings behind a trigger.",
    intents: ["overflow actions", "export options", "command submenu"],
    useWhen: "A trigger opens actions for the current context.",
    avoidWhen: "The user is choosing one persistent form value.",
    related: ["context-menu", "menubar", "select"],
    composition:
      "Compose MenuTrigger, MenuPopup and MenuItem. Use MenuLinkItem for navigation and checkbox or radio items for settings.",
    accessibility: "Name icon triggers and keep submenu labels descriptive.",
    host: "MenuShortcut displays a hint. Register the actual command separately.",
  },
  menubar: {
    purpose: "Arrange several application command menus in one keyboard group.",
    intents: ["File Edit View", "desktop menu bar", "application commands"],
    useWhen: "A desktop editor exposes several related menus at once.",
    avoidWhen: "Only one overflow menu or a row of navigation links is needed.",
    related: ["menu", "toolbar", "navigation-menu"],
    composition:
      "Use a MenubarMenu with a MenubarTrigger and MenubarPopup for each category. Group related items and display keyboard shortcuts.",
    accessibility:
      "Name the command bar and verify arrow navigation across menus. Escape should close submenus in order and return focus to the invoking command.",
  },
  meter: {
    purpose: "Show a measured level within a known range.",
    intents: ["storage quota", "memory usage", "capacity indicator"],
    useWhen: "A current quantity is meaningful relative to its bounds.",
    avoidWhen: "A task is advancing toward completion.",
    related: ["progress", "data-list"],
    composition: "Pair MeterLabel and MeterValue with the bounded measurement.",
    accessibility:
      "Expose units and explain significant thresholds without relying on color.",
  },
  "navigation-menu": {
    purpose: "Organize links to application destinations.",
    intents: ["sidebar navigation", "nested links", "current page"],
    useWhen: "The user moves among pages or nested sections.",
    avoidWhen:
      "Commands mutate the current document or tabs switch local panels.",
    related: ["sidebar", "tab-nav", "menubar"],
    composition:
      "Compose NavigationMenuList, NavigationMenuItem and NavigationMenuLink. Nest lists under their parent items.",
    host: "Use the router to determine the current destination and preserve real link targets.",
    accessibility:
      "Name the navigation landmark and mark the current destination. Ensure collapsed icons retain link names and nested links remain reachable by keyboard.",
  },
  "number-field": {
    purpose: "Enter, step or scrub a numeric value.",
    intents: ["stepper", "numeric input", "scrub value", "unit formatting"],
    useWhen:
      "A single quantity needs bounds, precision or localized formatting.",
    avoidWhen: "Relative edits across a mixed selection need PropertyNumber.",
    related: ["layout-properties", "slider", "field"],
    composition:
      "Add NumberFieldDecrement, NumberFieldIncrement or NumberFieldScrubArea. The ref targets the visible input and stateful styles apply to the frame.",
    accessibility:
      "Provide an accessible name and keep direct entry available alongside scrubbing.",
    host: "Use onValueChange for previews and onValueCommitted for completed edits. Handle null when the input is cleared.",
  },
  "otp-field": {
    purpose: "Enter a one-time code as a sequence of characters.",
    intents: ["verification code", "passcode input", "one time password"],
    useWhen: "A short verification code has a known length.",
    avoidWhen: "A normal password or free-form text belongs in Input.",
    related: ["input", "field", "form"],
    composition:
      "Compose OTPFieldInput cells and optional OTPFieldSeparator groups under OTPField.",
    accessibility:
      "Name the complete field and associate validation errors with it.",
    host: "Verify the code and manage expiration and resend actions in the host.",
  },
  "overlay-scope": {
    purpose: "Direct portaled overlays to a chosen container.",
    intents: [
      "portal mount",
      "embedded editor",
      "scope popups",
      "themed portal",
      "contain floating content",
    ],
    useWhen:
      "An embedded region needs a portal destination different from its surrounding provider.",
    avoidWhen: "ThemeProvider already places popups in the correct region.",
    related: ["theme-provider", "popover", "dialog"],
    composition:
      "Wrap the relevant subtree with OverlayScope and pass container. An explicit popup container takes precedence.",
    host: "Keep the destination mounted and inside the intended theme and focus boundary.",
    accessibility:
      "Choose a destination outside hidden or inert regions. Test Tab, Escape and focus return across nested popups, especially inside a modal.",
  },
  "page-header": {
    purpose: "Align a page title with its primary actions.",
    intents: ["document header", "page title", "top actions"],
    useWhen:
      "A destination needs an identifying title and page-level controls.",
    avoidWhen:
      "Navigation already identifies the destination or a sidebar only needs a section heading.",
    related: ["heading", "toolbar", "app-shell"],
    composition:
      "Use PageHeaderTitle for the title and PageHeaderActions for the action group.",
    accessibility:
      "Keep the title in the heading hierarchy and give icon-only page actions distinct names. Follow the visible action order in the DOM.",
  },
  "paint-editor": {
    purpose: "Edit ordered fills, token colors and gradient stops.",
    intents: [
      "paint stack",
      "gradient fill editor",
      "reorder fills",
      "opacity",
      "edit gradient stops",
      "reorder gradient stops",
      "preview fill changes",
      "undo a paint edit",
      "bind a color token",
    ],
    useWhen:
      "Users can combine paints or manipulate stops directly in an inspector.",
    avoidWhen: "Only a single CSS color needs editing.",
    related: [
      "paint-picker",
      "gradient-pane",
      "color-picker",
      "property-token",
    ],
    composition:
      "Use PaintEditor for the stack or compose PaintList, PaintRow, PaintColorField and PaintGradientBar. Paints are topmost first.",
    accessibility:
      "Keep stop fields reachable alongside the ramp. Arrows move a focused stop and Delete removes it.",
    host: "Preserve paint and stop IDs, including coincident stops. Handle onEdit preview, commit and cancel as one transaction. Store only committed changes in undo history.",
  },
  "paint-picker": {
    purpose: "Frame a popup that switches among paint editing panes.",
    intents: [
      "fill popover",
      "paint type switcher",
      "blend menu",
      "image fill",
      "shader picker",
    ],
    useWhen:
      "A compact popup needs custom and token tabs or multiple paint types.",
    avoidWhen: "A persistent inline stack already fits in the inspector.",
    related: [
      "paint-editor",
      "color-picker",
      "gradient-pane",
      "image-panel",
      "shader-catalog",
    ],
    composition:
      "Place PaintPickerPopup inside a Popover. Supply pane content and paintTypes for the enabled modes. Use PaintPickerImagePane for an image surface.",
    host: "Connect tab, paint and blend choices to the selected fill. Supply the actual image, shader or token data.",
    accessibility:
      "Label the popup and paint type controls. Give each pane a clear name and return focus to the originating fill control after dismissal.",
  },
  popover: {
    purpose: "Anchor interactive content to a trigger.",
    intents: ["quick settings", "anchored editor", "inspector popup"],
    useWhen:
      "A short contextual edit should keep the surrounding document visible.",
    avoidWhen:
      "The content is only a hint or the task needs a blocking decision.",
    related: ["tooltip", "dialog", "menu"],
    composition:
      "Compose PopoverTrigger with PopoverPopup. Use PopoverTitle, PopoverDescription and PopoverClose as needed.",
    accessibility:
      "Use a focusable named trigger and return focus when the popup closes.",
    host: "Decide whether dismissal commits or cancels the current draft.",
  },
  "preview-card": {
    purpose: "Show a richer preview of a link destination on hover or focus.",
    intents: ["link preview", "hover card", "preview linked asset"],
    useWhen: "A destination benefits from context before navigation.",
    avoidWhen: "Users need to operate controls inside the preview.",
    related: ["link", "tooltip", "popover"],
    composition:
      "Pair PreviewCardTrigger and PreviewCardPopup. Preserve the destination when composing the link with render.",
    accessibility:
      "Make essential information available from the destination without requiring hover.",
  },
  progress: {
    purpose: "Report completion of an ongoing task.",
    intents: ["upload progress", "export percentage", "indeterminate progress"],
    useWhen: "Work is underway and a completion indicator helps.",
    avoidWhen: "A stable measured quantity such as used storage needs Meter.",
    related: ["meter", "loading-screen", "spinner"],
    composition:
      "Combine ProgressLabel and ProgressValue with Progress. Use a null value when completion cannot be estimated.",
    accessibility:
      "Give the operation a name and communicate failures separately.",
  },
  "property-list": {
    purpose: "Align editable labels and values in compact rows.",
    intents: ["property rows", "key value editor", "inspector labels"],
    useWhen: "Several property controls share the same label column.",
    avoidWhen:
      "Metadata is read-only or the interface needs a full section hierarchy.",
    related: ["inspector", "data-list", "layout-properties"],
    composition:
      "Compose PropertyLabel and PropertyValue in each PropertyRow under PropertyList.",
    accessibility:
      "Use htmlFor for one input. Name a group of related controls with aria-labelledby and give each control its own label.",
  },
  "property-token": {
    purpose:
      "Show a token chooser alongside a literal property editor and expose the binding state.",
    intents: [
      "link style variable",
      "detach token",
      "missing token",
      "literal fallback",
      "choose a design token",
      "token picker field",
      "bind a property in the inspector",
      "switch between token and literal",
      "show a missing binding",
    ],
    useWhen:
      "A property can switch between a literal editor and a token reference.",
    avoidWhen: "Only a headless binding operation is needed.",
    related: [
      "property-token-model",
      "property-token-combobox",
      "paint-editor",
    ],
    composition:
      "Create a binding with useTokenBinding and pass it to PropertyTokenField. Use children for the literal editor and color for swatch previews.",
    host: "Persist the authored fallback alongside the token ID and expose missing bindings for repair.",
    accessibility:
      "Announce whether the value is literal, bound or missing. Give the detach action a property-specific name and expose a readable value alongside color previews.",
  },
  "property-token-combobox": {
    purpose: "Combine a numeric editor with a searchable token list.",
    intents: [
      "spacing variable",
      "radius token",
      "numeric token autocomplete",
      "numeric input",
      "searchable variable groups",
      "detach a named measurement",
      "search numeric design tokens",
      "pick a spacing token",
      "filter named sizes",
      "type a number or choose a variable",
    ],
    useWhen: "A field accepts both typed measurements and named values.",
    avoidWhen: "The catalog is a general list unrelated to a numeric property.",
    related: ["property-token", "layout-properties", "combobox"],
    composition:
      "Render PropertyNumber from children and spread the supplied field props onto it.",
    accessibility:
      "ArrowDown opens the list, Enter picks a token, Escape closes and Backspace detaches a bound token.",
    host: "Supply options, load status, selection and detach behavior. Preserve the draft while filtering.",
  },
  "property-token-model": {
    purpose:
      "Resolve, inspect, bind and detach serializable property references.",
    intents: [
      "headless token binding",
      "resolve design token",
      "stale token ID",
      "detach variable",
      "resolve a missing token",
      "fallback when a variable is deleted",
      "detect broken references",
      "keep an authored literal",
      "unbind a property without React",
    ],
    useWhen:
      "A renderer, document command or importer must distinguish literal values, resolved references and deleted tokens without mounting a field.",
    avoidWhen: "The task is displaying a token chooser.",
    related: ["property-token", "property-token-combobox"],
    composition:
      "Use inspectPropertyToken for literal, bound or missing status. resolvePropertyToken returns the effective value. bindPropertyToken and detachPropertyToken produce serializable bindings.",
    host: "Persist value and the optional token ID together. Preserve the authored fallback if the referenced token disappears.",
    accessibility:
      "Preserve missing status for assistive feedback even when the fallback renders correctly. Provide the token name or identifier and effective value to the host.",
  },
  "radio-cards": {
    purpose: "Offer one choice among illustrated or descriptive cards.",
    intents: ["select preset", "template choice", "single select cards"],
    useWhen: "Each alternative needs explanatory text or a visual sample.",
    avoidWhen: "Multiple options may be selected together.",
    related: ["radio-group", "checkbox-cards", "segmented-control"],
    composition:
      "Give each RadioCardsItem a distinct value and visible name. Name the set as one question.",
    accessibility:
      "Use one name for the set and a concise name per card. Verify arrow keys change the checked option and the selected state remains visible without color.",
  },
  "radio-group": {
    purpose: "Choose one mutually exclusive value from visible options.",
    intents: ["single choice", "export quality", "radio buttons"],
    useWhen: "Users benefit from comparing all available choices at once.",
    avoidWhen: "A long list needs search or a smaller footprint.",
    related: ["radio-cards", "select", "checkbox-group"],
    composition:
      "Place labeled Radio controls inside RadioGroup. Use RadioIndicator for a custom mark.",
    accessibility:
      "Name the group and keep its options in a logical arrow-key order.",
  },
  "scroll-area": {
    purpose: "Contain overflow with overlay scrollbars.",
    intents: ["scroll inspector", "overflow region", "custom scrollbars"],
    useWhen:
      "Platform scrollbars interfere with a compact panel and the viewport has a size constraint.",
    avoidWhen:
      "A very long collection needs windowing or native scrolling already works.",
    related: ["layer-tree", "inspector", "split-pane"],
    composition:
      "Use viewportProps for the scrolling element’s attributes or ref.",
    accessibility:
      "Keep keyboard access to offscreen content and avoid nested scrolling on the same axis.",
  },
  "segmented-control": {
    purpose: "Switch one compact value among adjacent choices.",
    intents: ["view mode", "alignment segments", "exclusive toggle"],
    useWhen: "Short options update one setting without managing tab panels.",
    avoidWhen: "Each choice owns a separate content panel or destination.",
    related: ["tabs", "toggle-group", "radio-group"],
    composition:
      "Compose SegmentedControlItem elements with distinct values. Use allowReselect only when reactivating the chosen value has meaning.",
    accessibility: "Name the group and label icon-only segments.",
  },
  select: {
    purpose: "Pick one value from a compact list of options.",
    intents: ["dropdown choice", "select blend mode", "choose preset"],
    useWhen: "The options are known and browsing is sufficient.",
    avoidWhen:
      "A large catalog needs typing or users can submit arbitrary text.",
    related: ["combobox", "autocomplete", "radio-group"],
    composition:
      "Supply items so SelectValue displays labels. Put it inside SelectTrigger and place SelectItem choices in SelectPopup.",
    accessibility:
      "Use a visible field label separate from the current option.",
  },
  separator: {
    purpose: "Separate adjacent groups of content or actions.",
    intents: ["divider", "vertical rule", "section break"],
    useWhen: "Spacing alone does not make the grouping clear.",
    avoidWhen: "The boundary must resize panes or users need a heading.",
    related: ["split-pane", "heading", "toolbar"],
    composition:
      "Choose the separator orientation to match the layout. Use ToolbarSeparator for groups inside Toolbar.",
    accessibility: "Mark purely decorative dividers as decorative.",
  },
  "shader-catalog": {
    purpose: "Browse searchable sections of shader presets.",
    intents: ["effect gallery", "shader search", "material presets"],
    useWhen: "A user picks a visual effect from preview tiles.",
    avoidWhen: "An editor must compile shaders or tune their parameters.",
    related: ["paint-picker", "image-card", "grid-backdrop"],
    composition:
      "Group ShaderCatalogItem previews in ShaderCatalogSection. Supply section headings and preset names.",
    host: "Filter the catalog from query and onQueryChange. Own preview rendering, shader execution and selection state.",
    accessibility:
      "Label the search and section headings. Name each preset independently of its preview and provide a static preview when reduced motion is requested.",
  },
  sidebar: {
    purpose: "Arrange persistent navigation and account controls.",
    intents: ["navigation rail", "project sidebar", "account footer"],
    useWhen: "An application needs a structured start-side navigation area.",
    avoidWhen: "The panel edits selected object properties.",
    related: ["app-shell", "navigation-menu", "inspector"],
    composition:
      "Use SidebarHeader, SidebarContent and SidebarFooter around navigation. Pair with AppShell for responsive toggling.",
    accessibility: "Preserve link names when navigation collapses to icons.",
  },
  skeleton: {
    purpose: "Reserve the shape of content still loading.",
    intents: [
      "loading placeholder",
      "thumbnail skeleton",
      "prevent layout shift",
    ],
    useWhen: "A known layout can remain stable while data arrives.",
    avoidWhen: "The load has completed with no results or a known error.",
    related: ["empty", "loading-screen", "spinner"],
    composition:
      "Match the final dimensions and spacing. Use FileCardSkeleton for a file grid.",
    accessibility:
      "Announce loading once at the region level and keep placeholders out of the tab order.",
  },
  slider: {
    purpose: "Adjust a bounded number or interval with one or more thumbs.",
    intents: ["range input", "adjust opacity", "trim interval"],
    useWhen: "Visual adjustment across a finite range is useful.",
    avoidWhen:
      "Users primarily type exact measurements or relative expressions.",
    related: ["number-field", "color-slider", "layout-properties"],
    composition:
      "Use thumbLabel to name generated thumbs. Compose SliderControl, SliderTrack, SliderIndicator and SliderThumb for a custom track.",
    accessibility:
      "Give each range endpoint a distinct name and pair with a numeric field when exact entry matters.",
    host: "Keep rapid value changes out of history until the gesture commits.",
  },
  spinner: {
    purpose: "Indicate brief ongoing work in place.",
    intents: ["saving indicator", "busy action", "short wait"],
    useWhen: "A small region or action is busy without measurable progress.",
    avoidWhen: "A document is opening or a task reports real progress.",
    related: ["button", "progress", "skeleton"],
    composition:
      "Use the loading prop when Button already owns the busy state.",
    accessibility:
      "Provide an accessible status in the surrounding control or region. Avoid duplicate announcements.",
  },
  "split-pane": {
    purpose: "Resize a panel against neighboring content.",
    intents: [
      "resizable sidebar",
      "keyboard splitter",
      "draggable divider",
      "adjustable panel boundary",
      "collapse pane",
      "resize inspector",
    ],
    useWhen: "One boundary divides two areas and the pane needs size limits.",
    avoidWhen: "Users need movable tabs or a nested docking model.",
    related: ["dock-workspace", "dock-layout", "sidebar"],
    composition:
      "Pass the resizable content as pane and the remaining content as children. Set axis, side and limits including minContentSize.",
    accessibility:
      "Name the separator with label. Arrows adjust it, Home and End reach bounds and Enter toggles a collapsible pane.",
    host: "Use onSizeChange phases for live sizing and persist only the committed size. Restore focus via separatorRef when hiding a pane.",
  },
  switch: {
    purpose: "Turn an immediately applied setting on or off.",
    intents: ["show rulers", "snap to grid", "live preference"],
    useWhen: "Changing a binary preference should take effect immediately.",
    avoidWhen:
      "A partially selected group or deferred form choice needs Checkbox.",
    related: ["checkbox", "toggle", "field"],
    composition:
      "Pair Switch with FieldLabel and use SwitchThumb for a custom thumb.",
    accessibility: "Use a stable name describing the setting in both states.",
  },
  "tab-nav": {
    purpose: "Navigate among related destinations presented as tabs.",
    intents: ["route tabs", "section links", "active destination"],
    useWhen: "Each choice has a URL and should work with browser history.",
    avoidWhen: "Switching local panels requires Tabs semantics.",
    related: ["tabs", "navigation-menu", "link"],
    composition:
      "Compose TabNavLink elements with real destinations inside TabNav.",
    host: "Derive the active destination from the current route and retain link behavior.",
    accessibility:
      "Name this group of links and expose the current page. Preserve native link behavior for Tab, Enter and opening destinations in a new tab.",
  },
  table: {
    purpose: "Present structured records with labeled rows and columns.",
    intents: ["data table", "compare records", "asset metadata table"],
    useWhen: "Readers compare values across several records.",
    avoidWhen:
      "A file browser needs range selection and keyboard opening behavior.",
    related: ["file-table", "data-list", "scroll-area"],
    composition:
      "Compose TableHeader and TableBody with TableRow and TableCell. Use TableColumnHeaderCell or TableRowHeaderCell for headers.",
    accessibility:
      "Keep column and row relationships intact when adding controls or media.",
    host: "Supply sorting, filtering and pagination when required.",
  },
  tabs: {
    purpose: "Switch between associated panels in the same view.",
    intents: ["inspector tabs", "local content panels", "segmented tabs"],
    useWhen: "One labeled panel is shown at a time without navigating away.",
    avoidWhen: "Choices are routes or update a single property value.",
    related: ["tab-nav", "segmented-control", "accordion"],
    composition:
      "Match each TabsTab in TabsList to a TabsPanel by value. Use SegmentedTabsList and SegmentedTabsTab for a segmented appearance.",
    accessibility:
      "Name the tab list and keep important state available when inactive panels unmount.",
  },
  text: {
    purpose: "Style readable inline or block copy with the type scale.",
    intents: ["body copy", "label typography", "muted text"],
    useWhen: "A text run needs a consistent size, weight or named text style.",
    avoidWhen:
      "The content is a semantic heading, form label or actionable link.",
    related: ["heading", "field", "link"],
    composition:
      "Use textStyle for a named treatment and choose markup according to the surrounding document.",
    accessibility:
      "Keep meaningful copy readable at text zoom. Use semantic emphasis for changes in meaning and reserve headings and labels for their corresponding elements.",
  },
  "text-area": {
    purpose: "Collect several lines of editable text.",
    intents: ["multiline input", "comment body", "description editor"],
    useWhen: "A value may contain paragraphs or line breaks.",
    avoidWhen: "Input is a single short line or needs rich-text formatting.",
    related: ["input", "field", "form"],
    composition:
      "Place TextArea inside Field with a persistent FieldLabel and optional FieldDescription.",
    accessibility:
      "Preserve Enter for line breaks and expose any submission shortcut separately.",
  },
  "theme-provider": {
    purpose:
      "Scope appearance, density, geometry and portaled overlays to an editor.",
    intents: [
      "embedded editor",
      "light dark theme",
      "compact density",
      "theme isolation",
    ],
    useWhen:
      "A React editor needs consistent styles inside an existing application.",
    avoidWhen: "Only an individual popup needs a different mount target.",
    related: ["overlay-scope", "app-shell", "dock-workspace"],
    composition:
      "Load @agent-native/design-system/editor.css once and wrap the editor in ThemeProvider. Omitted theme axes inherit from outer scopes.",
    host: "Choose appearance, density, radius and corners for the host. Keep providers and consumers from the same React distribution so their contexts match.",
    accessibility:
      "Verify text, control boundaries, focus indicators and portaled content in each appearance. Check that compact density still permits keyboard and touch targeting.",
  },
  toast: {
    purpose: "Announce the outcome of an action without interrupting editing.",
    intents: ["undo notification", "save confirmation", "async feedback"],
    useWhen:
      "The user can continue working after a brief status or recovery action.",
    avoidWhen:
      "A blocking decision or persistent error requires a durable surface.",
    related: ["callout", "alert-dialog", "button"],
    composition:
      "Mount Toaster once for the region. Use toast outside React or useToast inside a wrapping Toaster. Compose ToastAction for recovery.",
    accessibility:
      "Name the region and close control. Allow enough reading time and keep essential recovery available elsewhere.",
    host: "Connect Undo to the actual document transaction and announce success only after it succeeds.",
  },
  toggle: {
    purpose: "Press and release a persistent tool or formatting state.",
    intents: ["bold button", "pressed state", "toggle tool"],
    useWhen: "A button reflects whether a formatting or tool state is active.",
    avoidWhen:
      "The action runs once or changes an immediate settings preference.",
    related: ["toggle-group", "button", "switch"],
    composition:
      "Use Toggle directly or compose it through ToolbarButton’s render prop.",
    accessibility: "Keep the accessible name stable as pressed state changes.",
  },
  "toggle-group": {
    purpose: "Coordinate pressed states across related toggle buttons.",
    intents: ["multi toggle", "formatting group", "tool selection"],
    useWhen: "One or several toolbar choices can remain pressed.",
    avoidWhen: "Each choice should reveal its own content panel.",
    related: ["toggle", "segmented-control", "tabs"],
    composition:
      "Place Toggle children with distinct values inside ToggleGroup. Enable multiple for independent formatting choices.",
    accessibility: "Give the group a name and label each icon-only toggle.",
  },
  "tool-hint": {
    purpose:
      "Show instructions and shortcuts for the currently armed canvas tool.",
    intents: [
      "pen instructions",
      "finish drawing",
      "escape shortcut",
      "active tool hint",
    ],
    useWhen: "A mode changes how pointer or keyboard input behaves.",
    avoidWhen: "A brief explanation of an individual control fits in Tooltip.",
    related: ["toolbar", "kbd", "canvas-selection"],
    composition:
      "Combine ToolHintLabel and ToolHintText with ToolHintKeys, ToolHintKey and optional ToolHintActions.",
    host: "Position the bar clear of artwork. Bind the displayed finish and cancel commands and update the hint when tools change.",
    accessibility:
      "Announce a tool change concisely without taking focus from the canvas. Pair shortcut hints with reachable controls for completing and cancelling the action.",
  },
  toolbar: {
    purpose: "Group frequent commands into one arrow-navigable tab stop.",
    intents: [
      "editor toolbar",
      "canvas tools",
      "formatting actions",
      "roving focus",
      "arrow key navigation",
      "drawing tools",
    ],
    useWhen:
      "Several nearby actions should be reachable without tabbing through every control.",
    avoidWhen: "The group is primarily a list of page destinations.",
    related: ["toggle-group", "menubar", "tool-hint"],
    composition:
      "Arrange ToolbarGroup and ToolbarSeparator around ToolbarButton and ToolbarLink. Compose a Toggle or menu trigger through render.",
    accessibility:
      "Name each toolbar, label icon actions and keep one focusable element per composed control.",
  },
  tooltip: {
    purpose: "Provide a brief explanation on hover or focus.",
    intents: ["icon hint", "shortcut tooltip", "control description"],
    useWhen:
      "A concise supplementary hint helps explain an already named control.",
    avoidWhen:
      "The content is essential, interactive or a rich destination preview.",
    related: ["popover", "preview-card", "tool-hint"],
    composition:
      "Use TooltipProvider for shared timing. Compose TooltipTrigger with its control and place the explanation in TooltipPopup.",
    accessibility:
      "Keep the control’s accessible name independent from the tooltip. Put interactive content in a popover.",
  },
  "visually-hidden": {
    purpose:
      "Keep meaningful text available to assistive technology without displaying it.",
    intents: ["screen reader text", "hidden label", "icon accessible name"],
    useWhen:
      "An icon or compact control needs a textual name without visible copy.",
    avoidWhen: "Sighted users also need the instruction, error or label.",
    related: ["button", "field", "tooltip"],
    composition: "Place VisuallyHidden text inside the control it names.",
    accessibility:
      "Avoid hiding focusable controls or repeating an existing accessible name.",
  },
};
