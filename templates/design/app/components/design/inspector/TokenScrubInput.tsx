import { useT } from "@agent-native/core/client/i18n";
import {
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuSeparator,
  MenuShortcut,
} from "@agent-native/toolkit/ui/base-ui/menu";
import {
  PropertyTokenCombobox,
  type PropertyTokenCreateFormApi,
  type PropertyTokenOptionGroup,
} from "@agent-native/toolkit/ui/base-ui/property-token-combobox";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import type { DesignTokenType } from "@shared/design-token-types";
import { Fragment, useEffect, useMemo, type ReactNode } from "react";

import { useShortcutLabel } from "@/hooks/use-shortcut-label";

import { useDesignTokenSource } from "../edit-panel/design-color-tokens";
import { useInspectorEdit } from "../edit-panel/inspector-edit-context";
import type { UndoableEdit } from "../edit-panel/style-change-types";
import { ScrubInput, type ScrubInputProps } from "./ScrubInput";
import {
  boundTokenVar,
  buildTokenFieldGroups,
  createdTokenName,
  createdTokenValue,
  isNumericDraft,
  resolveTokenValue,
  tokenFieldName,
  tokenLibraries,
  tokenLibraryName,
  unitlessTokenValue,
  tokenOptionMatchesDraft,
  type TokenFieldGroup,
  type TokenLibrary,
} from "./token-field-options";
import { TokenCreateForm, type TokenWrites } from "./TokenCreateForm";

