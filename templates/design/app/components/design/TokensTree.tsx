import { useT } from "@agent-native/core/client/i18n";
import {
  ContextMenu,
  ContextMenuItem,
  ContextMenuPopup,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/context-menu";
import { DesignFileTreeViewport } from "@agent-native/toolkit/ui/base-ui/design-file-panel";
import {
  LayerTree,
  type LayerAction,
  type LayerRecord,
} from "@agent-native/toolkit/ui/base-ui/layer-tree";
import { LayerTreeValue } from "@agent-native/toolkit/ui/base-ui/layer-tree-value";
import {
  DESIGN_TOKEN_GROUPS,
  type DesignToken,
  type DesignTokenGroup,
  type DesignTokenGroupName,
  type DesignTokenType,
} from "@shared/design-token-types";
import { useMemo, useState } from "react";

import { TokenColorPicker } from "./TokenColorPicker";

export type TokenSortKey = "stored" | "name" | "value" | "type";
export type TokenSort = { by: TokenSortKey; direction: "asc" | "desc" };

const TOKEN_NAME = /^[a-z0-9][a-z0-9-]*$/;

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
  onDuplicate: (token: DesignToken) => void;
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
  onDuplicate,
  onDelete,
}: TokensTreeProps) {
  const t = useT();
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [menuToken, setMenuToken] = useState<DesignToken | null>(null);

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
              className="[--layer-tree-surface:var(--surface-nav)] [&_.layer-tree-disclosure:empty]:hidden [&_.layer-tree-disclosure:empty+.layer-tree-icon]:ms-0"
              aria-label={t("designEditor.tokens.title")}
              viewportHeight={height}
              items={items}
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
                setMenuToken(item.token);
              }}
              getActionLabel={actionLabel}
              renderIcon={(item) => {
                if (item.group) {
                  const { Icon } = groupMeta(item.group);
                  return <Icon aria-hidden />;
                }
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
        {menuToken ? (
          <>
            <ContextMenuItem onClick={() => onRenamingChange(menuToken.cssVar)}>
              {t("designEditor.tokens.menu.rename")}
            </ContextMenuItem>
            <ContextMenuItem onClick={() => onDuplicate(menuToken)}>
              {t("designEditor.tokens.menu.duplicate")}
            </ContextMenuItem>
            <ContextMenuItem onClick={() => onDelete(menuToken)}>
              {t("designEditor.tokens.menu.delete")}
            </ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuItem
              onClick={() =>
                void navigator.clipboard.writeText(
                  tokenDisplayName(menuToken.cssVar),
                )
              }
            >
              {t("designEditor.tokens.menu.copyName")}
            </ContextMenuItem>
            <ContextMenuItem
              onClick={() =>
                void navigator.clipboard.writeText(`var(${menuToken.cssVar})`)
              }
            >
              {t("designEditor.tokens.menu.copyVariable")}
            </ContextMenuItem>
          </>
        ) : null}
      </ContextMenuPopup>
    </ContextMenu>
  );
}
