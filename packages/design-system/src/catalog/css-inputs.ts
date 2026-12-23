export interface CssInputDefinition {
  readonly fallback: string;
  readonly description: string;
}

export type CssInputs = Readonly<Record<`--${string}`, CssInputDefinition>>;

export const itemCssInputs = {
  "--item-min-height": {
    fallback: "var(--size-5)",
    description: "Minimum height of an extra-small row.",
  },
} as const satisfies CssInputs;

export const conversationCssInputs = {
  "--conversation-surface": {
    fallback: "var(--surface-canvas)",
    description: "Background of the conversation and its transcript.",
  },
  "--conversation-text": {
    fallback: "var(--fg-default)",
    description: "Foreground of the conversation and its opening prompt.",
  },
  "--conversation-font-family": {
    fallback: "var(--font-family-sans)",
    description: "Text family for the conversation.",
  },
  "--conversation-font-size": {
    fallback: "0.875rem",
    description: "Reading size for both participants' messages.",
  },
  "--conversation-line-height": {
    fallback: "var(--line-height-3)",
    description: "Leading of message text.",
  },
  "--conversation-bubble": {
    fallback: "var(--fill-neutral)",
    description: "Neutral surface under the user's text.",
  },
  "--conversation-bubble-line-height": {
    fallback: "var(--conversation-line-height, var(--line-height-3))",
    description: "Leading in the user's message bubble.",
  },
  "--conversation-bubble-width": {
    fallback: "88%",
    description: "Maximum share of the lane the user's bubble may occupy.",
  },
  "--conversation-bubble-max": {
    fallback: "60ch",
    description: "Reading width limit of the user's bubble.",
  },
  "--conversation-bubble-padding-block": {
    fallback: "var(--space-2)",
    description: "Space above and below the user's text within the bubble.",
  },
  "--conversation-bubble-padding-inline": {
    fallback: "var(--space-4)",
    description: "Space at each inline edge of the user's bubble.",
  },
} as const satisfies CssInputs;

export const composerCssInputs = {
  "--composer-line": {
    fallback: "var(--line-default)",
    description: "Border color of the composer frame.",
  },
  "--composer-focus-line": {
    fallback: "var(--line-focus)",
    description: "Border color while the editor or toolbar has focus.",
  },
  "--composer-radius": {
    fallback: "calc(var(--shape-panel) * var(--corner-scale, 1))",
    description: "Corner radius of the composer frame.",
  },
  "--composer-text": {
    fallback: "var(--fg-default)",
    description: "Foreground of the editor.",
  },
  "--composer-surface": {
    fallback: "var(--surface-raised)",
    description: "Background of the composer frame.",
  },
  "--composer-shadow": {
    fallback: "var(--shadow-1)",
    description: "Elevation of the composer above the canvas.",
  },
} as const satisfies CssInputs;

export const canvasSelectionCssInputs = {
  "--canvas-selection-object-ink": {
    fallback: "var(--fill-brand)",
    description: "Stroke and solid label fill for an ordinary canvas object.",
  },
  "--canvas-selection-hover-ink": {
    fallback: "var(--fill-brand-hover)",
    description: "Stroke for an unselected canvas object under the pointer.",
  },
  "--canvas-selection-object-contrast": {
    fallback: "var(--fg-on-brand)",
    description: "Foreground and handle fill paired with the object stroke.",
  },
  "--canvas-selection-component-ink": {
    fallback: "var(--canvas-component-line)",
    description: "Stroke for a component definition.",
  },
  "--canvas-selection-instance-ink": {
    fallback: "var(--canvas-instance-line)",
    description: "Stroke for a linked component instance.",
  },
  "--canvas-selection-variant-ink": {
    fallback: "var(--canvas-variant-line)",
    description: "Stroke for a component variant.",
  },
  "--canvas-selection-idle-label": {
    fallback: "var(--fg-muted)",
    description: "Ink for an unselected object name displayed over artwork.",
  },
  "--canvas-selection-label-ink": {
    fallback: "var(--fg-brand, var(--_selection-ink))",
    description: "Ink for an object name that is hovered or selected.",
  },
} as const satisfies CssInputs;

