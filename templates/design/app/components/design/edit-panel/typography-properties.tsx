import { useT } from "@agent-native/core/client/i18n";
import { useFileUploadStatus } from "@agent-native/core/client/uploads";
import { FileStorageSetupPopover } from "@agent-native/toolkit/app/chat/FileStorageSetupPopover";
import { FONT_SIZE_SCALE } from "@agent-native/toolkit/design-tweaks";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { Field, FieldLabel } from "@agent-native/toolkit/ui/base-ui/field";
import { FontPicker } from "@agent-native/toolkit/ui/base-ui/font-picker";
import { FontWeightPicker } from "@agent-native/toolkit/ui/base-ui/font-weight-picker";
import { InspectorGrid } from "@agent-native/toolkit/ui/base-ui/inspector";
import { Inline, Stack } from "@agent-native/toolkit/ui/base-ui/layout";
import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import {
  PropertyLabel,
  PropertyList,
  PropertyRow,
  PropertyValue,
} from "@agent-native/toolkit/ui/base-ui/property-list";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@agent-native/toolkit/ui/base-ui/segmented-control";
import { Switch } from "@agent-native/toolkit/ui/base-ui/switch";
import {
  SegmentedTabsList,
  SegmentedTabsTab,
  Tabs,
  TabsPanel,
} from "@agent-native/toolkit/ui/base-ui/tabs";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { Toggle } from "@agent-native/toolkit/ui/base-ui/toggle";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  IconAlignCenter,
  IconAlignLeft,
  IconAlignRight,
  IconArrowAutofitHeight,
  IconArrowAutofitWidth,
  IconLayoutAlignBottom,
  IconLayoutAlignMiddle,
  IconLayoutAlignTop,
  IconLetterCase,
  IconLetterCaseLower,
  IconLetterCaseToggle,
  IconLetterCaseUpper,
  IconLetterSpacing,
  IconLineHeight,
  IconSquare,
  IconStrikethrough,
  IconTextSize,
  IconUnderline,
} from "@tabler/icons-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { formatShortcutLabel } from "@/components/design/keyboard-shortcuts";
import { useApplePlatform } from "@/hooks/use-shortcut-label";
import { uploadFont, type UploadedFont } from "@/lib/font-upload";

import { ScrubInput } from "../inspector";
import { IconLayoutSettings } from "../inspector/design-icons";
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
  FONT_WEIGHT_OPTIONS,
  isKnownFontWeight,
  isTextDecorationLineActive,
  nextTextDecorationLineValue,
  letterSpacingScrubCssValue,
  parseLetterSpacingInput,
  parseLineHeightInput,
  resolveLetterSpacingFieldValue,
  resolveFixedResizeDimension,
  resolveFontFamilyFieldValue,
  resolveLineHeightFieldValue,
  sortFontFamilyOptions,
  textTruncationLineCount,
  textTruncationStyleChanges,
  TEXT_CASE_OPTIONS,
  type TextDecorationLineToken,
  type TextResizeMode,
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

