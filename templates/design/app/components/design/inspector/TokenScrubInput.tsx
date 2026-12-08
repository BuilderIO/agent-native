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
  type PropertyTokenOptionGroup,
} from "@agent-native/toolkit/ui/base-ui/property-token-combobox";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import type { DesignTokenType } from "@shared/design-token-types";
import { Fragment, useEffect, useMemo, type ReactNode } from "react";

import { useShortcutLabel } from "@/hooks/use-shortcut-label";

import { useDesignTokenSource } from "../edit-panel/design-color-tokens";
import { ScrubInput, type ScrubInputProps } from "./ScrubInput";
import {
  boundTokenVar,
  buildTokenFieldGroups,
  resolveTokenValue,
  tokenFieldName,
  tokenGroupShowsTier,
  type TokenFieldGroup,
} from "./token-field-options";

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
    const groups =
      tokens && binding ? buildTokenFieldGroups(tokens, binding.accepts) : [];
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

function tokenGroupLabel(
  t: ReturnType<typeof useT>,
  group: TokenFieldGroup,
  groups: readonly TokenFieldGroup[],
): string {
  const key = TYPE_LABEL_KEY[group.type];
  const label = key ? t(key) : group.type;
  return tokenGroupShowsTier(group, groups)
    ? t("designEditor.tokens.field.primitives", { group: label })
    : label;
}

type TokenFieldMenuState = ReturnType<typeof useTokenFieldMenu>;

/**
 * A token field's menu head: Detach (Backspace) when a token is bound, the
 * load state, then the tokens the field accepts. Sections are split by
 * separators; `trailingSeparator` adds one after them for the caller's items.
 */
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
  const boundVar = props.mixed ? null : boundTokenVar(binding.authored);
  const boundName = boundVar ? tokenFieldName(boundVar) : null;
  const tokens =
    source?.tokens.status === "ready" ? source.tokens.tokens : undefined;
  const boundResolved = useMemo(
    () =>
      boundVar && tokens
        ? resolveTokenValue(
            `var(${boundVar})`,
            new Map(tokens.map((token) => [token.cssVar, token])),
          )
        : null,
    [boundVar, tokens],
  );

  // The list is only worth a chevron once it has something to pick: a bound
  // token, a matching token, or the field's own rows (presets, modes). A
  // failed load keeps it, so the failure reads as one and not as no tokens.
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
    const withTokens = tokenGroups.map((group) => ({
      id: `${group.type}:${group.tier}`,
      label: tokenGroupLabel(t, group, tokenGroups),
      options: group.options.map((option) => ({
        id: option.name,
        label: option.name,
        detail: option.value,
        selected: option.cssVar === boundVar,
        onSelect: () => binding.onBind(option.cssVar, option.resolved),
      })),
    }));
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
    const labelled = [...withTokens, ...extra];
    return labelled.length > 1
      ? labelled
      : labelled.map((group) => ({ ...group, label: undefined }));
  };

  if (!hasOptions) return <ScrubInput {...props} />;

  return (
    <PropertyTokenCombobox
      groups={groupsFor}
      status={source?.tokens.status ?? "ready"}
      bound={
        boundName
          ? {
              label: boundName,
              detach: () => binding.onDetach(boundResolved),
            }
          : null
      }
      mixed={props.mixed ?? false}
      disabled={props.disabled ?? false}
      onOpen={() => source?.request()}
      refocusKey={binding.authored}
      showChevron={showChevron}
      chevronClassName={chevronClassName}
      popupProps={{ "data-design-chrome-region": "right-panel" }}
      labels={{
        open: t("designEditor.tokens.field.open"),
        detach: t("designEditor.tokens.field.detach"),
        loading: t("designEditor.tokens.field.loading"),
        error: t("editPanel.colorPicker.tokensFailed"),
        empty: t("designEditor.tokens.field.empty"),
        noMatches: t("designEditor.tokens.noMatches"),
      }}
    >
      {(field) => (
        <ScrubInput
          {...props}
          textValue={field.textValue ?? props.textValue}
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