const designFilePanelInset = {
  fallback: "var(--space-4)",
  description: "Inline spacing shared by the panel and its rows.",
};
const insetPaddingLeft = {
  fallback: "0px",
  description:
    "Distance to the containing surface’s left edge, excluding its border.",
};
const insetPaddingRight = {
  fallback: "0px",
  description:
    "Distance to the containing surface’s right edge, excluding its border.",
};
const inspectorActionWidth = {
  fallback: "var(--control-height-3)",
  description: "Width reserved for a trailing property action.",
};
const inspectorGap = {
  fallback: "var(--space-2)",
  description: "Spacing between controls in an inspector row.",
};
const inspectorInsetEnd = {
  fallback: "var(--space-2)",
  description: "Space at the inline end of each section.",
};
const inspectorInsetStart = {
  fallback: "var(--space-4)",
  description: "Space at the inline start of each section.",
};
const inspectorSectionHeaderHeight = {
  fallback: "var(--size-5)",
  description: "Minimum height of a section heading.",
};
const layerTreeRowHeight = {
  fallback: "var(--control-height-4)",
  description: "Height of each layer row, including virtualized rows.",
};
const menuMinWidth = {
  fallback: "15rem",
  description: "Minimum popup width within the available space.",
};
const menuCompactRowHeight = {
  fallback: "var(--size-3)",
  description: "Height of a compact option row.",
};
const menuRowHeight = {
  fallback: "var(--size-4)",
  description: "Height of a standard option row.",
};
const tabsFrameRail = {
  fallback: "var(--gray-4)",
  description: "Background of the framed tab strip.",
};

export const imagePanelCssInputs = {
  "--image-panel-src": {
    fallback: "none",
    description: "The image drawn in the panel, as a CSS url().",
  },
} as const satisfies CssInputs;

export const checkboxCardsCssInputs = {
  "--checkbox-cards-columns": {
    fallback: "repeat(auto-fit, minmax(min(100%, 200px), 1fr))",
    description: "Column tracks for the checkbox card grid.",
  },
  "--checkbox-cards-gap": {
    fallback: "var(--space-4)",
    description: "Spacing between checkbox cards.",
  },
} as const satisfies CssInputs;

export const designFilePanelCssInputs = {
  "--design-file-panel-header-height": {
    fallback: "var(--size-6)",
    description: "Minimum height of the file header.",
  },
  "--design-file-panel-inset": designFilePanelInset,
  "--design-file-panel-pages-max-height": {
    fallback: "50%",
    description: "Maximum height of the scrollable pages section.",
  },
  "--design-file-panel-section-height": {
    fallback: "var(--size-5)",
    description: "Minimum height of page and section headers.",
  },
  "--design-file-panel-surface": {
    fallback: "var(--surface-nav)",
    description: "Background of the file panel and its tab strip.",
  },
  "--layer-tree-row-height": layerTreeRowHeight,
} as const satisfies CssInputs;

export const designPropertyInspectorCssInputs = {
  "--design-property-inspector-component-color": {
    fallback: "var(--fg-brand)",
    description: "Color of the component indicator.",
  },
  "--inspector-action-width": {
    ...inspectorActionWidth,
    fallback: "var(--size-4)",
  },
  "--inspector-gap": inspectorGap,
  "--inspector-inset-end": inspectorInsetEnd,
  "--inspector-inset-start": inspectorInsetStart,
  "--inspector-section-header-height": inspectorSectionHeaderHeight,
} as const satisfies CssInputs;

export const dockWorkspaceCssInputs = {
  "--tabs-frame-rail": tabsFrameRail,
} as const satisfies CssInputs;

export const fileCardCssInputs = {
  "--file-card-min-width": {
    fallback: "18rem",
    description:
      "Narrowest a card in the grid gets before it wraps to a new row.",
  },
} as const satisfies CssInputs;