function TextResizeControls({
  labelledBy,
  resizeMode,
  onResizeModeChange,
}: {
  labelledBy: string;
  resizeMode: TextResizeMode;
  onResizeModeChange: (mode: TextResizeMode) => void;
}) {
  const t = useT();

  return (
    <ChoiceSegmentedControl
      labelledBy={labelledBy}
      value={resizeMode}
      onValueChange={onResizeModeChange}
      items={[
        {
          value: "auto-width",
          label: t("editPanel.textResize.autoWidth"),
          icon: <IconArrowAutofitWidth />,
        },
        {
          value: "auto-height",
          label: t("editPanel.textResize.autoHeight"),
          icon: <IconArrowAutofitHeight />,
        },
        {
          value: "fixed",
          label: t("editPanel.textResize.fixed"),
          icon: <IconSquare />,
        },
      ]}
    />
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

type TypographyDetailsTab = "basics" | "details";

function TypographyDetailsPopover({
  preview,
  resizeMode,
  onResizeModeChange,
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
  resizeMode: TextResizeMode;
  onResizeModeChange: (mode: TextResizeMode) => void;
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
  const applePlatform = useApplePlatform();
  const shortcut = (binding: string) =>
    formatShortcutLabel(binding, applePlatform);
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TypographyDetailsTab>("basics");
  const truncationSwitchId = useId();
  const resizeLabel = useId();
  const decorationLabel = useId();
  const caseLabel = useId();
  const title = t("editPanel.typographyDetails.label");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <IconButton
                  type="button"
                  variant={open ? "soft" : "ghost"}
                  size="sm"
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
      <PopoverPopup
        side="left"
        align="end"
        sideOffset={8}
        data-design-chrome-region="right-panel"
        aria-label={title}
        width="min(18rem, calc(100vw - 2rem))"
        padding="3"
      >
        <Tabs
          value={activeTab}
          onValueChange={(next) => {
            if (next === "basics" || next === "details") setActiveTab(next);
          }}
        >
          <SegmentedTabsList aria-label={title} activateOnFocus>
            <SegmentedTabsTab value="basics">
              {t("editPanel.typographyDetails.basicsTab")}
            </SegmentedTabsTab>
            <SegmentedTabsTab value="details">
              {t("editPanel.typographyDetails.detailsTab")}
            </SegmentedTabsTab>
          </SegmentedTabsList>
          <Stack
            gap={1}
            className="min-w-0 rounded-control bg-surface-sunken p-3"
          >
            <Text textStyle="label" color="gray">
              {t("editPanel.typographyDetails.preview")}
            </Text>
            {preview}
          </Stack>
          <TabsPanel value="basics">
            <PropertyList>
              <PropertyRow>
                <PropertyLabel render={<span />} id={resizeLabel}>
                  {t("editPanel.typographyDetails.textBox")}
                </PropertyLabel>
                <PropertyValue>
                  <TextResizeControls
                    labelledBy={resizeLabel}
                    resizeMode={resizeMode}
                    onResizeModeChange={onResizeModeChange}
                  />
                </PropertyValue>
              </PropertyRow>
              <Field render={<PropertyRow />}>
                <FieldLabel
                  render={<PropertyLabel />}
                  htmlFor={truncationSwitchId}
                >
                  {t("editPanel.typographyDetails.truncateText")}
                </FieldLabel>
                <PropertyValue className="justify-items-end">
                  <Switch
                    id={truncationSwitchId}
                    aria-label={t("editPanel.typographyDetails.truncateText")}
                    checked={truncationEnabled && !truncationMixed}
                    disabled={truncationToggleDisabled}
                    onCheckedChange={onTruncationEnabledChange}
                  />
                </PropertyValue>
              </Field>
              {truncationEnabled && !truncationMixed ? (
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
              ) : null}
            </PropertyList>
          </TabsPanel>
          <TabsPanel value="details">
            <PropertyList>
              <PropertyRow>
                <PropertyLabel render={<span />} id={decorationLabel}>
                  {t("editPanel.typographyDetails.decorationLabel")}
                </PropertyLabel>
                <PropertyValue>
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
                      <IconUnderline />
                    </DecorationToggle>
                    <DecorationToggle
                      label={t("editPanel.textDecorations.strikethrough")}
                      shortcut={shortcut("$mod+shift+x")}
                      pressed={strikethroughActive}
                      onPressedChange={onToggleStrikethrough}
                    >
                      <IconStrikethrough />
                    </DecorationToggle>
                  </Inline>
                </PropertyValue>
              </PropertyRow>
              <PropertyRow>
                <PropertyLabel render={<span />} id={caseLabel}>
                  {t("editPanel.typographyDetails.caseLabel")}
                </PropertyLabel>
                <PropertyValue>
                  <ChoiceSegmentedControl
                    labelledBy={caseLabel}
                    value={textCaseIsMixed ? "" : textCase}
                    onValueChange={onTextCaseChange}
                    items={[
                      {
                        value: "none",
                        label: t("editPanel.textCases.none"),
                        icon: <IconLetterCase />,
                      },
                      {
                        value: "uppercase",
                        label: t("editPanel.textCases.uppercase"),
                        icon: <IconLetterCaseUpper />,
                      },
                      {
                        value: "lowercase",
                        label: t("editPanel.textCases.lowercase"),
                        icon: <IconLetterCaseLower />,
                      },
                      {
                        value: "capitalize",
                        label: t("editPanel.textCases.capitalize"),
                        icon: <IconLetterCaseToggle />,
                      },
                    ]}
                  />
                </PropertyValue>
              </PropertyRow>
            </PropertyList>
          </TabsPanel>
        </Tabs>
      </PopoverPopup>
    </Popover>
  );
}

export function TypographyProperties({
  element,
  onStyleChange,
  onStylesChange,
  designId,
  onFontUploaded,
  isMultiSelection = false,
}: {
  element: ElementInfo;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler;
  isMultiSelection?: boolean;
  designId?: string;
  onFontUploaded?: (font: UploadedFont) => void | Promise<void>;
}) {
  const t = useT();
  const tokenSource = useDesignTokenSource();
  const trackUndoableEdit = useTrackUndoableEdit();
  const fileUploadStatus = useFileUploadStatus();
  const canUploadFonts =
    fileUploadStatus.isSuccess && fileUploadStatus.data.configured === true;
  const fontUploadInputRef = useRef<HTMLInputElement>(null);
  const fontPickerRef = useRef<HTMLButtonElement>(null);
  const showFontUpload = Boolean(designId && onFontUploaded);
  const [fontUploading, setFontUploading] = useState(false);
  const [storageSetupOpen, setStorageSetupOpen] = useState(false);
  const fileStorageMissing =
    fileUploadStatus.isSuccess && fileUploadStatus.data.configured === false;

  useEffect(() => {
    if (canUploadFonts) setStorageSetupOpen(false);
  }, [canUploadFonts]);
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
  const handleFontUpload = async (file: File) => {
    if (!canUploadFonts || !designId || !onFontUploaded) return;
    setFontUploading(true);
    try {
      const uploaded = await uploadFont(file, designId);
      await onFontUploaded(uploaded);
    } catch (error) {
      toast.add({
        type: "error",
        title:
          error instanceof Error
            ? error.message
            : t("promptDialog.failedToUploadFile"),
      });
    } finally {
      setFontUploading(false);
    }
  };
  const requestFontUpload = () => {
    if (fontUploading) return;
    if (canUploadFonts) fontUploadInputRef.current?.click();
    else setStorageSetupOpen(true);
  };
  const baseFontWeightOptions = FONT_WEIGHT_OPTIONS.map((option) => ({
    value: option.value,
    label: t("editPanel.fontWeightOption", {
      name: t(`editPanel.fontWeights.${option.key}`),
      value: option.value,
    }),
  }));
  const currentFontWeight = styles.fontWeight || "400";
  const fontWeightOptions =
    fontWeightIsMixed || isKnownFontWeight(currentFontWeight)
      ? baseFontWeightOptions
      : [
          { value: currentFontWeight, label: currentFontWeight },
          ...baseFontWeightOptions,
        ];
  const textAlign = styles.textAlign || "left";

  const authoredResizeWidth = authoredStyleValue(element, "width");
  const authoredResizeHeight = authoredStyleValue(element, "height");
  const authoredWhiteSpace = authoredStyleValue(element, "whiteSpace");
  const hasInlineStyleInfo = Boolean(element.inlineStyles);
  const widthIsAuto = hasInlineStyleInfo
    ? !authoredResizeWidth || authoredResizeWidth === "max-content"
    : !styles.width ||
      styles.width === "auto" ||
      styles.width === "max-content";
  const heightIsAuto = hasInlineStyleInfo
    ? !authoredResizeHeight || authoredResizeHeight === "auto"
    : !styles.height || styles.height === "auto";
  const isPreWrapOrNoWrap = hasInlineStyleInfo
    ? authoredWhiteSpace === "pre-wrap" || authoredWhiteSpace === "nowrap"
    : styles.whiteSpace === "nowrap";
  const resizeMode: TextResizeMode =
    widthIsAuto && isPreWrapOrNoWrap
      ? "auto-width"
      : !heightIsAuto && !widthIsAuto
        ? "fixed"
        : "auto-height";
  const keptSize = (
    property: "width" | "height",
    isAuto: boolean,
  ): Record<string, string> =>
    isMultiSelection && (isAuto || isMixedValue(styles[property]))
      ? {}
      : {
          [property]: resolveFixedResizeDimension(
            styles[property],
            isAuto,
            element.boundingRect[property],
          ),
        };
  const setResizeMode = (mode: TextResizeMode) => {
    commitStylePatch(
      {
        ...(mode === "auto-width"
          ? { width: "max-content" }
          : keptSize("width", widthIsAuto)),
        ...(mode === "fixed"
          ? keptSize("height", heightIsAuto)
          : { height: "auto" }),
        whiteSpace: mode === "auto-width" ? "pre-wrap" : "normal",
      },
      onStyleChange,
      onStylesChange,
    );
  };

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
          resizeMode={resizeMode}
          onResizeModeChange={setResizeMode}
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
            (!truncationEnabled && resizeMode === "fixed")
          }
          truncationLineCountDisabled={
            !onStylesChange || resizeMode === "fixed"
          }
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
            googleFonts
            ref={fontPickerRef}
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
              search: t("root.commandSearch"),
              addFont: t("editPanel.fontPicker.uploadFont"),
              catalogUnavailable: t("editPanel.fontPicker.catalogUnavailable"),
              fonts: t("editPanel.fontPicker.fonts"),
              tokens: t("designEditor.tokens.field.open"),
              detach: t("designEditor.tokens.field.detach"),
              tokensLoading: t("designEditor.tokens.field.loading"),
              tokensError: t("editPanel.colorPicker.tokensFailed"),
              noTokens: t("editPanel.fontPicker.noTokens"),
            }}
            popupProps={{ "data-design-chrome-region": "right-panel" }}
            className="w-full"
            onValueChange={(value) => onStyleChange("fontFamily", value)}
            {...(showFontUpload && { onUpload: requestFontUpload })}
            uploading={fontUploading}
          />
          {showFontUpload ? (
            <input
              ref={fontUploadInputRef}
              type="file"
              accept=".woff2,.woff,.ttf,.otf,font/woff2,font/woff,font/ttf,font/otf"
              className="sr-only"
              aria-label={t("editPanel.fontPicker.uploadFont")}
              disabled={!canUploadFonts}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void handleFontUpload(file);
              }}
            />
          ) : null}
        </div>
      </InspectorGrid>
      <FileStorageSetupPopover
        anchorRef={fontPickerRef}
        side="left"
        open={
          storageSetupOpen &&
          (fileStorageMissing || !fileUploadStatus.isSuccess)
        }
        onOpenChange={setStorageSetupOpen}
        onConnected={() => void fileUploadStatus.refetch()}
        {...(!fileUploadStatus.isSuccess || fileUploadStatus.isError
          ? {
              status: "unavailable" as const,
              onRetry: () => void fileUploadStatus.refetch(),
            }
          : { status: "missing" as const })}
      />

      <InspectorGrid className="items-center">
        <div className="min-w-0">
          <FontWeightPicker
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
            onValueChange={(value) => onStyleChange("fontWeight", value)}
            popupProps={{ "data-design-chrome-region": "right-panel" }}
            labels={{
              popup: t("editPanel.labels.weight"),
              mixed: MIXED_VALUE,
              weights: t("editPanel.fontPicker.weights"),
              tokens: t("designEditor.tokens.field.open"),
              close: t("editPanel.fontPicker.close"),
              detach: t("designEditor.tokens.field.detach"),
              tokensLoading: t("designEditor.tokens.field.loading"),
              tokensError: t("editPanel.colorPicker.tokensFailed"),
              noTokens: t("editPanel.fontPicker.noWeightTokens"),
            }}
          />
        </div>
        <div className="min-w-0 col-span-2">
          <TokenScrubInput
            label={t("editPanel.labels.size")}
            ariaLabel={t("editPanel.labels.size")}
            icon={IconTextSize}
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
              icon={IconLineHeight}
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
              icon={IconLetterSpacing}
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
                  : textAlign === "center" || textAlign === "right"
                    ? textAlign
                    : "left"
            }
            onValueChange={(next) => onStyleChange("textAlign", next)}
            items={[
              {
                value: "left",
                label: t("editPanel.textAligns.left"),
                icon: <IconAlignLeft />,
              },
              {
                value: "center",
                label: t("editPanel.textAligns.center"),
                icon: <IconAlignCenter />,
              },
              {
                value: "right",
                label: t("editPanel.textAligns.right"),
                icon: <IconAlignRight />,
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
                icon: <IconLayoutAlignTop />,
              },
              {
                value: "middle",
                label: t("editPanel.typographyDetails.alignMiddle"),
                icon: <IconLayoutAlignMiddle />,
              },
              {
                value: "bottom",
                label: t("editPanel.typographyDetails.alignBottom"),
                icon: <IconLayoutAlignBottom />,
              },
            ]}
          />
        </div>
      </InspectorGrid>
    </PanelSection>
  );
}