export interface TokenFieldExtraItem {
  key: string;
  label: string;
  icon?: ReactNode;
  active?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

export interface TokenFieldExtraGroup {
  key: string;
  label?: string | undefined;
  items: TokenFieldExtraItem[];
  show?: "always" | "empty";
}

export interface TokenFieldBinding {
  accepts: readonly DesignTokenType[];
  authored: string | undefined;
  onBind: (cssVar: string, resolved: string) => void;
  onDetach: (resolved: string | null) => void;
  extraGroups?: TokenFieldExtraGroup[];
  leadingRows?: TokenFieldExtraItem[];
  property?: string;
  mixedTokens?: boolean;
}

const TYPE_LABEL_KEY: Partial<Record<DesignTokenType, string>> = {
  color: "designEditor.tokens.types.color",
  "font-family": "designEditor.tokens.types.fontFamily",
  "font-weight": "designEditor.tokens.types.fontWeight",
  "font-size": "designEditor.tokens.types.fontSize",
  "line-height": "designEditor.tokens.types.lineHeight",
  "letter-spacing": "designEditor.tokens.types.letterSpacing",
  spacing: "designEditor.tokens.types.spacing",
  container: "designEditor.tokens.types.container",
  breakpoint: "designEditor.tokens.types.breakpoint",
  radius: "designEditor.tokens.types.radius",
  shadow: "designEditor.tokens.types.shadow",
  opacity: "designEditor.tokens.types.opacity",
};

const TOKEN_UNDO_TOAST = "token-undo";

export interface TokenMenuGroup {
  key: string;
  label: string | undefined;
  options: TokenFieldGroup["options"];
}

export function useTokenFieldMenu(
  binding: Pick<TokenFieldBinding, "accepts" | "authored"> | undefined,
) {
  const t = useT();
  const source = useDesignTokenSource();
  const tokens =
    source?.tokens.status === "ready" ? source.tokens.tokens : undefined;
  const boundVar = binding ? boundTokenVar(binding.authored) : null;
  return useMemo(() => {
    const groups = mergeLibraries(
      tokens && binding ? buildTokenFieldGroups(tokens, binding.accepts) : [],
    );
    const byVar = new Map((tokens ?? []).map((token) => [token.cssVar, token]));
    const menuGroups: TokenMenuGroup[] = groups.map((group) => ({
      key: `${group.type}:${group.tier}`,
      label: groups.length > 1 ? tokenGroupLabel(t, group, groups) : undefined,
      options: group.options,
    }));
    return {
      request: () => source?.request(),
      status: source?.tokens.status ?? null,
      boundVar,
      boundResolved:
        boundVar && tokens
          ? resolveTokenValue(`var(${boundVar})`, byVar)
          : null,
      groups: menuGroups,
    };
  }, [tokens, binding, boundVar, source, t]);
}

function tokenTypeLabel(t: ReturnType<typeof useT>, type: DesignTokenType) {
  const key = TYPE_LABEL_KEY[type];
  return key ? t(key) : type;
}

function mergeLibraries(groups: readonly TokenFieldGroup[]): TokenFieldGroup[] {
  const merged = new Map<string, TokenFieldGroup>();
  for (const group of groups) {
    const key = `${group.type}:${group.tier}`;
    const existing = merged.get(key);
    if (existing) existing.options.push(...group.options);
    else merged.set(key, { ...group, options: [...group.options] });
  }
  return [...merged.values()];
}

function tokenGroupLabel(
  t: ReturnType<typeof useT>,
  group: TokenFieldGroup,
  groups: readonly TokenFieldGroup[],
): string {
  const type = tokenTypeLabel(t, group.type);
  const split =
    group.tier === "primitive" &&
    groups.some(
      (other) => other.type === group.type && other.tier === "semantic",
    );
  return split
    ? t("designEditor.tokens.field.primitives", { group: type })
    : type;
}

export function showTokenUndoToast(
  t: ReturnType<typeof useT>,
  {
    title,
    description,
    edit,
    afterUndo,
  }: {
    title: string;
    description?: string;
    edit: UndoableEdit | null;
    afterUndo?: () => void;
  },
) {
  toast.add({
    id: TOKEN_UNDO_TOAST,
    title,
    ...(description ? { description } : {}),
    ...(edit
      ? {
          actionProps: {
            children: t("designEditor.tokens.field.undo"),
            onClick: () => {
              toast.close(TOKEN_UNDO_TOAST);
              if (edit.undo()) afterUndo?.();
            },
          },
        }
      : {}),
  });
}

export function useTrackUndoableEdit() {
  const inspector = useInspectorEdit();
  return (edit: () => void): UndoableEdit | null => {
    if (inspector.trackUndoableEdit) return inspector.trackUndoableEdit(edit);
    edit();
    return null;
  };
}

type TokenFieldMenuState = ReturnType<typeof useTokenFieldMenu>;

export function TokenMenuItems({
  binding,
  menu,
  trailingSeparator = false,
}: {
  binding: Pick<TokenFieldBinding, "onBind" | "onDetach">;
  menu: TokenFieldMenuState;
  trailingSeparator?: boolean;
}) {
  const t = useT();
  const detachShortcut = useShortcutLabel("backspace");
  const sections: ReactNode[] = [];
  if (menu.boundVar) {
    sections.push(
      <MenuItem
        key="detach"
        onClick={() => binding.onDetach(menu.boundResolved)}
        trailing={<MenuShortcut>{detachShortcut}</MenuShortcut>}
      >
        <span className="min-w-0 flex-1 truncate">
          {t("designEditor.tokens.field.detach")}
        </span>
      </MenuItem>,
    );
  }
  if (menu.status === "loading" || menu.status === "error") {
    sections.push(
      <MenuGroupLabel key="status">
        {menu.status === "loading"
          ? t("designEditor.tokens.field.loading")
          : t("editPanel.colorPicker.tokensFailed")}
      </MenuGroupLabel>,
    );
  }
  if (menu.groups.length > 0) {
    sections.push(
      <Fragment key="tokens">
        {menu.groups.map((group) => (
          <MenuGroup key={group.key}>
            {group.label ? (
              <MenuGroupLabel>{group.label}</MenuGroupLabel>
            ) : null}
            {group.options.map((option) => (
              <MenuItem
                key={option.cssVar}
                data-token-field-option={option.name}
                onClick={() => binding.onBind(option.cssVar, option.resolved)}
              >
                <span className="min-w-0 flex-1 truncate">{option.name}</span>
                <Text color="gray" className="shrink-0 tabular-nums">
                  {option.value}
                </Text>
              </MenuItem>
            ))}
          </MenuGroup>
        ))}
      </Fragment>,
    );
  }
  const items = sections.flatMap((section, index) =>
    index ? [<MenuSeparator key={`separator-${index}`} />, section] : [section],
  );
  if (trailingSeparator && items.length) {
    items.push(<MenuSeparator key="separator-end" />);
  }
  return <>{items}</>;
}

export function TokenScrubInput({
  tokenBinding,
  chevronClassName,
  showChevron = true,
  ...props
}: ScrubInputProps & {
  tokenBinding?: TokenFieldBinding | undefined;
  chevronClassName?: string | undefined;
  showChevron?: boolean;
}) {
  if (!tokenBinding) return <ScrubInput {...props} />;
  return (
    <TokenCombobox
      {...props}
      binding={tokenBinding}
      chevronClassName={chevronClassName}
      showChevron={showChevron}
    />
  );
}

function TokenCombobox({
  binding,
  chevronClassName,
  showChevron,
  ...props
}: ScrubInputProps & {
  binding: TokenFieldBinding;
  chevronClassName?: string | undefined;
  showChevron: boolean;
}) {
  const t = useT();
  const source = useDesignTokenSource();
  const inspector = useInspectorEdit();
  const mixedTokens = Boolean(binding.mixedTokens);
  const mixed = Boolean(props.mixed) || mixedTokens;
  const boundVar = mixed ? null : boundTokenVar(binding.authored);
  const boundName = boundVar ? tokenFieldName(boundVar) : null;
  const tokens =
    source?.tokens.status === "ready" ? source.tokens.tokens : undefined;
  const byVar = useMemo(
    () => new Map((tokens ?? []).map((token) => [token.cssVar, token])),
    [tokens],
  );
  const boundResolved = useMemo(
    () =>
      boundVar && tokens ? resolveTokenValue(`var(${boundVar})`, byVar) : null,
    [boundVar, tokens, byVar],
  );
  const libraries = useMemo(() => tokenLibraries(tokens ?? []), [tokens]);
  const propertyName = props.ariaLabel ?? props.label;
  const createType =
    binding.accepts.length > 0 ? binding.accepts[0] : undefined;

  const track = useTrackUndoableEdit();

  const detach = () => {
    const name = boundName;
    const edit = track(() => binding.onDetach(boundResolved));
    if (name) {
      showTokenUndoToast(t, {
        title: t("designEditor.tokens.field.detached", { name }),
        edit,
      });
    }
  };

  const detachEachLayer = () => {
    const property = binding.property;
    const commit = inspector.commitByTarget;
    if (!property || !commit) return;
    const patches = inspector.targets.map((target) => {
      const cssVar = boundTokenVar(target.elementInfo.inlineStyles?.[property]);
      const resolved = cssVar
        ? resolveTokenValue(`var(${cssVar})`, byVar)
        : null;
      return {
        fileId: target.fileId,
        layerId: target.layerId,
        styles: resolved ? { [property]: resolved } : null,
      };
    });
    if (patches.some((patch) => patch.styles === null)) {
      toast.add({
        type: "error",
        title: t("designEditor.tokens.field.detachFailed"),
      });
      return;
    }
    const outcome = { applied: false };
    const edit = track(() => {
      outcome.applied = commit(
        patches.map((patch) => ({ ...patch, styles: patch.styles ?? {} })),
      );
    });
    if (!outcome.applied) {
      toast.add({
        type: "error",
        title: t("designEditor.tokens.field.detachFailed"),
      });
      return;
    }
    showTokenUndoToast(t, {
      title: t("designEditor.tokens.field.detachedFromLayers", {
        property: propertyName.toLowerCase(),
        count: String(patches.length),
      }),
      edit,
    });
  };

  const createToken = async (
    {
      name,
      value,
      library,
    }: {
      name: string;
      value: string;
      library: TokenLibrary;
    },
    writes: TokenWrites,
  ) => {
    if (!source || !createType) return;
    const cssVar = `--${name}`;
    const designId = source.designId;
    const result = (await writes.apply({
      designId,
      edits: [
        {
          cssVar,
          value,
          type: createType,
          ...(library.source ? { source: library.source } : {}),
        },
      ],
    })) as { resolvedCssVars?: Record<string, string> } | undefined;
    if (result?.resolvedCssVars) {
      inspector.onTokensApplied?.(result.resolvedCssVars);
    }
    const edit = track(() => binding.onBind(cssVar, value));
    showTokenUndoToast(t, {
      title: t("designEditor.tokens.field.created", { name }),
      description: t("designEditor.tokens.field.createdIn", {
        library: tokenLibraryName(t, library),
        property: propertyName,
      }),
      edit,
      afterUndo: () => {
        writes
          .remove({ designId, cssVar, force: true })
          .catch((error: unknown) =>
            toast.add({
              type: "error",
              title: t("designEditor.tokens.deleteFailed", {
                message: error instanceof Error ? error.message : String(error),
              }),
            }),
          );
      },
    });
  };

  const defaultLibrary = (groups: readonly TokenFieldGroup[]) =>
    groups.find(
      (group) => group.type === createType && group.library.kind !== "file",
    )?.library ??
    groups.find((group) => group.type === createType)?.library ??
    libraries.find((library) => library.kind !== "file") ??
    libraries[0];

  useEffect(() => source?.request(), [source]);
  const hasOptions =
    source?.tokens.status === "error" ||
    boundVar !== null ||
    (binding.extraGroups ?? []).some((group) => group.items.length > 0) ||
    (tokens !== undefined &&
      buildTokenFieldGroups(tokens, binding.accepts, "", props.unit).length >
        0);

  const groupsFor = (query: string): PropertyTokenOptionGroup[] => {
    const tokenGroups: TokenFieldGroup[] = tokens
      ? buildTokenFieldGroups(tokens, binding.accepts, query, props.unit)
      : [];
    const numeric = query.trim() !== "" && isNumericDraft(query);
    const toOption = (option: TokenFieldGroup["options"][number]) => ({
      id: option.name,
      label: option.name,
      detail: option.value,
      selected: option.cssVar === boundVar,
      onSelect: () => binding.onBind(option.cssVar, option.resolved),
    });
    const exact = numeric
      ? tokenGroups.flatMap((group) =>
          group.options.filter((option) =>
            tokenOptionMatchesDraft(option, query),
          ),
        )
      : [];
    const exactVars = new Set(exact.map((option) => option.cssVar));
    const listed = mergeLibraries(tokenGroups);
    const withTokens: PropertyTokenOptionGroup[] = listed
      .map((group) => ({
        id: `${group.type}:${group.tier}`,
        label: tokenGroupLabel(t, group, listed),
        options: group.options
          .filter((option) => !exactVars.has(option.cssVar))
          .map(toOption),
      }))
      .filter((group) => group.options.length > 0);
    const extra = query
      ? []
      : (binding.extraGroups ?? [])
          .filter((group) => group.show !== "empty" || withTokens.length === 0)
          .map((group) => ({
            id: group.key,
            label: group.label,
            options: group.items.map((item) => ({
              id: `${group.key}-${item.key}`,
              label: item.label,
              icon: item.icon,
              selected: Boolean(item.active),
              ...(item.disabled !== undefined && { disabled: item.disabled }),
              onSelect: item.onSelect,
            })),
          }));
    return [
      ...(exact.length > 0
        ? [
            {
              id: "matches-draft",
              matchesDraft: true,
              options: exact.map(toOption),
            },
          ]
        : []),
      ...extra,
      ...withTokens,
    ];
  };

  const draftRows = (query: string) => {
    const typed = query.trim();
    if (!typed || !isNumericDraft(typed)) return null;
    const value =
      createType && tokens && Number.isFinite(Number(typed))
        ? createdTokenValue(createType, typed, props.unit)
        : null;
    return {
      use: t("designEditor.tokens.field.use", { value: typed }),
      ...(value && createType && libraries.length > 0
        ? {
            create: {
              label: t("designEditor.tokens.field.createFrom", {
                value: typed,
              }),
              form: (api: PropertyTokenCreateFormApi) => (
                <TokenCreateForm
                  type={createType}
                  initialName={createdTokenName(createType, typed)}
                  value={value}
                  libraries={libraries}
                  defaultLibrary={defaultLibrary(
                    tokens
                      ? buildTokenFieldGroups(
                          tokens,
                          binding.accepts,
                          "",
                          props.unit,
                        )
                      : [],
                  )}
                  taken={
                    new Set(
                      (tokens ?? []).map((token) =>
                        tokenFieldName(token.cssVar),
                      ),
                    )
                  }
                  onCancel={api.cancel}
                  onCreate={async (name, library, writes) => {
                    await createToken({ name, value, library }, writes);
                    api.done();
                  }}
                />
              ),
            },
          }
        : {}),
    };
  };

  if (!hasOptions) return <ScrubInput {...props} />;

  return (
    <PropertyTokenCombobox
      groups={groupsFor}
      status={source?.tokens.status ?? "ready"}
      bound={boundName ? { label: boundName, detach } : null}
      mixed={mixed}
      mixedDetach={
        mixedTokens && binding.property && inspector.commitByTarget
          ? {
              label: t("designEditor.tokens.field.detachFromLayers", {
                count: String(inspector.targets.length),
              }),
              detach: detachEachLayer,
            }
          : null
      }
      leadingRows={(binding.leadingRows ?? []).map((item) => ({
        id: item.key,
        label: item.label,
        icon: item.icon,
        selected: Boolean(item.active),
        ...(item.disabled !== undefined && { disabled: item.disabled }),
        onSelect: item.onSelect,
      }))}
      draftRows={draftRows}
      disabled={props.disabled ?? false}
      onOpen={() => source?.request()}
      refocusKey={binding.authored}
      showChevron={showChevron}
      chevronClassName={chevronClassName}
      popupProps={{
        "data-design-chrome-region": "right-panel",
        "data-design-canvas-passthrough": "",
      }}
      labels={{
        open: t("designEditor.tokens.field.open"),
        detach: t("designEditor.tokens.field.detach"),
        loading: t("designEditor.tokens.field.loading"),
        error: t("editPanel.colorPicker.tokensFailed"),
        empty: t("designEditor.tokens.field.empty"),
        noMatches: (query) =>
          t("designEditor.tokens.field.noMatches", {
            label: propertyName,
            query,
          }),
      }}
    >
      {(field) => (
        <ScrubInput
          {...props}
          mixed={mixed}
          {...(mixedTokens
            ? { mixedLabel: t("designEditor.tokens.field.mixedTokens") }
            : {})}
          textValue={field.textValue ?? props.textValue}
          tokenChip={
            boundResolved !== null && field.textValue !== undefined
              ? unitlessTokenValue(boundResolved, props.unit)
              : undefined
          }
          apiRef={field.apiRef}
          onInputKeyDown={(event) => {
            field.onKeyDown(event);
            return event.defaultPrevented;
          }}
          onDraftChange={field.onDraftChange}
          inputAriaProps={field.inputProps}
          trailing={
            field.suffix && props.trailing ? (
              <>
                {field.suffix}
                {props.trailing}
              </>
            ) : (
              (field.suffix ?? props.trailing)
            )
          }
        />
      )}
    </PropertyTokenCombobox>
  );
}