export const gridBackdropCssInputs = {
  "--grid-backdrop-size": {
    fallback: "var(--space-5)",
    description: "Width and height of one cell.",
  },
  "--grid-backdrop-extent": {
    fallback: "100%",
    description:
      "How far down the container the pattern reaches before it fades out; the calm center sits within it.",
  },
  "--grid-backdrop-mask": {
    fallback:
      "radial-gradient(ellipse 60% calc(var(--grid-backdrop-extent, 100%) * 0.55) at 50% calc(var(--grid-backdrop-extent, 100%) * 0.4), transparent, var(--fg-default)), linear-gradient(to bottom, var(--fg-default) calc(var(--grid-backdrop-extent, 100%) * 0.5), transparent var(--grid-backdrop-extent, 100%))",
    description:
      "Alpha mask that sets where the pattern shows: opaque where it is strongest. The default calms the center and fades the pattern out over the extent.",
  },
  "--grid-backdrop-opacity": {
    fallback: "1",
    description: "Fades the whole pattern; 0.5 shows it at half strength.",
  },
} as const satisfies CssInputs;

export const loadingScreenCssInputs = {
  "--loading-screen-delay": {
    fallback: "200ms",
    description:
      "How long the screen stays invisible before it fades in, so a wait that ends sooner shows nothing.",
  },
} as const satisfies CssInputs;

export const insetCssInputs = {
  "--inset-border-radius": {
    fallback: "0px",
    description: "Corner radius supplied by the containing surface.",
  },
  "--inset-border-width": {
    fallback: "0px",
    description: "Border thickness supplied by the containing surface.",
  },
  "--inset-padding-bottom": {
    fallback: "0px",
    description:
      "Distance to the containing surface’s bottom edge, excluding its border.",
  },
  "--inset-padding-left": insetPaddingLeft,
  "--inset-padding-right": insetPaddingRight,
  "--inset-padding-top": {
    fallback: "0px",
    description:
      "Distance to the containing surface’s top edge, excluding its border.",
  },
} as const satisfies CssInputs;

export const inspectorCssInputs = {
  "--inspector-action-width": inspectorActionWidth,
  "--inspector-gap": inspectorGap,
  "--inspector-header-height": {
    fallback: "var(--size-4)",
    description: "Minimum height of the inspector header.",
  },
  "--inspector-inset-end": inspectorInsetEnd,
  "--inspector-inset-start": inspectorInsetStart,
  "--inspector-label-line-height": {
    fallback: "var(--size-1)",
    description: "Line height of a property label.",
  },
  "--inspector-label-size": {
    fallback: "var(--font-size-1)",
    description: "Font size of a property label.",
  },
  "--inspector-section-header-height": inspectorSectionHeaderHeight,
  "--inspector-section-padding": {
    fallback: "var(--space-4)",
    description: "Space below a section’s controls.",
  },
} as const satisfies CssInputs;

export const layerTreeCssInputs = {
  "--design-file-panel-inset": designFilePanelInset,
  "--layer-tree-drop-line": {
    fallback: "var(--line-focus)",
    description: "Color of the row insertion marker.",
  },
  "--layer-tree-surface": {
    fallback: "var(--surface-raised)",
    description: "Background of the tree; set it to the host panel surface.",
  },
  "--layer-tree-row-height": layerTreeRowHeight,
} as const satisfies CssInputs;

export const layoutCssInputs = {
  "--layout-columns": {
    fallback: "minmax(0, 1fr)",
    description: "Column tracks used by Grid.",
  },
  "--layout-gap": {
    fallback: "var(--space-2)",
    description: "Spacing between children in Stack, Inline and Grid.",
  },
} as const satisfies CssInputs;

export const gridSizePickerCssInputs = {
  "--menu-min-width": {
    fallback: menuMinWidth.fallback,
    description: "Popover width, shared with menus and selects.",
  },
} as const satisfies CssInputs;

export const navigationMenuCssInputs = {
  "--navigation-menu-active-color": {
    fallback: "var(--accent-text)",
    description: "Label and icon color of the current link.",
  },
} as const satisfies CssInputs;

export const popoverCssInputs = {
  "--popover-width": {
    fallback: "18rem",
    description: "The popover panel's width.",
  },
} as const satisfies CssInputs;

