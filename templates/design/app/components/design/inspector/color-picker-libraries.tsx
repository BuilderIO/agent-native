import { useT } from "@agent-native/core/client/i18n";
import { ColorSwatch } from "@agent-native/toolkit/ui/base-ui/color-swatch";
import { Input, InputSlot } from "@agent-native/toolkit/ui/base-ui/input";
import {
  Item,
  ItemContent,
  ItemMedia,
  ItemTitle,
} from "@agent-native/toolkit/ui/base-ui/item";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { CheckIcon, MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { parseCssColor, rgbaToHex } from "@shared/color-utils";
import { useMemo, useState } from "react";

import { cn } from "@/lib/utils";

import {
  filterTokens,
  resolveVarColor,
  tokenVarCss,
  type DesignColorToken,
  type DesignColorTokens,
} from "./color-picker-tokens";

// Libraries keeps the Custom pane's height and scrolls inside it, so a long
// token list never grows the popover. 466 + the 40px header is Figma's 506.
const LIBRARIES_HEIGHT = "h-116.5";

/**
 * The picker's Libraries pane: the design's color tokens with a search field.
 * Selecting a token only reports it; the caller binds the fill to
 * `var(--token)`. There is no way to create a token here.
 */
export function ColorLibraries({
  tokens,
  activeVar,
  disabled,
  onPick,
}: {
  tokens: DesignColorTokens | undefined;
  /** The custom property the fill is bound to, when it is bound to one. */
  activeVar?: string;
  disabled: boolean;
  onPick: (token: DesignColorToken) => void;
}) {
  const t = useT();
  const [query, setQuery] = useState("");

  if (!tokens || tokens.status === "loading") {
    return (
      <div
        className={cn("flex flex-col gap-1 p-3", LIBRARIES_HEIGHT)}
        aria-busy="true"
      >
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex items-center gap-2 px-1">
            <Skeleton className="size-4" />
            <Skeleton className="h-3 w-24" />
          </div>
        ))}
      </div>
    );
  }
  if (tokens.status === "error") {
    return (
      <Text
        as="p"
        role="alert"
        color="gray"
        className={cn("px-3 py-4", LIBRARIES_HEIGHT)}
      >
        {t("editPanel.colorPicker.tokensFailed")}
      </Text>
    );
  }
  if (tokens.tokens.length === 0) {
    return (
      <Text as="p" color="gray" className={cn("px-3 py-4", LIBRARIES_HEIGHT)}>
        {t("editPanel.colorPicker.noTokens")}
      </Text>
    );
  }

  return (
    <LibraryList
      tokens={tokens}
      query={query}
      onQueryChange={setQuery}
      activeVar={activeVar}
      disabled={disabled}
      onPick={onPick}
    />
  );
}

function LibraryList({
  tokens,
  query,
  onQueryChange,
  activeVar,
  disabled,
  onPick,
}: {
  tokens: Extract<DesignColorTokens, { status: "ready" }>;
  query: string;
  onQueryChange: (query: string) => void;
  activeVar?: string;
  disabled: boolean;
  onPick: (token: DesignColorToken) => void;
}) {
  const t = useT();
  const shown = useMemo(
    () => filterTokens(tokens.tokens, query),
    [tokens, query],
  );

  return (
    <div className={cn("flex flex-col", LIBRARIES_HEIGHT)}>
      <div className="flex h-8 shrink-0 items-center border-b border-line-subtle px-1">
        <Input
          type="text"
          value={query}
          disabled={disabled}
          spellCheck={false}
          autoComplete="off"
          aria-label={t("editPanel.colorPicker.searchTokens")}
          placeholder={t("editPanel.colorPicker.search")}
          className="flex-1"
          onChange={(event) => onQueryChange(event.target.value)}
        >
          <InputSlot side="left">
            <MagnifyingGlassIcon aria-hidden />
          </InputSlot>
        </Input>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-1">
        {shown.length === 0 ? (
          <Text as="p" color="gray" className="px-2 py-2">
            {t("editPanel.colorPicker.noTokenMatches")}
          </Text>
        ) : (
          shown.map((token) => (
            <TokenRow
              key={token.cssVar}
              token={token}
              tokens={tokens}
              active={token.cssVar === activeVar}
              disabled={disabled}
              onPick={onPick}
            />
          ))
        )}
      </div>
    </div>
  );
}

function TokenRow({
  token,
  tokens,
  active,
  disabled,
  onPick,
}: {
  token: DesignColorToken;
  tokens: DesignColorTokens;
  active: boolean;
  disabled: boolean;
  onPick: (token: DesignColorToken) => void;
}) {
  const t = useT();
  const resolution = resolveVarColor(tokenVarCss(token.cssVar), tokens);
  const preview = resolution?.kind === "color" ? resolution.css : null;
  const parsed = preview ? parseCssColor(preview) : null;
  const hex = parsed ? rgbaToHex(parsed).replace(/^#/, "").toUpperCase() : null;
  return (
    <Item
      size="xs"
      variant={active ? "soft" : "ghost"}
      className="[--item-min-height:var(--control-height-3)]"
      render={
        <button
          type="button"
          disabled={disabled}
          aria-current={active || undefined}
          title={
            preview
              ? token.cssVar
              : `${token.cssVar} — ${t("editPanel.colorPicker.tokenNoPreview")}`
          }
          onClick={() => onPick(token)}
        />
      }
    >
      <ItemMedia>
        {preview ? (
          <ColorSwatch size="sm" value={preview} aria-hidden />
        ) : (
          <ColorSwatch size="sm" value="transparent" unresolved aria-hidden />
        )}
      </ItemMedia>
      <ItemContent>
        <ItemTitle className="truncate">{token.name}</ItemTitle>
      </ItemContent>
      {hex ? (
        <Text color="gray" className="shrink-0 tabular-nums">
          {hex}
        </Text>
      ) : null}
      {active ? <CheckIcon aria-hidden className="shrink-0" /> : null}
    </Item>
  );
}
