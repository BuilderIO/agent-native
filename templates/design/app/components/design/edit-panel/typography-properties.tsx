import { useT } from "@agent-native/core/client/i18n";
import { FONT_SIZE_SCALE } from "@agent-native/toolkit/design-tweaks";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { FontPicker } from "@agent-native/toolkit/ui/base-ui/font-picker";
import { FontWeightPicker } from "@agent-native/toolkit/ui/base-ui/font-weight-picker";
import {
  InspectorGrid,
  InspectorSelectPopup,
} from "@agent-native/toolkit/ui/base-ui/inspector";
import { Inline } from "@agent-native/toolkit/ui/base-ui/layout";
import {
  Popover,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@agent-native/toolkit/ui/base-ui/segmented-control";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/base-ui/select";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { Toggle } from "@agent-native/toolkit/ui/base-ui/toggle";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  FontBoldIcon,
  FontFamilyIcon,
  FontSizeIcon,
  LetterCaseCapitalizeIcon,
  LetterCaseLowercaseIcon,
  LetterCaseToggleIcon,
  LetterCaseUppercaseIcon,
  LetterSpacingIcon,
  LineHeightIcon,
  StrikethroughIcon,
  TextAlignBottomIcon,
  TextAlignTopIcon,
  TextAlignMiddleIcon,
  TextAlignCenterIcon,
  TextAlignJustifyIcon,
  TextAlignLeftIcon,
  TextAlignRightIcon,
  UnderlineIcon,
} from "@radix-ui/react-icons";
import {} from "@tabler/icons-react";
import { useEffect, useId, useState, type ReactNode } from "react";

import { formatShortcutLabel } from "@/components/design/keyboard-shortcuts";
import { useApplePlatform } from "@/hooks/use-shortcut-label";

import { ScrubInput } from "../inspector";
import { IconLayoutSettings } from "../inspector/design-icons";
import {
  InspectorControlField,
  InspectorControlPopoverContent,
} from "../inspector/InspectorControlPopover";
import {
  boundTokenVar,
  resolveTokenValue,
  tokenFieldName,
} from "../inspector/token-field-options";
import {
  showTokenUndoToast,
  TokenScrubInput,
  useTrackUndoableEdit,
} from "../inspector/TokenScrubInput";
import type { ElementInfo } from "../types";
import { useDesignTokenSource } from "./design-color-tokens";
import { commitStylePatch } from "./field-primitives";
import { DESIGN_FONT_SIZE_MIN } from "./font-size-scale";
import { authoredStyleValue } from "./interaction-state-helpers";
import { PanelSection } from "./panel-primitives";
import { isMixedValue, MIXED_VALUE } from "./selection-helpers";
import type {
  StyleChangeMeta,
  StyleChangeHandler,
  StylesChangeHandler,
} from "./style-change-types";
import { optionValue, parseNumericValue } from "./style-options";
import {
  displayFontFamilyName,
  FONT_FAMILY_OPTIONS,
  FONT_VARIABLE_WEIGHTS,
  FONT_WEIGHT_OPTIONS,
  fontWeightSelectValue,
  parseFontWeightSelectValue,
  isTextDecorationLineActive,
  nextTextDecorationLineValue,
  letterSpacingScrubCssValue,
  parseLetterSpacingInput,
  parseLineHeightInput,
  resolveLetterSpacingFieldValue,
  resolveFontFamilyFieldValue,
  resolveLineHeightFieldValue,
  sortFontFamilyOptions,
  textTruncationLineCount,
  textTruncationStyleChanges,
  TEXT_CASE_OPTIONS,
  type TextDecorationLineToken,
} from "./typography-helpers";

interface ChoiceItem<Value extends string> {
  value: Value;
  label: string;
  icon: ReactNode;
  shortcut?: string;
}

function ChoiceSegmentedControl<Value extends string>({
  items,
  value,
  labelledBy,
  onValueChange,
  className,
}: {
  items: ChoiceItem<Value>[];
  value: Value | "";
  labelledBy?: string;
  onValueChange: (value: Value) => void;
  className?: string;
}) {
  return (
    <SegmentedControl
      aria-labelledby={labelledBy}
      value={value}
      className={className}
      onValueChange={(next) => onValueChange(next as Value)}
    >
      {items.map((item) => (
        <Tooltip key={item.value}>
          <TooltipTrigger
            render={
              <SegmentedControlItem
                value={item.value}
                aria-label={item.label}
              />
            }
          >
            {item.icon}
          </TooltipTrigger>
          <TooltipPopup>
            {item.shortcut ? `${item.label}  ${item.shortcut}` : item.label}
          </TooltipPopup>
        </Tooltip>
      ))}
    </SegmentedControl>
  );
}