export const avatarCssInputs = {
  "--avatar-group-ring": {
    fallback: "var(--surface-app)",
    description: "Ring color separating overlapping avatars in a group.",
  },
  "--avatar-group-overlap": {
    fallback: "calc(var(--space-1) * -1)",
    description:
      "Inline margin pulling each avatar over the one before it; a larger negative value overlaps more.",
  },
} as const satisfies CssInputs;

export const toolHintCssInputs = {
  "--tool-hint-lead-fill": {
    fallback: "var(--accent-solid)",
    description: "Fill of the lead initial, such as the person's color.",
  },
} as const satisfies CssInputs;

export const menuCssInputs = {
  "--menu-compact-max-height": {
    fallback: "24rem",
    description: "Maximum height of a compact popup before it scrolls.",
  },
  "--menu-compact-min-width": {
    fallback: "11.25rem",
    description: "Minimum width of a compact popup.",
  },
  "--menu-compact-row-height": menuCompactRowHeight,
  "--menu-min-width": menuMinWidth,
  "--menu-row-height": menuRowHeight,
} as const satisfies CssInputs;

export const paintEditorCssInputs = {
  "--inspector-action-width": inspectorActionWidth,
  "--inspector-gap": inspectorGap,
  "--paint-editor-gradient": {
    fallback: "none",
    description:
      "The ramp the gradient bar draws, with stop offsets inset by --paint-editor-gradient-inset.",
  },
  "--paint-editor-gradient-scale": {
    fallback: "1",
    description:
      "Inverse canvas zoom used to keep gradient handles at a constant screen size.",
  },
  "--paint-editor-gradient-x": {
    fallback: "0px",
    description:
      "Horizontal position of the handle center in canvas coordinates.",
  },
  "--paint-editor-gradient-y": {
    fallback: "0px",
    description:
      "Vertical position of the handle center in canvas coordinates.",
  },
  "--paint-editor-stop-color": {
    fallback: "transparent",
    description: "The color a stop's pin shows.",
  },
} as const satisfies CssInputs;

export const colorAreaCssInputs = {
  "--color-area-hue": {
    fallback: "transparent",
    description: "The pure color of the field's hue.",
  },
  "--color-area-color": {
    fallback: "transparent",
    description: "The chosen color, drawn inside the thumb.",
  },
  "--color-area-x": {
    fallback: "0",
    description: "The thumb's distance from the left edge, 0 to 100.",
  },
  "--color-area-y": {
    fallback: "0",
    description: "The thumb's distance from the bottom edge, 0 to 100.",
  },
} as const satisfies CssInputs;

export const colorSliderCssInputs = {
  "--color-slider-gradient": {
    fallback: "none",
    description:
      "The gradient the track draws, from the channel's start to its end.",
  },
  "--color-slider-thumb": {
    fallback: "transparent",
    description: "The color drawn inside the thumb.",
  },
} as const satisfies CssInputs;

export const progressCssInputs = {
  "--progress-duration": {
    fallback: "5s",
    description: "Duration of an indeterminate sweep.",
  },
  "--progress-indicator-color": {
    fallback: "var(--accent-track)",
    description:
      "Fill of the surface variant's indicator, for themes that need it to hold 3:1 against the track.",
  },
} as const satisfies CssInputs;

export const buttonCssInputs = {
  "--button-outline-width": {
    fallback: "1px",
    description: "Width of the outline variant's outline.",
  },
  "--button-outline-color": {
    fallback: "var(--accent-a8)",
    description:
      "Color of the outline variant's outline, for themes that need it to hold 3:1 against the surface.",
  },
} as const satisfies CssInputs;

export const radioCardsCssInputs = {
  "--radio-cards-columns": {
    fallback: "repeat(auto-fit, minmax(min(100%, 160px), 1fr))",
    description: "Column tracks for the radio card grid.",
  },
  "--radio-cards-gap": {
    fallback: "var(--space-4)",
    description: "Spacing between radio cards.",
  },
} as const satisfies CssInputs;

export const segmentedControlCssInputs = {
  "--segmented-control-selected-fill": {
    fallback: "light-dark(var(--base-panel), var(--gray-6))",
    description: "Fill of the selected segment in the surface variant.",
  },
} as const satisfies CssInputs;

