import { useT } from "@agent-native/core/client/i18n";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import {
  ContextMenu,
  ContextMenuPopup,
  ContextMenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/context-menu";
import { DesignFileTreeViewport } from "@agent-native/toolkit/ui/base-ui/design-file-panel";
import {
  LayerTree,
  type LayerAction,
  type LayerTreeHandle,
  type LayerRecord,
} from "@agent-native/toolkit/ui/base-ui/layer-tree";
import { LayerTreeValue } from "@agent-native/toolkit/ui/base-ui/layer-tree-value";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  DESIGN_TOKEN_GROUPS,
  type DesignToken,
  type DesignTokenGroup,
  type DesignTokenGroupName,
  type DesignTokenType,
} from "@shared/design-token-types";
import { useMemo, useState, useRef } from "react";

import {
  ContextCommands,
  moveCommands,
  runMenuShortcut,
} from "./context-commands";
import { TokenColorPicker } from "./TokenColorPicker";

export type TokenSortKey = "stored" | "name" | "value" | "type";
export type TokenSort = { by: TokenSortKey; direction: "asc" | "desc" };

const TOKEN_NAME = /^[a-z0-9][a-z0-9-]*$/;
const SECTION_GAP = 8;

export function tokenDisplayName(cssVar: string): string {
  return cssVar.replace(/^--/, "");
}

export function validateTokenName(
  name: string,
  current: string,
  taken: ReadonlySet<string>,
): "empty" | "invalid" | "taken" | null {
  if (!name) return "empty";
  if (!TOKEN_NAME.test(name)) return "invalid";
  if (name !== current && taken.has(name)) return "taken";
  return null;
}

export function sortTokens(
  tokens: readonly DesignToken[],
  sort: TokenSort,
): DesignToken[] {
  if (sort.by === "stored") return [...tokens];
  const sign = sort.direction === "asc" ? 1 : -1;
  const key = (token: DesignToken) =>
    sort.by === "name"
      ? token.cssVar
      : sort.by === "value"
        ? token.value
        : token.type;
  return [...tokens].sort(
    (a, b) => sign * key(a).localeCompare(key(b), undefined, { numeric: true }),
  );
}

interface TokenRecord extends LayerRecord {
  token?: DesignToken;
  group?: DesignTokenGroupName;
  count?: number;
}

const groupId = (group: DesignTokenGroupName) => `group:${group}`;

export interface TokensTreeProps {
  groups: readonly DesignTokenGroup[];
  sort: TokenSort;
  groupMeta: (group: DesignTokenGroupName) => {
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  };
  typeIcon: (
    type: DesignTokenType,
  ) => React.ComponentType<{ className?: string }>;
  isColor: (token: DesignToken) => boolean;
  takenNames: ReadonlySet<string>;
  renamingId: string | null;
  onRenamingChange: (id: string | null) => void;
  onRename: (cssVar: string, nextName: string) => void;
  onNameInvalid: (reason: "empty" | "invalid" | "taken") => void;
  onValueCommit: (cssVar: string, value: string) => void;
  onColorCommit: (cssVar: string, value: string) => Promise<void>;
  onReorder: (order: readonly string[]) => void;
  onDuplicate: (tokens: readonly DesignToken[]) => void;
  onDelete: (token: DesignToken) => void;
}