function DecorationToggle({
  label,
  shortcut,
  pressed,
  onPressedChange,
  children,
}: {
  label: string;
  shortcut: string;
  pressed: boolean;
  onPressedChange: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Toggle
            aria-label={label}
            color={pressed ? "accent" : "gray"}
            pressed={pressed}
            onPressedChange={onPressedChange}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipPopup>{`${label}  ${shortcut}`}</TooltipPopup>
    </Tooltip>
  );
}

function previewText({ textContent, htmlContent }: ElementInfo) {
  if (htmlContent && /<br\b/i.test(htmlContent)) {
    const lines = htmlContent
      .split(/<br\b[^>]*>/i)
      .map((line) => line.replace(/<[^>]+>/g, ""));
    if (lines.join("") === textContent) return lines.join(" ").trim();
  }
  return textContent?.trim();
}

type TextWrapStyle = "auto" | "pretty" | "balance" | "stable";
const TEXT_WRAP_STYLES: readonly TextWrapStyle[] = [
  "auto",
  "pretty",
  "balance",
  "stable",
];
type WhiteSpaceValue =
  | "normal"
  | "nowrap"
  | "pre"
  | "pre-wrap"
  | "pre-line"
  | "break-spaces";
const WHITE_SPACE_VALUES: readonly WhiteSpaceValue[] = [
  "normal",
  "nowrap",
  "pre",
  "pre-wrap",
  "pre-line",
  "break-spaces",
];

const WORD_BREAK_VALUES = ["normal", "break-all", "keep-all"] as const;
type WordBreakValue = (typeof WORD_BREAK_VALUES)[number];
const OVERFLOW_WRAP_VALUES = ["normal", "break-word", "anywhere"] as const;
type OverflowWrapValue = (typeof OVERFLOW_WRAP_VALUES)[number];

function textWrapStyleOf(textWrap: string): TextWrapStyle {
  const tokens = textWrap.split(" ");
  return (
    TEXT_WRAP_STYLES.find((v) => v !== "auto" && tokens.includes(v)) ?? "auto"
  );
}

function hasLegacyNoWrap(textWrap: string): boolean {
  return textWrap.split(" ").includes("nowrap");
}

function textWrapValue(style: TextWrapStyle, noWrap: boolean): string {
  if (noWrap) return style === "auto" ? "nowrap" : `nowrap ${style}`;
  return style === "auto" ? "wrap" : style;
}

function OffOnControl({
  value,
  labelledBy,
  disabled,
  onValueChange,
}: {
  value: boolean | null;
  labelledBy: string;
  disabled?: boolean;
  onValueChange: (on: boolean) => void;
}) {
  const t = useT();
  return (
    <SegmentedControl
      aria-labelledby={labelledBy}
      value={value === null ? "" : value ? "on" : "off"}
      disabled={disabled}
      onValueChange={(next) => onValueChange(next === "on")}
    >
      <SegmentedControlItem value="off">
        {t("editPanel.typographyDetails.off")}
      </SegmentedControlItem>
      <SegmentedControlItem value="on">
        {t("editPanel.typographyDetails.on")}
      </SegmentedControlItem>
    </SegmentedControl>
  );
}

