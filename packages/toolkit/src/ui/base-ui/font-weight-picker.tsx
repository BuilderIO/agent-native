import { IconCheck, IconChevronDown, IconX } from "@tabler/icons-react";
import * as React from "react";

import { cn } from "../../utils.js";
import { FontPickerHeader, FontPickerStatus } from "./font-picker-shell.js";
import { Popover, PopoverPopup, PopoverTrigger } from "./popover.js";

export type FontWeightPickerTab = "weights" | "tokens";

/** One weight, such as `{ value: "700", label: "Bold 700" }`. */
export interface FontWeightPickerOption {
  value: string;
  label: string;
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
  weights: string;
  tokens: string;
  close: string;
  detach: string;
  tokensLoading: string;
  tokensError: string;
  noTokens: string;
}

const DEFAULT_LABELS: FontWeightPickerLabels = {
  popup: "Weight",
  mixed: "Mixed",
  weights: "Weights",
  tokens: "Tokens",
  close: "Close",
  detach: "Detach token",
  tokensLoading: "Loading tokens",
  tokensError: "Couldn't load tokens.",
  noTokens: "No weight tokens",
};

const ROW_HEIGHT = 24;
const TOKEN_VALUE = /^var\(\s*(--[\w-]+)\s*(?:,[\s\S]*)?\)$/;

interface WeightRow {
  key: string;
  value: string;
  label: string;
  detail?: string;
  detach?: true;
}

export interface FontWeightPickerProps {
  /** The weight, or `var(--token)` for a weight token. */
  value: string;
  onValueChange: (value: string) => void;
  options: readonly FontWeightPickerOption[];
  /** The design's weight tokens. Without them the popup has no Tokens tab. */
  tokens?: FontWeightPickerTokens;
  /** Lists Detach first on the Tokens tab while `value` is a token. */
  onDetach?: () => void;
  /** The selection holds several weights; the trigger reads `labels.mixed`. */
  mixed?: boolean;
  /** Called as the popup opens and closes. */
  onOpenChange?: (open: boolean) => void;
  labels?: Partial<FontWeightPickerLabels>;
  className?: string;
  "aria-label": string;
  /** Attributes for the popup, such as a host's `data-*` region marker. */
  popupProps?: Record<`data-${string}`, string>;
}

/**
 * Picks a font weight. The trigger names the weight or the bound token; its
 * popover has a Weights tab and, with `tokens`, a Tokens tab, over one list
 * of a fixed height, and opens on the tab that holds the current value.
 * ArrowUp and ArrowDown move through the list and Enter chooses.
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
}: FontWeightPickerProps) {
  const labels = { ...DEFAULT_LABELS, ...labelsProp };
  const listId = React.useId();
  const listRef = React.useRef<HTMLDivElement>(null);
  const [open, setOpen] = React.useState(false);
  const [tab, setTab] = React.useState<FontWeightPickerTab>("weights");
  const [active, setActive] = React.useState(-1);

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
  const activeTab: FontWeightPickerTab = tokens === undefined ? "weights" : tab;

  const rows: WeightRow[] =
    activeTab === "weights"
      ? options.map((option) => ({
          key: `weight:${option.value}`,
          value: option.value,
          label: option.label,
        }))
      : tokens?.status === "ready"
        ? [
            ...(onDetach && boundVar !== undefined
              ? [
                  {
                    key: "detach",
                    value: "",
                    label: labels.detach,
                    detach: true as const,
                  },
                ]
              : []),
            ...tokens.tokens.map((token) => ({
              key: `token:${token.cssVar}`,
              value: `var(${token.cssVar})`,
              label: token.name,
              detail: token.value,
            })),
          ]
        : [];
  const selectedValue = mixed
    ? undefined
    : boundVar !== undefined
      ? `var(${boundVar})`
      : value;
  const selectedIndex = rows.findIndex(
    (row) => !row.detach && row.value === selectedValue,
  );

  const status =
    activeTab === "tokens"
      ? tokens?.status === "loading"
        ? ({ state: "loading", text: labels.tokensLoading } as const)
        : tokens?.status === "error"
          ? ({ state: "error", text: labels.tokensError } as const)
          : rows.length === 0
            ? ({ state: "empty", text: labels.noTokens } as const)
            : null
      : null;

  const changeOpen = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
    if (!next) return;
    setTab(
      boundVar !== undefined && tokens !== undefined ? "tokens" : "weights",
    );
    setActive(-1);
  };

  const choose = (row: WeightRow) => {
    if (row.detach) onDetach?.();
    else onValueChange(row.value);
    changeOpen(false);
  };

  const highlighted = active >= 0 ? active : selectedIndex;
  const onListKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!rows.length) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next =
        highlighted < 0
          ? step === 1
            ? 0
            : rows.length - 1
          : (highlighted + step + rows.length) % rows.length;
      setActive(next);
      document
        .getElementById(`${listId}-${next}`)
        ?.scrollIntoView?.({ block: "nearest" });
    } else if (event.key === "Enter" || event.key === " ") {
      const row = highlighted >= 0 ? rows[highlighted] : undefined;
      if (row) {
        event.preventDefault();
        choose(row);
      }
    }
  };

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger
        aria-label={ariaLabel}
        title={triggerLabel}
        className={cn("select-trigger font-picker", className)}
      >
        <span className="select-value">{triggerLabel}</span>
        <span className="select-icon" aria-hidden>
          <IconChevronDown />
        </span>
      </PopoverTrigger>
      <PopoverPopup
        {...popupProps}
        className="font-picker-popup"
        data-picker="weight"
        side="bottom"
        align="start"
        sideOffset={8}
        aria-label={labels.popup}
        initialFocus={listRef}
      >
        <FontPickerHeader
          label={labels.popup}
          tabs={
            tokens === undefined
              ? undefined
              : [
                  { value: "weights" as const, label: labels.weights },
                  { value: "tokens" as const, label: labels.tokens },
                ]
          }
          value={activeTab}
          onValueChange={(next) => {
            setTab(next);
            setActive(-1);
          }}
          closeLabel={labels.close}
          closeIcon={<IconX />}
        />
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          tabIndex={0}
          aria-label={activeTab === "weights" ? labels.weights : labels.tokens}
          aria-activedescendant={
            highlighted >= 0 && rows[highlighted]
              ? `${listId}-${highlighted}`
              : undefined
          }
          className="font-picker-list"
          onKeyDown={onListKeyDown}
        >
          {status ? (
            <FontPickerStatus state={status.state}>
              {status.text}
            </FontPickerStatus>
          ) : (
            <div
              className="font-picker-rows"
              style={{ height: rows.length * ROW_HEIGHT }}
            >
              {rows.map((row, index) => (
                <div
                  key={row.key}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === selectedIndex}
                  data-highlighted={index === highlighted ? "" : undefined}
                  data-font-weight-option={row.detach ? "detach" : row.value}
                  className="font-picker-row"
                  style={{ top: index * ROW_HEIGHT }}
                  onMouseMove={() => {
                    if (index !== highlighted) setActive(index);
                  }}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(row)}
                >
                  <span className="font-picker-check" aria-hidden>
                    {index === selectedIndex ? <IconCheck /> : null}
                  </span>
                  <span className="font-picker-label">{row.label}</span>
                  {row.detail ? (
                    <span className="font-picker-detail">{row.detail}</span>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      </PopoverPopup>
    </Popover>
  );
}
