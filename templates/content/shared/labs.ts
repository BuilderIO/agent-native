import { defineLab, defineLabs } from "@agent-native/core/labs/registry";

export const CONTENT_CREATIVE_CONTEXT = defineLab({
  key: "content.creative-context",
  displayName: "Creative Context",
  description: "Connect and reuse governed reference context in Content.",
  keywords: "context creative library reference packs sources",
});

export const CONTENT_SLASH_ADVANCED_CODE = defineLab({
  key: "content.slash.advanced-code",
  displayName: "Advanced code blocks",
  description: "Add structured code and code-tabs blocks to the slash menu.",
  keywords: "slash commands code tabs",
});

export const CONTENT_SLASH_LAYOUTS = defineLab({
  key: "content.slash.layouts",
  displayName: "Layout blocks",
  description: "Add custom HTML and tabs blocks to the slash menu.",
  keywords: "slash commands html tabs layout",
});

export const CONTENT_SLASH_VISUALS = defineLab({
  key: "content.slash.visuals",
  displayName: "Visual blocks",
  description: "Add diagram, Mermaid, and wireframe blocks to the slash menu.",
  keywords: "slash commands diagram mermaid wireframe",
});

export const CONTENT_SLASH_DEVELOPER_DOCS = defineLab({
  key: "content.slash.developer-docs",
  displayName: "Developer documentation blocks",
  description: "Add API and developer-documentation blocks to the slash menu.",
  keywords: "slash commands api openapi data model diff file tree json",
});

export const CONTENT_RULES = defineLab({
  key: "content.rules",
  displayName: "Rules",
  description:
    "Set a collection column automatically when a row is added or another column changes.",
  keywords: "rules automation automations trigger when then collection",
});

export const CONTENT_SUB_ITEMS = defineLab({
  key: "content.sub-items",
  displayName: "Sub-items",
  description:
    "Nest a collection's rows under a parent row in Table and List views, and list each row's sub-items on its page.",
  keywords: "sub-items subitems subtasks parent child nested tree hierarchy",
});

export const CONTENT_DEPENDENCIES = defineLab({
  key: "content.dependencies",
  displayName: "Dependencies",
  description:
    "Give a collection Blocked by and Blocking columns, so a row can say which rows it waits on.",
  keywords:
    "dependencies blocked by blocking blockers depends on waiting tasks",
});

export const CONTENT_KEYBOARD_EDITING = defineLab({
  key: "content.keyboard-editing",
  displayName: "Keyboard editing",
  description:
    "Move through a collection's tables with the arrow keys, and change a cell by pressing Enter or just typing.",
  keywords:
    "keyboard keys arrows shortcuts navigate edit cells table spreadsheet typing",
});

/**
 * Compare what the editor saves with the page body built from the live copy,
 * without changing what is saved. It never moves a page onto the live copy:
 * the flags in `feature-flags.ts` do that.
 */
export const CONTENT_SAVE_CHECK = defineLab({
  key: "content.save-check",
  displayName: "Page saving check",
  description:
    "Compare what Content saves as you type with what its new way of saving would save. Your pages save as usual, and the results never include your writing.",
  keywords: "save saving page check compare live copy",
});

export const CONTENT_LABS = defineLabs([
  CONTENT_CREATIVE_CONTEXT,
  CONTENT_RULES,
  CONTENT_SUB_ITEMS,
  CONTENT_DEPENDENCIES,
  CONTENT_KEYBOARD_EDITING,
  CONTENT_SAVE_CHECK,
  CONTENT_SLASH_ADVANCED_CODE,
  CONTENT_SLASH_LAYOUTS,
  CONTENT_SLASH_VISUALS,
  CONTENT_SLASH_DEVELOPER_DOCS,
]);
