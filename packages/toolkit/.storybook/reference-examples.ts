export const introductions: Record<string, string> = {
  "Patterns/Design Property Inspector":
    "Inspect the selected layer’s size, position and appearance in one panel.",
  "Patterns/Inspector":
    "Change the frame width in the inspector and compare the result on the canvas.",
  "Patterns/Layout Properties":
    "Set a shared width for two frames, then undo. The standalone example shows how to lock a single frame’s ratio.",
  "Components/Menubar":
    "Open File and use the arrow keys to explore neighboring menus and nested commands.",
  "Components/Visually Hidden":
    "The trash icon has the accessible name “Delete draft”. The text stays available to screen readers.",
  "Components/Switch": "Turn sync on or off with a click or the Space key.",
  "Components/Toolbar":
    "Move between formatting commands with the arrow keys, then press Space to toggle a style.",
  "Components/Property Token":
    "Detach one spacing token and check that the other field keeps its binding.",
  "Components/Property Token Combobox":
    "Type “space” in the gap field to find matching spacing tokens.",
  "Components/Loading Screen":
    "Show how much of a document has opened while the editor prepares the canvas.",
  "Layout/Split Pane":
    "Drag the divider or focus it and use the arrow keys to resize a panel.",
  "Patterns/Editor Workspace":
    "Select a layer in the tree, then edit its properties beside the canvas.",
  "Patterns/Announcement":
    "Open the artwork for a closer look or follow the link to the style library.",
  "Patterns/Conversation":
    "Follow a request from the first message through tool activity and a reply.",
  "Patterns/Editor Recipes":
    "Change opacity across three swatches, then undo the edit in one step.",
  "Patterns/Sign In Form":
    "Offer a provider or an email link to sign in to the workspace.",
  "Patterns/Themed Inspector":
    "Compare the same layout fields in two independent theme scopes.",
  "Components/Button Link":
    "Navigate to a destination with the visual weight of a button.",
  "Components/Icon Button":
    "Name a compact action for assistive technology, even when only its icon is visible.",
  "Components/Menu/Craft":
    "Compare highlighted commands, shortcut spacing and submenu alignment.",
  "Components/ThreadRow":
    "Scan the author, latest comment and reply count before opening a thread.",
};

