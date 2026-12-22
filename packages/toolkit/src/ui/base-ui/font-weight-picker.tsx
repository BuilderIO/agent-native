import { IconBackspace } from "@tabler/icons-react";
import * as React from "react";

import {
  Select,
  SelectGroup,
  SelectItem,
  SelectPopup,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "./select.js";
import { TokenChip } from "./token-chip.js";

/** One weight, such as `{ value: "700", label: "Bold 700" }`. */
export interface FontWeightPickerOption {
  value: string;
  label: string;
  /** Starts a new section: a separator is drawn above this option. */
  separatorBefore?: boolean;
}

/** A font-weight token, chosen as `var(<cssVar>)`. */
export interface FontWeightPickerToken {
  name: string;
  cssVar: string;
  /** The weight the token resolves to, shown after its name. */
  value: string;
}

export type FontWeightPickerTokens =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; tokens: readonly FontWeightPickerToken[] };

/** The picker's copy, English by default. */
export interface FontWeightPickerLabels {
  popup: string;
  mixed: string;
  tokens: string;
  detach: string;
  tokensLoading: string;
  tokensError: string;
}

const DEFAULT_LABELS: FontWeightPickerLabels = {
  popup: "Weight",
  mixed: "Mixed",
  tokens: "Tokens",
  detach: "Detach token",
  tokensLoading: "Loading tokens",
  tokensError: "Couldn't load tokens.",
};

const DETACH = "\u0000detach";
const STATUS = "\u0000status";
const TOKEN_VALUE = /^var\(\s*(--[\w-]+)\s*(?:,[\s\S]*)?\)$/;

export interface FontWeightPickerProps {
  /** The weight, or `var(--token)` for a weight token. */
  value: string;
  onValueChange: (value: string) => void;
  options: readonly FontWeightPickerOption[];
  /** The design's weight tokens, listed after the weights. */
  tokens?: FontWeightPickerTokens;
  /** Lists Detach first under Tokens while `value` is a token. */
  onDetach?: () => void;
  /** The selection holds several weights; the trigger reads `labels.mixed`. */
  mixed?: boolean;
  /** Called as the list opens and closes. */
  onOpenChange?: (open: boolean) => void;
  labels?: Partial<FontWeightPickerLabels>;
  className?: string;
  "aria-label": string;
  /** Attributes for the popup, such as a host's `data-*` region marker. */
  popupProps?: Record<`data-${string}`, string>;
  /** A leading glyph inside the trigger, before the weight. */
  icon?: React.ReactNode;
}

/**
 * Picks a font weight: a select listing the weights, then after a separator
 * the design's weight tokens when it has any, with Detach first while a token is bound. The
 * trigger names the weight or the bound token.
 *
 * @import import { FontWeightPicker } from "@agent-native/toolkit/ui/base-ui/font-weight-picker";
 */
export function FontWeightPicker({
  value,
  onValueChange,
  options,
  tokens,
  onDetach,
  mixed = false,
  onOpenChange,
  labels: labelsProp,
  className,
  "aria-label": ariaLabel,
  popupProps,
  icon,
}: FontWeightPickerProps) {
  const labels = { ...DEFAULT_LABELS, ...labelsProp };
  const boundVar = mixed ? undefined : TOKEN_VALUE.exec(value.trim())?.[1];
  const boundToken =
    boundVar !== undefined && tokens?.status === "ready"
      ? tokens.tokens.find((token) => token.cssVar === boundVar)
      : undefined;
  const triggerLabel = mixed
    ? labels.mixed
    : boundVar !== undefined
      ? (boundToken?.name ?? boundVar.replace(/^--/, ""))
      : (options.find((option) => option.value === value)?.label ?? value);
  const tokenChip = boundToken
    ? (options.find((option) => option.value === boundToken.value)?.label ??
      boundToken.value)
    : boundVar?.replace(/^--/, "");
  const selected = mixed
    ? null
    : boundVar !== undefined
      ? `var(${boundVar})`
      : value;
  const status =
    tokens?.status === "loading"
      ? labels.tokensLoading
      : tokens?.status === "error"
        ? labels.tokensError
        : null;
  const hasTokenSection =
    tokens !== undefined &&
    (status !== null ||
      (onDetach !== undefined && boundVar !== undefined) ||
      (tokens.status === "ready" && tokens.tokens.length > 0));

  return (
    <Select<string | null>
      aria-label={ariaLabel}
      value={selected}
      onValueChange={(next) => {
        if (next === DETACH) onDetach?.();
        else if (next !== null && next !== STATUS) onValueChange(next);
      }}
      {...(onOpenChange ? { onOpenChange: (open) => onOpenChange(open) } : {})}
    >
      <SelectTrigger title={triggerLabel} className={className}>
        {icon ? (
          <span className="select-leading" aria-hidden>
            {icon}
          </span>
        ) : null}
        <SelectValue>
          {boundVar !== undefined ? (
            <TokenChip>{tokenChip}</TokenChip>
          ) : (
            triggerLabel
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectPopup {...popupProps} aria-label={labels.popup}>
        {options.map((option) => (
          <React.Fragment key={option.value}>
            {option.separatorBefore ? <SelectSeparator /> : null}
            <SelectItem value={option.value}>{option.label}</SelectItem>
          </React.Fragment>
        ))}
        {tokens && hasTokenSection ? (
          <>
            <SelectSeparator />
            <SelectGroup aria-label={labels.tokens}>
              {onDetach && boundVar !== undefined ? (
                <SelectItem value={DETACH}>
                  {labels.detach}
                  <IconBackspace
                    aria-hidden
                    className="select-item-detail property-token-shortcut"
                  />
                </SelectItem>
              ) : null}
              {status !== null ? (
                <SelectItem value={STATUS} disabled>
                  {status}
                </SelectItem>
              ) : null}
              {tokens.status === "ready"
                ? tokens.tokens.map((token) => (
                    <SelectItem
                      key={token.cssVar}
                      value={`var(${token.cssVar})`}
                    >
                      {token.name}
                      <span className="select-item-detail">{token.value}</span>
                    </SelectItem>
                  ))
                : null}
            </SelectGroup>
          </>
        ) : null}
      </SelectPopup>
    </Select>
  );
}