export const selectCssInputs = {
  "--menu-min-width": {
    fallback: "0px",
    description:
      "Minimum popup width within the available space; the popup is never narrower than its trigger.",
  },
  "--menu-row-height": menuRowHeight,
  "--select-background": {
    fallback: "var(--fill-field)",
    description: "Fill of a surface select trigger.",
  },
  "--select-outline-width": {
    fallback: "1px",
    description: "Width of a surface select trigger's outline.",
  },
  "--select-outline-color": {
    fallback: "var(--line-strong)",
    description: "Color of a surface select trigger's outline.",
  },
} as const satisfies CssInputs;

export const textAreaCssInputs = {
  "--text-area-background": {
    fallback: "var(--fill-field)",
    description: "Fill of a surface text area.",
  },
  "--text-area-outline-width": {
    fallback: "1px",
    description: "Width of a surface text area's outline.",
  },
  "--text-area-outline-color": {
    fallback: "var(--line-strong)",
    description: "Color of a surface text area's outline.",
  },
} as const satisfies CssInputs;

export const splitPaneCssInputs = {
  "--split-pane-handle-size": {
    fallback: "var(--space-2)",
    description: "Thickness of the interactive resize handle.",
  },
  "--split-pane-line": {
    fallback: "var(--line-default)",
    description: "Color of the divider.",
  },
} as const satisfies CssInputs;

export const tableCssInputs = {
  "--inset-padding-left": {
    ...insetPaddingLeft,
    fallback: "var(--_table-cell-padding-x)",
  },
  "--inset-padding-right": {
    ...insetPaddingRight,
    fallback: "var(--_table-cell-padding-x)",
  },
} as const satisfies CssInputs;

export const tabsCssInputs = {
  "--tabs-frame-rail": tabsFrameRail,
  "--tabs-frame-surface": {
    fallback: "var(--_tabs-default-frame, var(--surface-raised))",
    description: "Background of the active framed tab and panel.",
  },
} as const satisfies CssInputs;

export const toastCssInputs = {
  "--toast-inset-bottom": {
    fallback: "0px",
    description: "Additional bottom clearance for an anchored toast stack.",
  },
  "--toast-offset": {
    fallback: "var(--space-4)",
    description: "Space between the stack and the viewport edge.",
  },
} as const satisfies CssInputs;

export const pageHeaderCssInputs = {
  "--page-header-compact-height": {
    fallback: "var(--size-5)",
    description: "Minimum height of a compact header.",
  },
  "--page-header-compact-inset": {
    fallback: "var(--space-4)",
    description: "Inline start spacing of a compact header.",
  },
} as const satisfies CssInputs;

export const threadRowCssInputs = {
  "--thread-row-padding": {
    fallback: "10px 10px 12px",
    description: "Padding of one row, in CSS shorthand order.",
  },
  "--thread-row-gap": {
    fallback: "6px",
    description:
      "Space between a row's lines and between the items of its meta line.",
  },
} as const satisfies CssInputs;

export const inputCssInputs = {
  "--input-background": {
    fallback: "var(--fill-field)",
    description:
      "Fill of a surface field, for one that sits on a surface the default fill would not stand out from.",
  },
  "--input-outline-width": {
    fallback: "1px",
    description: "Width of a surface field's outline.",
  },
  "--input-outline-color": {
    fallback: "var(--line-strong)",
    description:
      "Color of a surface field's outline, for themes that need it to hold 3:1 against the surface.",
  },
} as const satisfies CssInputs;

export const commentPeekCssInputs = {
  "--comment-peek-pin-width": {
    fallback: "var(--_pin-h)",
    description:
      "The pin's rendered width, so the closed frame is exactly the pin.",
  },
  "--comment-peek-pin-height": {
    fallback: "calc(var(--control-height-3) + var(--space-1))",
    description:
      "The pin's rendered height, so the closed frame is exactly the pin.",
  },
  "--comment-peek-width": {
    fallback: "var(--_pin-w)",
    description:
      "Width the open frame grows to; the component measures it from its content.",
  },
  "--comment-peek-height": {
    fallback: "var(--_pin-h)",
    description:
      "Height the open frame grows to; the component measures it from its content.",
  },
} as const satisfies CssInputs;