export const comparisons: Record<string, string> = {
  "patterns-constraint-controls--mixed-selection":
    "Compare pins when selected objects have different constraints.",
  "patterns-sign-in-form--with-error":
    "Keep the sign-in options available after a failed attempt.",
  "typography-text--text-styles":
    "Compare body, label and other text styles using the same phrase.",
  "typography-heading--sizes":
    "Compare the visual scale independently of heading level.",
  "typography-code--in-text":
    "Check how inline code aligns with the surrounding sentence.",
  "typography-kbd--states":
    "Compare a single key, a chord and an editable shortcut.",
  "typography-blockquote--colors":
    "Compare the quotation rule across color scales.",
  "components-alignment-picker--directions":
    "Compare the alignment choices across layout directions.",
  "components-aspect-ratio--ratios":
    "Keep the width fixed and compare four common media ratios.",
  "components-autocomplete--inline":
    "Type a tag to filter the suggestions without opening a popup.",
  "components-avatar--sizes":
    "Compare the space an avatar takes in a control and in a row of people.",
  "components-badge--variants":
    "Compare each color at normal and high contrast.",
  "components-button--loading-transition":
    "Toggle loading and watch how the buttons preserve their width.",
  "components-button-link--beside-a-button":
    "Compare a destination with an action in the same row.",
  "components-card--states":
    "Tab through the cards to compare which ones participate in keyboard navigation.",
  "components-checkbox--states":
    "Compare checked, unchecked, indeterminate, disabled and invalid fields.",
  "components-checkbox-group--item-override":
    "Override one option’s color while its neighbor inherits the group color.",
  "components-collapsible--states":
    "Open Recent and close Library to see how their content reflows.",
  "components-color-area--hues":
    "Compare a fixed saturation and brightness across six hues.",
  "components-color-slider--channels":
    "Compare hue and opacity tracks, then adjust each channel.",
  "components-color-swatch--transparency":
    "Compare clear, translucent and opaque fills on the same background.",
  "components-combobox--inline":
    "Filter the available time zones with the list in view.",
  "components-commentpin--states":
    "Compare read, unread, selected and resolved threads.",
  "components-drawer--sides": "Open each drawer to compare its entry edge.",
  "components-font-picker--states":
    "Compare a mixed selection with an unavailable control.",
  "components-gridbackdrop--grid":
    "Compare the line grid with the dot pattern above.",
  "components-icon-button--sizes": "Compare hit areas at each control size.",
  "components-image-panel--with-image":
    "Check the contrast of actions over a selected image.",
  "components-input--slots":
    "Compare leading and trailing content inside the same field boundary.",
  "components-inset--sides":
    "Compare which edges extend into the surrounding padding.",
  "components-link--in-colored-text":
    "Compare an inline link in muted copy and a warning.",
  "components-number-field--with-scrub-area":
    "Drag X horizontally or H vertically to adjust the value without typing.",
  "components-property-token-combobox--bound":
    "Open the token menu to inspect or change the current binding.",
  "components-radio-group--states":
    "Compare the available and unavailable choices.",
  "components-segmented-control--reselect-and-clear":
    "Select the active option again to see how a group can clear its value.",
  "components-select--labeled-field":
    "Use the visible field label to focus the trigger, then choose an option.",
  "components-slider--gradient":
    "Move the middle gradient stop with the arrow keys while the outer stops stay in place.",
  "components-spinner--with-children":
    "Compare a pending action with its idle content.",
  "components-switch--disabled":
    "Check how the on and off states read when neither can be changed.",
  "components-tab-nav--with-icons":
    "Use icons alongside destination names to keep navigation recognizable.",
  "components-text-area--states":
    "Compare editable, disabled and validation states.",
  "components-theme-provider--token-overrides":
    "Open Control size and switch on taller controls to compare a scoped token override.",
  "components-toggle--mixed-selection":
    "Compare a mixed selection with an explicit formatting choice.",
  "components-toggle-group--states":
    "Compare selected and unavailable commands.",
  "layout-split-pane--block-end":
    "Drag the horizontal divider to compare a bottom pane with a side pane.",
};

export const walkthroughs: Record<string, { story: string; name: string }> = {
  "dock-layout": {
    story: "patterns-dock-workspace--playground",
    name: "Try docking",
  },
  "layer-tree-model": {
    story: "patterns-editor-recipes--edit-layers",
    name: "Move layers",
  },
  "layer-tree-value": {
    story: "patterns-layer-tree--editable-values",
    name: "Edit a row",
  },
  "gradient-pane": {
    story: "patterns-editor-recipes--gradient-stops",
    name: "Edit gradient stops",
  },
  "overlay-scope": {
    story: "patterns-themed-inspector--nested-overlays",
    name: "See nested overlays",
  },
  "property-token-model": {
    story: "patterns-editor-recipes--radius-token",
    name: "Bind a token",
  },
  "color-picker-model": {
    story: "components-color-picker--formats",
    name: "Compare formats",
  },
  "design-file-panel": {
    story: "patterns-editor-workspace--design",
    name: "See in workspace",
  },
  "design-property-inspector": {
    story: "patterns-editor-workspace--design",
    name: "See in workspace",
  },
  "font-picker": {
    story: "patterns-editor-recipes--font-preview",
    name: "Style a headline",
  },
  "grid-size-picker": {
    story: "patterns-editor-recipes--contact-sheet",
    name: "Lay out photos",
  },
  "constraint-controls": {
    story: "patterns-editor-recipes--pin-constraints",
    name: "Resize a frame",
  },
  "alignment-picker": {
    story: "patterns-editor-recipes--arrange-objects",
    name: "Align objects",
  },
};