export function TokensTree({
  groups,
  sort,
  groupMeta,
  typeIcon,
  isColor,
  takenNames,
  renamingId,
  onRenamingChange,
  onRename,
  onNameInvalid,
  onValueCommit,
  onColorCommit,
  onReorder,
  onDuplicate,
  onDelete,
}: TokensTreeProps) {
  const t = useT();
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [menuId, setMenuId] = useState<string | null>(null);
  const [selection, setSelection] = useState<readonly string[]>([]);
  const [clipboard, setClipboard] = useState<{
    tokens: DesignToken[];
    cut: boolean;
  } | null>(null);
  const tree = useRef<LayerTreeHandle>(null);

  const items = useMemo<TokenRecord[]>(() => {
    const ordered = DESIGN_TOKEN_GROUPS.flatMap((name) =>
      groups.filter((section) => section.group === name),
    );
    return ordered.flatMap((section) => [
      {
        id: groupId(section.group),
        parentId: null,
        name: groupMeta(section.group).label,
        container: true,
        selectable: false,
        renamable: false,
        lockable: false,
        hideable: false,
        group: section.group,
        count: section.tokens.length,
      },
      ...sortTokens(section.tokens, sort).map(
        (token): TokenRecord => ({
          id: token.cssVar,
          parentId: groupId(section.group),
          name: tokenDisplayName(token.cssVar),
          renamable: true,
          lockable: false,
          hideable: false,
          token,
        }),
      ),
    ]);
  }, [groups, groupMeta, sort]);

  const expanded = useMemo(
    () =>
      items
        .filter((item) => item.container && !collapsed.has(item.id))
        .map((item) => item.id),
    [items, collapsed],
  );

  const byId = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items],
  );
  const menuToken = menuId ? byId.get(menuId)?.token : undefined;
  const copyText = async (text: string) => {
    if (!(await writeClipboardText(text))) {
      toast.add({
        type: "error",
        title: t("designEditor.toasts.clipboardBlocked"),
      });
    }
  };

  function commands(token: DesignToken) {
    const id = token.cssVar;
    const parent = byId.get(id)?.parentId;
    const siblings = items
      .filter((item) => item.parentId === parent)
      .map((item) => item.id);
    const selected = new Set(selection.includes(id) ? selection : [id]);
    const moving = siblings.filter((name) => selected.has(name));
    const selectedTokens = items.flatMap((item) =>
      item.token && selected.has(item.id) ? [item.token] : [],
    );
    const single = selectedTokens.length === 1;
    const sameGroup = moving.length === selected.size;
    const first = siblings.findIndex((name) => selected.has(name));
    const last = siblings.reduce(
      (lastIndex, name, index) => (selected.has(name) ? index : lastIndex),
      -1,
    );
    const move = (index: number) => {
      const next = siblings.filter((name) => !selected.has(name));
      next.splice(index, 0, ...moving);
      onReorder(next);
      tree.current?.focusItem(id);
    };
    const copy = (cut: boolean) => {
      setClipboard({ tokens: selectedTokens, cut });
      void copyText(
        selectedTokens
          .map((entry) => `${entry.cssVar}: ${entry.value};`)
          .join("\n"),
      );
    };
    const source =
      clipboard?.tokens.length === 1 ? clipboard.tokens[0] : undefined;
    const canPaste =
      clipboard &&
      (!clipboard.cut ||
        clipboard.tokens.every(
          (entry) =>
            entry.cssVar !== id && byId.get(entry.cssVar)?.parentId === parent,
        ));
    const paste = () => {
      if (!clipboard || !canPaste) return;
      if (!clipboard.cut) {
        onDuplicate(clipboard.tokens);
        return;
      }
      const cut = new Set(clipboard.tokens.map((entry) => entry.cssVar));
      const next = siblings.filter((name) => !cut.has(name));
      next.splice(next.indexOf(id) + 1, 0, ...cut);
      onReorder(next);
      setClipboard(null);
    };
    return [
      [
        {
          label: t("designEditor.tokens.menu.rename"),
          binding: "$mod+r",
          disabled: !single,
          run: () => onRenamingChange(id),
        },
        {
          label: t("designEditor.keyboardShortcuts.commands.cut"),
          binding: "$mod+x",
          disabled: !sameGroup,
          run: () => copy(true),
        },
        {
          label: t("designEditor.keyboardShortcuts.commands.copy"),
          binding: "$mod+c",
          disabled: false,
          run: () => copy(false),
        },
        {
          label: t("canvasMenu.paste"),
          binding: "$mod+v",
          disabled: !single || !canPaste,
          run: paste,
        },
        {
          label: t("canvasMenu.pasteOver"),
          binding: "$mod+shift+v",
          disabled:
            !single ||
            !source ||
            clipboard?.cut ||
            source.type !== token.type ||
            source.cssVar === id,
          run: () => source && onValueCommit(id, source.value),
        },
        {
          label: t("designEditor.tokens.menu.duplicate"),
          binding: "$mod+d",
          disabled: false,
          run: () => onDuplicate(selectedTokens),
        },
      ],
      [
        {
          label: t("designEditor.keyboardShortcuts.commands.selectAll"),
          binding: "$mod+a",
          disabled: false,
          run: () => setSelection(siblings),
        },
      ],
      moveCommands(
        t,
        move,
        first,
        last,
        siblings.length,
        moving.length,
        sameGroup,
      ),
      [
        {
          label: t("designEditor.tokens.menu.delete"),
          binding: "delete",
          disabled: !single,
          run: () => onDelete(token),
          destructive: true,
        },
      ],
    ];
  }

  const actionLabel = (action: LayerAction) =>
    t(
      action === "rename"
        ? "designEditor.tokens.menu.rename"
        : action === "collapse"
          ? "layersPanel.collapse"
          : "layersPanel.expand",
    );

  return (
    <ContextMenu>
      <ContextMenuTrigger
        render={<div className="flex min-h-0 flex-1 flex-col" />}
      >
        <DesignFileTreeViewport>
          {(height) => (
            <LayerTree
              className="[--layer-tree-row-height:var(--control-height-3)] [--layer-tree-surface:var(--surface-nav)] [&_.layer-tree-disclosure:empty]:hidden [&_.layer-tree-disclosure:empty+.layer-tree-icon]:ms-0"
              aria-label={t("designEditor.tokens.title")}
              viewportHeight={height}
              items={items}
              data-hotkeys-scope="text"
              handle={tree}
              selection={selection}
              onSelectionChange={setSelection}
              rowGapBefore={(item, previous) =>
                item.group && !previous.group ? SECTION_GAP : 0
              }
              getRowProps={(item) => ({
                "data-token-id": item.token?.cssVar,
                "data-section": item.group ? "" : undefined,
                className:
                  clipboard?.cut &&
                  clipboard.tokens.some((entry) => entry.cssVar === item.id)
                    ? "opacity-50"
                    : undefined,
              })}
              canMove={({ ids, targetId, placement }) =>
                placement !== "inside" &&
                Boolean(byId.get(targetId)?.token) &&
                ids.every(
                  (id) =>
                    byId.get(id)?.parentId === byId.get(targetId)?.parentId,
                )
              }
              onItemsChange={(next) => {
                const changed = next.find(
                  (item, index) => item.id !== items[index]?.id,
                );
                if (changed?.token)
                  onReorder(
                    next
                      .filter((item) => item.parentId === changed.parentId)
                      .map((item) => item.id),
                  );
              }}
              onKeyDownCapture={(event) => {
                if (
                  !(event.target instanceof HTMLElement) ||
                  event.nativeEvent.isComposing ||
                  event.altKey
                )
                  return;
                const id = event.target.dataset.tokenId;
                const token = id ? byId.get(id)?.token : undefined;
                if (!token) return;
                if (event.key === "Escape" && clipboard?.cut) {
                  setClipboard(null);
                  event.stopPropagation();
                  return;
                }
                runMenuShortcut(event, commands(token));
              }}
              expanded={expanded}
              onExpandedChange={(ids) =>
                setCollapsed(
                  new Set(
                    items
                      .filter(
                        (item) => item.container && !ids.includes(item.id),
                      )
                      .map((item) => item.id),
                  ),
                )
              }
              renaming={renamingId}
              onRenamingChange={onRenamingChange}
              onItemChange={(item, change) => {
                if (change.name === undefined || !item.token) return;
                const current = tokenDisplayName(item.token.cssVar);
                const problem = validateTokenName(
                  change.name,
                  current,
                  takenNames,
                );
                if (problem) onNameInvalid(problem);
                else if (change.name !== current)
                  onRename(item.token.cssVar, change.name);
              }}
              onItemContextMenu={(item, event) => {
                if (!item.token) {
                  event.preventDefault();
                  event.stopPropagation();
                  return;
                }
                if (!selection.includes(item.id)) setSelection([item.id]);
                event.currentTarget.focus();
                setMenuId(item.id);
              }}
              getActionLabel={actionLabel}
              renderIcon={(item) => {
                if (item.group) return null;
                const token = item.token;
                if (!token) return null;
                if (isColor(token)) {
                  return (
                    <TokenColorPicker
                      name={item.name}
                      value={token.value}
                      onCommit={(value) => onColorCommit(token.cssVar, value)}
                    />
                  );
                }
                const Glyph = typeIcon(token.type);
                return <Glyph aria-hidden />;
              }}
              renderActions={(item, commands) =>
                item.token ? (
                  <LayerTreeValue
                    label={t("designEditor.tokens.valueFor", {
                      name: item.name,
                    })}
                    value={item.token.value}
                    tabIndex={commands.tabIndex}
                    onCommit={(value) =>
                      item.token && onValueCommit(item.token.cssVar, value)
                    }
                  />
                ) : (
                  <span className="text-fg-muted" data-persistent="">
                    {item.count}
                  </span>
                )
              }
              showEmptyDisclosure={false}
              cascadeLocks={false}
            />
          )}
        </DesignFileTreeViewport>
      </ContextMenuTrigger>
      <ContextMenuPopup size="sm">
        {menuToken && <ContextCommands groups={commands(menuToken)} />}
      </ContextMenuPopup>
    </ContextMenu>
  );
}