function OptionSegments<T extends string>({
  value,
  options,
  labelledBy,
  onValueChange,
}: {
  value: T | "";
  options: readonly { value: T; label: string }[];
  labelledBy: string;
  onValueChange: (value: T) => void;
}) {
  return (
    <SegmentedControl
      aria-labelledby={labelledBy}
      value={value}
      onValueChange={(next) => next && onValueChange(next as T)}
    >
      {options.map((option) => (
        <SegmentedControlItem key={option.value} value={option.value}>
          {option.label}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}

function TypographyDetailsPopover({
  preview,
  wrapStyle,
  onWrapStyleChange,
  whiteSpace,
  onWhiteSpaceChange,
  wordBreak,
  onWordBreakChange,
  overflowWrap,
  onOverflowWrapChange,
  underlineActive,
  strikethroughActive,
  onToggleUnderline,
  onToggleStrikethrough,
  textCase,
  textCaseIsMixed,
  onTextCaseChange,
  truncationEnabled,
  truncationLineCount,
  truncationMixed,
  truncationToggleDisabled,
  truncationLineCountDisabled,
  onTruncationEnabledChange,
  onTruncationLineCountChange,
}: {
  preview: ReactNode;
  wrapStyle: TextWrapStyle | "";
  onWrapStyleChange: (value: TextWrapStyle) => void;
  whiteSpace: WhiteSpaceValue | "";
  onWhiteSpaceChange: (value: WhiteSpaceValue) => void;
  wordBreak: WordBreakValue | "";
  onWordBreakChange: (value: WordBreakValue) => void;
  overflowWrap: OverflowWrapValue | "";
  onOverflowWrapChange: (value: OverflowWrapValue) => void;
  underlineActive: boolean;
  strikethroughActive: boolean;
  onToggleUnderline: () => void;
  onToggleStrikethrough: () => void;
  textCase: string;
  textCaseIsMixed: boolean;
  onTextCaseChange: (value: string) => void;
  truncationEnabled: boolean;
  truncationLineCount: number;
  truncationMixed: boolean;
  truncationToggleDisabled: boolean;
  truncationLineCountDisabled: boolean;
  onTruncationEnabledChange: (enabled: boolean) => void;
  onTruncationLineCountChange: (value: number, meta: StyleChangeMeta) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const applePlatform = useApplePlatform();
  const shortcut = (binding: string) =>
    formatShortcutLabel(binding, applePlatform);
  const caseLabel = useId();
  const decorationLabel = useId();
  const wrapLabel = useId();
  const whiteSpaceLabel = useId();
  const wordBreakLabel = useId();
  const overflowWrapLabel = useId();
  const truncationLabel = useId();
  const title = t("editPanel.typographyDetails.label");
  const wrapOptions = TEXT_WRAP_STYLES.map((value) => ({
    value,
    label: t(`editPanel.typographyDetails.wrap.${value}`),
  }));
  const whiteSpaceOptions = WHITE_SPACE_VALUES.map((value) => ({
    value,
    label: t(`editPanel.typographyDetails.whiteSpace.${value}`),
  }));
  const wordBreakOptions = WORD_BREAK_VALUES.map((value) => ({
    value,
    label: t(`editPanel.typographyDetails.wordBreak.${value}`),
  }));
  const overflowWrapOptions = OVERFLOW_WRAP_VALUES.map((value) => ({
    value,
    label: t(`editPanel.typographyDetails.overflowWrap.${value}`),
  }));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <IconButton
                  type="button"
                  variant="ghost"
                  color="gray"
                  aria-label={title}
                />
              }
            />
          }
        >
          <IconLayoutSettings aria-hidden />
        </TooltipTrigger>
        <TooltipPopup>{title}</TooltipPopup>
      </Tooltip>
      <InspectorControlPopoverContent
        title={title}
        onClose={() => setOpen(false)}
      >
        <div className="flex min-h-24 min-w-0 items-center justify-center rounded-control bg-surface-sunken p-3">
          {preview}
        </div>
        <InspectorControlField
          label={
            <span id={caseLabel}>
              {t("editPanel.typographyDetails.caseLabel")}
            </span>
          }
        >
          <ChoiceSegmentedControl
            labelledBy={caseLabel}
            value={textCaseIsMixed ? "" : textCase}
            onValueChange={onTextCaseChange}
            items={[
              {
                value: "none",
                label: t("editPanel.textCases.none"),
                icon: <LetterCaseCapitalizeIcon />,
              },
              {
                value: "uppercase",
                label: t("editPanel.textCases.uppercase"),
                icon: <LetterCaseUppercaseIcon />,
              },
              {
                value: "lowercase",
                label: t("editPanel.textCases.lowercase"),
                icon: <LetterCaseLowercaseIcon />,
              },
              {
                value: "capitalize",
                label: t("editPanel.textCases.capitalize"),
                icon: <LetterCaseToggleIcon />,
              },
            ]}
          />
        </InspectorControlField>
        <InspectorControlField
          label={
            <span id={decorationLabel}>
              {t("editPanel.typographyDetails.decorationLabel")}
            </span>
          }
        >
          <Inline
            justify="end"
            gap={1}
            role="group"
            aria-labelledby={decorationLabel}
          >
            <DecorationToggle
              label={t("editPanel.textDecorations.underline")}
              shortcut={shortcut("$mod+u")}
              pressed={underlineActive}
              onPressedChange={onToggleUnderline}
            >
              <UnderlineIcon />
            </DecorationToggle>
            <DecorationToggle
              label={t("editPanel.textDecorations.strikethrough")}
              shortcut={shortcut("$mod+shift+x")}
              pressed={strikethroughActive}
              onPressedChange={onToggleStrikethrough}
            >
              <StrikethroughIcon />
            </DecorationToggle>
          </Inline>
        </InspectorControlField>
        <InspectorControlField
          label={
            <span id={wrapLabel}>
              {t("editPanel.typographyDetails.wrapLabel")}
            </span>
          }
        >
          <Select
            value={wrapStyle}
            items={wrapOptions}
            aria-labelledby={wrapLabel}
            onValueChange={(next) =>
              next && onWrapStyleChange(next as TextWrapStyle)
            }
          >
            <SelectTrigger className="w-full min-w-0">
              <SelectValue />
            </SelectTrigger>
            <InspectorSelectPopup>
              {wrapOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </InspectorSelectPopup>
          </Select>
        </InspectorControlField>
        <InspectorControlField
          label={
            <span id={whiteSpaceLabel}>
              {t("editPanel.typographyDetails.whiteSpaceLabel")}
            </span>
          }
        >
          <Select
            value={whiteSpace}
            items={whiteSpaceOptions}
            aria-labelledby={whiteSpaceLabel}
            onValueChange={(next) =>
              next && onWhiteSpaceChange(next as WhiteSpaceValue)
            }
          >
            <SelectTrigger className="w-full min-w-0">
              <SelectValue />
            </SelectTrigger>
            <InspectorSelectPopup>
              {whiteSpaceOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </InspectorSelectPopup>
          </Select>
        </InspectorControlField>
        <InspectorControlField
          label={
            <span id={wordBreakLabel}>
              {t("editPanel.typographyDetails.wordBreakLabel")}
            </span>
          }
        >
          <OptionSegments
            value={wordBreak}
            options={wordBreakOptions}
            labelledBy={wordBreakLabel}
            onValueChange={onWordBreakChange}
          />
        </InspectorControlField>
        <InspectorControlField
          label={
            <span id={overflowWrapLabel}>
              {t("editPanel.typographyDetails.overflowWrapLabel")}
            </span>
          }
        >
          <OptionSegments
            value={overflowWrap}
            options={overflowWrapOptions}
            labelledBy={overflowWrapLabel}
            onValueChange={onOverflowWrapChange}
          />
        </InspectorControlField>
        <InspectorControlField
          label={
            <span id={truncationLabel}>
              {t("editPanel.typographyDetails.truncation")}
            </span>
          }
        >
          <OffOnControl
            value={truncationMixed ? null : truncationEnabled}
            labelledBy={truncationLabel}
            disabled={truncationToggleDisabled}
            onValueChange={onTruncationEnabledChange}
          />
        </InspectorControlField>
        {truncationEnabled && !truncationMixed ? (
          <InspectorControlField
            label={t("editPanel.typographyDetails.maxLines")}
          >
            <ScrubInput
              label={t("editPanel.typographyDetails.maxLines")}
              ariaLabel={t("editPanel.typographyDetails.maxLines")}
              value={truncationLineCount}
              onChange={onTruncationLineCountChange}
              min={1}
              max={100}
              step={1}
              precision={0}
              disabled={truncationLineCountDisabled}
              className="w-full"
            />
          </InspectorControlField>
        ) : null}
      </InspectorControlPopoverContent>
    </Popover>
  );
}

export function TypographyProperties({
  element,
  onStyleChange,
  onStylesChange,
  isMultiSelection = false,
}: {
  element: ElementInfo;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler;
  isMultiSelection?: boolean;
}) {
  const t = useT();
  const tokenSource = useDesignTokenSource();
  const trackUndoableEdit = useTrackUndoableEdit();
  const styles = element.computedStyles;
  const baseFontFamilyOptions = sortFontFamilyOptions([
    ...FONT_FAMILY_OPTIONS.map((option) => ({
      value: option.value,
      label:
        option.label ??
        (option.key
          ? t(`editPanel.fontFamilies.${option.key}`)
          : displayFontFamilyName(option.value)),
    })),
  ]);
  const fontFamilyIsMixed = isMixedValue(styles.fontFamily);
  const fontWeightIsMixed = isMixedValue(styles.fontWeight);
  const fontSizeIsMixed = isMixedValue(styles.fontSize);
  const lineHeightIsMixed = isMixedValue(styles.lineHeight);
  const letterSpacingIsMixed = isMixedValue(styles.letterSpacing);
  const textTransformIsMixed = isMixedValue(styles.textTransform);
  const letterSpacingField = resolveLetterSpacingFieldValue(
    authoredStyleValue(element, "letterSpacing"),
    styles.letterSpacing,
  );
  const lineHeightField = resolveLineHeightFieldValue(
    authoredStyleValue(element, "lineHeight"),
    styles.lineHeight,
    styles.fontSize,
    styles.resolvedLineHeightPx,
  );
  const lineClampIsMixed = isMixedValue(styles.webkitLineClamp);
  const truncationLineCount = lineClampIsMixed
    ? null
    : textTruncationLineCount(authoredStyleValue(element, "webkitLineClamp"));
  const truncationEnabled = truncationLineCount !== null;
  const applyTextTruncation = (
    enabled: boolean,
    lineCount: number,
    meta?: StyleChangeMeta,
  ) => {
    const changes = textTruncationStyleChanges(
      enabled,
      lineCount,
      element.inlineStyles,
    );
    if (!changes) {
      toast.add({
        type: "error",
        title: t("editPanel.typographyDetails.restoreError"),
      });
      return;
    }
    onStylesChange?.(changes, meta);
  };

  const underlineActive = isTextDecorationLineActive(
    styles.textDecorationLine,
    "underline",
  );
  const strikethroughActive = isTextDecorationLineActive(
    styles.textDecorationLine,
    "line-through",
  );
  const toggleTextDecorationLine = (line: TextDecorationLineToken) => {
    onStyleChange(
      "textDecoration",
      nextTextDecorationLineValue(styles.textDecorationLine, line),
    );
  };
  const textCase = textTransformIsMixed
    ? "none"
    : optionValue(TEXT_CASE_OPTIONS, styles.textTransform, "none");
  const setTextCase = (value: string) => onStyleChange("textTransform", value);

  const tokenList =
    tokenSource?.tokens.status === "ready" ? tokenSource.tokens.tokens : [];
  const tokensByVar = new Map(tokenList.map((token) => [token.cssVar, token]));
  const tokensOfType = (type: string) =>
    tokenSource?.tokens.status === "ready"
      ? {
          status: "ready" as const,
          tokens: tokenList
            .filter((token) => token.type === type)
            .map((token) => ({
              name: tokenFieldName(token.cssVar),
              cssVar: token.cssVar,
              value: resolveTokenValue(token.value, tokensByVar) ?? token.value,
            })),
        }
      : tokenSource?.tokens.status === "error"
        ? { status: "error" as const }
        : { status: "loading" as const };
  const detachToken = (property: string, authored: string | undefined) => {
    const cssVar = boundTokenVar(authored);
    if (!cssVar) return;
    const resolved =
      resolveTokenValue(`var(${cssVar})`, tokensByVar) ?? styles[property];
    if (!resolved) return;
    const edit = trackUndoableEdit(() => onStyleChange(property, resolved));
    showTokenUndoToast(t, {
      title: t("designEditor.tokens.field.detached", {
        name: tokenFieldName(cssVar),
      }),
      edit,
    });
  };
  const authoredFontFamily = authoredStyleValue(element, "fontFamily");
  const authoredFontWeight = authoredStyleValue(element, "fontWeight");
  const fontFamilyBound =
    !fontFamilyIsMixed && boundTokenVar(authoredFontFamily);
  const fontWeightBound =
    !fontWeightIsMixed && boundTokenVar(authoredFontWeight);
  const requestTokens = tokenSource?.request;
  useEffect(() => {
    if (fontFamilyBound || fontWeightBound) requestTokens?.();
  }, [fontFamilyBound, fontWeightBound, requestTokens]);
  const mixedTokens = (property: string) => ({
    property,
    mixedTokens: Boolean(element.mixedTokenStyles?.includes(property)),
  });
  const fontFamily = resolveFontFamilyFieldValue(styles.fontFamily);
  const fontFamilyOptions = sortFontFamilyOptions(
    fontFamilyIsMixed
      ? baseFontFamilyOptions
      : FONT_FAMILY_OPTIONS.some((option) => option.value === fontFamily) ||
          displayFontFamilyName(fontFamily).toLowerCase() === "lato"
        ? baseFontFamilyOptions
        : [
            {
              value: fontFamily,
              label: displayFontFamilyName(styles.fontFamily || fontFamily),
            },
            ...baseFontFamilyOptions,
          ],
  );
  const weightName = (key: string) => t(`editPanel.fontWeights.${key}`);
  const baseFontWeightOptions = [
    ...FONT_WEIGHT_OPTIONS.map((option) => ({
      value: option.value,
      label: weightName(option.key),
    })),
    ...FONT_WEIGHT_OPTIONS.map((option, index) => ({
      value: fontWeightSelectValue(option.value, "italic"),
      label: t("editPanel.fontWeights.italic", {
        weight: weightName(option.key),
      }),
      separatorBefore: index === 0,
    })),
    ...FONT_VARIABLE_WEIGHTS.map((weight, index) => ({
      value: weight,
      label: t("editPanel.fontWeights.variable", { value: weight }),
      separatorBefore: index === 0,
    })),
  ];
  const currentFontWeight = fontWeightSelectValue(
    styles.fontWeight || "400",
    isMixedValue(styles.fontStyle) ? undefined : styles.fontStyle,
  );
  const fontWeightOptions =
    fontWeightIsMixed ||
    baseFontWeightOptions.some((option) => option.value === currentFontWeight)
      ? baseFontWeightOptions
      : [
          { value: currentFontWeight, label: currentFontWeight },
          ...baseFontWeightOptions,
        ];
  const textAlign = styles.textAlign || "left";

  const authoredResizeWidth = authoredStyleValue(element, "width");
  const authoredResizeHeight = authoredStyleValue(element, "height");
  const hasInlineStyleInfo = Boolean(element.inlineStyles);
  const widthIsAuto = hasInlineStyleInfo
    ? !authoredResizeWidth ||
      authoredResizeWidth === "max-content" ||
      authoredResizeWidth === "fit-content"
    : !styles.width ||
      styles.width === "auto" ||
      styles.width === "max-content" ||
      styles.width === "fit-content";
  const heightIsAuto = hasInlineStyleInfo
    ? !authoredResizeHeight || authoredResizeHeight === "auto"
    : !styles.height || styles.height === "auto";
  const fixedSize = !heightIsAuto && !widthIsAuto;

  const display = (styles.display || "").toLowerCase();
  const isFlexText = display.includes("flex");
  const isColumnFlexText =
    isFlexText && styles.flexDirection?.includes("column");
  const verticalAlignSourceProp = isColumnFlexText
    ? styles.justifyContent
    : styles.alignItems;
  const verticalAlign = !isFlexText
    ? "top"
    : verticalAlignSourceProp === "center"
      ? "middle"
      : verticalAlignSourceProp === "flex-end"
        ? "bottom"
        : "top";
  const setVerticalAlign = (mode: "top" | "middle" | "bottom") => {
    if (!isFlexText) onStyleChange("display", "flex");
    const cssValue =
      mode === "middle"
        ? "center"
        : mode === "bottom"
          ? "flex-end"
          : "flex-start";
    onStyleChange(isColumnFlexText ? "justifyContent" : "alignItems", cssValue);
  };

  return (
    <PanelSection
      title={t("editPanel.sections.typography")}
      actions={
        <TypographyDetailsPopover
          preview={
            <span
              className="truncate text-xl leading-tight"
              style={{
                fontFamily: fontFamilyIsMixed ? undefined : styles.fontFamily,
                fontWeight: fontWeightIsMixed ? undefined : styles.fontWeight,
                fontStyle: styles.fontStyle,
                textDecorationLine: styles.textDecorationLine,
                textTransform:
                  textCase === "uppercase" ||
                  textCase === "lowercase" ||
                  textCase === "capitalize"
                    ? textCase
                    : undefined,
              }}
            >
              {isMultiSelection ? "Aa" : previewText(element) || "Aa"}
            </span>
          }
          wrapStyle={
            isMixedValue(styles.textWrap)
              ? ""
              : textWrapStyleOf(styles.textWrap || "wrap")
          }
          onWrapStyleChange={(next) =>
            onStyleChange(
              "textWrap",
              textWrapValue(next, hasLegacyNoWrap(styles.textWrap || "")),
            )
          }
          whiteSpace={
            isMixedValue(styles.whiteSpace)
              ? ""
              : hasLegacyNoWrap(styles.textWrap || "") &&
                  (styles.whiteSpace || "normal") === "normal"
                ? "nowrap"
                : (WHITE_SPACE_VALUES.find((v) => v === styles.whiteSpace) ??
                  "normal")
          }
          onWhiteSpaceChange={(next) =>
            commitStylePatch(
              {
                whiteSpace: next,
                ...(hasLegacyNoWrap(styles.textWrap || "")
                  ? {
                      textWrap: textWrapValue(
                        textWrapStyleOf(styles.textWrap || ""),
                        false,
                      ),
                    }
                  : {}),
              },
              onStyleChange,
              onStylesChange,
            )
          }
          wordBreak={
            isMixedValue(styles.wordBreak)
              ? ""
              : (WORD_BREAK_VALUES.find((v) => v === styles.wordBreak) ?? "")
          }
          onWordBreakChange={(next) => onStyleChange("wordBreak", next)}
          overflowWrap={
            isMixedValue(styles.overflowWrap)
              ? ""
              : (OVERFLOW_WRAP_VALUES.find((v) => v === styles.overflowWrap) ??
                "")
          }
          onOverflowWrapChange={(next) => onStyleChange("overflowWrap", next)}
          underlineActive={underlineActive}
          strikethroughActive={strikethroughActive}
          onToggleUnderline={() => toggleTextDecorationLine("underline")}
          onToggleStrikethrough={() => toggleTextDecorationLine("line-through")}
          textCase={textCase}
          textCaseIsMixed={textTransformIsMixed}
          onTextCaseChange={setTextCase}
          truncationEnabled={truncationEnabled}
          truncationLineCount={truncationLineCount ?? 1}
          truncationMixed={lineClampIsMixed}
          truncationToggleDisabled={
            lineClampIsMixed ||
            !onStylesChange ||
            (!truncationEnabled && fixedSize)
          }
          truncationLineCountDisabled={!onStylesChange || fixedSize}
          onTruncationEnabledChange={(enabled) =>
            applyTextTruncation(enabled, truncationLineCount ?? 1)
          }
          onTruncationLineCountChange={(value, meta) =>
            applyTextTruncation(true, value, meta)
          }
        />
      }
    >
      <InspectorGrid className="items-center">
        <div className="col-span-3 min-w-0">
          <FontPicker
            icon={<FontFamilyIcon />}
            googleFonts
            aria-label={t("editPanel.labels.font")}
            value={
              fontFamilyBound && authoredFontFamily
                ? authoredFontFamily
                : fontFamily
            }
            options={fontFamilyOptions}
            mixed={fontFamilyIsMixed}
            tokens={tokensOfType("font-family")}
            onOpenChange={(open) => {
              if (open) requestTokens?.();
            }}
            {...(fontFamilyBound && {
              onDetach: () => detachToken("fontFamily", authoredFontFamily),
            })}
            labels={{
              popup: t("editPanel.labels.font"),
              mixed: MIXED_VALUE,
              catalogUnavailable: t("editPanel.fontPicker.catalogUnavailable"),
              tokens: t("designEditor.tokens.field.open"),
              detach: t("designEditor.tokens.field.detach"),
              tokensLoading: t("designEditor.tokens.field.loading"),
              tokensError: t("editPanel.colorPicker.tokensFailed"),
              noTokens: t("editPanel.fontPicker.noTokens"),
            }}
            popupProps={{ "data-design-chrome-region": "right-panel" }}
            className="w-full"
            onValueChange={(value) => onStyleChange("fontFamily", value)}
          />
        </div>
      </InspectorGrid>

      <InspectorGrid className="items-center">
        <div className="min-w-0">
          <FontWeightPicker
            icon={<FontBoldIcon />}
            aria-label={t("editPanel.labels.weight")}
            className="w-full"
            value={
              fontWeightBound && authoredFontWeight
                ? authoredFontWeight
                : currentFontWeight
            }
            mixed={fontWeightIsMixed}
            options={fontWeightOptions}
            tokens={tokensOfType("font-weight")}
            onOpenChange={(open) => {
              if (open) requestTokens?.();
            }}
            {...(fontWeightBound && {
              onDetach: () => detachToken("fontWeight", authoredFontWeight),
            })}
            onValueChange={(value) => {
              const { fontWeight, fontStyle } =
                parseFontWeightSelectValue(value);
              if (!value.startsWith("var(") && onStylesChange) {
                onStylesChange({ fontWeight, fontStyle });
              } else {
                onStyleChange("fontWeight", value);
              }
            }}
            popupProps={{ "data-design-chrome-region": "right-panel" }}
            labels={{
              popup: t("editPanel.labels.weight"),
              mixed: MIXED_VALUE,
              tokens: t("designEditor.tokens.field.open"),
              detach: t("designEditor.tokens.field.detach"),
              tokensLoading: t("designEditor.tokens.field.loading"),
              tokensError: t("editPanel.colorPicker.tokensFailed"),
            }}
          />
        </div>
        <div className="min-w-0 col-span-2">
          <TokenScrubInput
            label={t("editPanel.labels.size")}
            ariaLabel={t("editPanel.labels.size")}
            icon={FontSizeIcon}
            value={
              !fontSizeIsMixed && styles.fontSize
                ? parseNumericValue(styles.fontSize)
                : 16
            }
            mixed={fontSizeIsMixed}
            onChange={(value, meta) =>
              onStyleChange("fontSize", `${value}px`, meta)
            }
            unit="px"
            min={DESIGN_FONT_SIZE_MIN}
            step={1}
            precision={1}
            className="w-full"
            tokenBinding={{
              accepts: ["font-size"],
              authored: authoredStyleValue(element, "fontSize"),
              ...mixedTokens("fontSize"),
              onBind: (cssVar) => onStyleChange("fontSize", `var(${cssVar})`),
              onDetach: (resolved) =>
                onStyleChange(
                  "fontSize",
                  resolved ?? (styles.fontSize || "16px"),
                ),
              extraGroups: [
                {
                  key: "scale",
                  label: t("editPanel.labels.fontSizes"),
                  show: "empty",
                  items: FONT_SIZE_SCALE.filter(
                    (size) => size >= DESIGN_FONT_SIZE_MIN,
                  ).map((size) => ({
                    key: String(size),
                    label: String(size),
                    active:
                      !fontSizeIsMixed &&
                      parseNumericValue(styles.fontSize || "") === size,
                    onSelect: () => onStyleChange("fontSize", `${size}px`),
                  })),
                },
              ],
            }}
          />
        </div>
      </InspectorGrid>

      <InspectorGrid className="items-center">
        <div className="min-w-0">
          <div className="flex flex-col">
            <TokenScrubInput
              tokenBinding={{
                accepts: ["line-height"],
                authored: authoredStyleValue(element, "lineHeight"),
                ...mixedTokens("lineHeight"),
                leadingRows: [
                  {
                    key: "normal",
                    label: t("designEditor.tokens.field.normal"),
                    active:
                      !lineHeightIsMixed &&
                      /^(?:normal|auto)$/i.test(
                        authoredStyleValue(element, "lineHeight") ?? "",
                      ),
                    onSelect: () => onStyleChange("lineHeight", "normal"),
                  },
                ],
                onBind: (cssVar) =>
                  onStyleChange("lineHeight", `var(${cssVar})`),
                onDetach: (resolved) =>
                  onStyleChange(
                    "lineHeight",
                    resolved ?? (styles.lineHeight || "normal"),
                  ),
              }}
              label={t("editPanel.labels.lineHeight")}
              ariaLabel={t("editPanel.labels.lineHeight")}
              icon={LineHeightIcon}
              value={lineHeightIsMixed ? 0 : lineHeightField.value}
              textValue={lineHeightIsMixed ? undefined : lineHeightField.text}
              unit={lineHeightField.unit}
              mixed={lineHeightIsMixed}
              onChange={(value, meta) =>
                onStyleChange(
                  "lineHeight",
                  `${Math.max(0, value)}${lineHeightField.unit}`,
                  meta,
                )
              }
              onTextCommit={(draft, meta) => {
                const parsed = parseLineHeightInput(draft, lineHeightField);
                if (!parsed) return { accepted: false };
                onStyleChange("lineHeight", parsed.cssValue, meta);
                return { accepted: true, displayValue: parsed.text };
              }}
              min={0}
              step={1}
              precision={2}
              className="w-full"
            />
          </div>
        </div>
        <div className="min-w-0 col-span-2">
          <div className="flex flex-col">
            <TokenScrubInput
              tokenBinding={{
                accepts: ["letter-spacing"],
                authored: authoredStyleValue(element, "letterSpacing"),
                ...mixedTokens("letterSpacing"),
                onBind: (cssVar) =>
                  onStyleChange("letterSpacing", `var(${cssVar})`),
                onDetach: (resolved) =>
                  onStyleChange(
                    "letterSpacing",
                    resolved ?? (styles.letterSpacing || "normal"),
                  ),
              }}
              label={t("editPanel.labels.tracking")}
              ariaLabel={t("editPanel.labels.tracking")}
              icon={LetterSpacingIcon}
              value={letterSpacingIsMixed ? 0 : letterSpacingField.value}
              textValue={
                letterSpacingIsMixed ? undefined : letterSpacingField.text
              }
              mixed={letterSpacingIsMixed}
              onChange={(value, meta) =>
                onStyleChange(
                  "letterSpacing",
                  letterSpacingScrubCssValue(value, letterSpacingField.unit),
                  meta,
                )
              }
              onTextCommit={(draft, meta) => {
                const parsed = parseLetterSpacingInput(
                  draft,
                  letterSpacingField,
                );
                if (!parsed) return { accepted: false };
                onStyleChange("letterSpacing", parsed.cssValue, meta);
                return { accepted: true, displayValue: parsed.text };
              }}
              unit={letterSpacingField.unit}
              precision={2}
              className="w-full"
            />
          </div>
        </div>
      </InspectorGrid>

      <InspectorGrid className="items-center">
        <div className="min-w-0">
          <ChoiceSegmentedControl
            className="w-full"
            value={
              textAlign === "start"
                ? "left"
                : textAlign === "end"
                  ? "right"
                  : textAlign === "center" ||
                      textAlign === "right" ||
                      textAlign === "justify"
                    ? textAlign
                    : "left"
            }
            onValueChange={(next) => onStyleChange("textAlign", next)}
            items={[
              {
                value: "left",
                label: t("editPanel.textAligns.left"),
                icon: <TextAlignLeftIcon />,
              },
              {
                value: "center",
                label: t("editPanel.textAligns.center"),
                icon: <TextAlignCenterIcon />,
              },
              {
                value: "right",
                label: t("editPanel.textAligns.right"),
                icon: <TextAlignRightIcon />,
              },
              {
                value: "justify",
                label: t("editPanel.textAligns.justify"),
                icon: <TextAlignJustifyIcon />,
              },
            ]}
          />
        </div>
        <div className="min-w-0 col-span-2">
          <ChoiceSegmentedControl
            className="w-full"
            value={verticalAlign}
            onValueChange={setVerticalAlign}
            items={[
              {
                value: "top",
                label: t("editPanel.typographyDetails.alignTop"),
                icon: <TextAlignTopIcon style={{ translate: "0 2px" }} />,
              },
              {
                value: "middle",
                label: t("editPanel.typographyDetails.alignMiddle"),
                icon: <TextAlignMiddleIcon />,
              },
              {
                value: "bottom",
                label: t("editPanel.typographyDetails.alignBottom"),
                icon: <TextAlignBottomIcon style={{ translate: "0 -2px" }} />,
              },
            ]}
          />
        </div>
      </InspectorGrid>
    </PanelSection>
  );
}
