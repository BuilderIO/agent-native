import { useT } from "@agent-native/core/client/i18n";
import { VARIANTS } from "@agent-native/toolkit/design-system";
import {
  InspectorGrid,
  InspectorSelectPopup,
} from "@agent-native/toolkit/ui/base-ui/inspector";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/base-ui/select";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { useEffect } from "react";

import { useDesignColorTokenSource } from "./design-color-tokens";

export interface DesignSystemSectionProps {
  variant?: string;
  tokens?: Record<string, string>;
  onVariantChange: (variant: string) => void;
  onTokenChange: (property: string, cssVar: string) => void;
}

const COLOR_PROPERTY = /color$|^(fill|stroke|background)$/;

function OptionSelect({
  value,
  options,
  label,
  onChange,
}: {
  value: string;
  options: readonly string[];
  label: string;
  onChange: (next: string) => void;
}) {
  return (
    <Select
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange(next);
      }}
    >
      <SelectTrigger className="min-w-0" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <InspectorSelectPopup>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
      </InspectorSelectPopup>
    </Select>
  );
}

export function DesignSystemSection({
  variant: capturedVariant,
  tokens,
  onVariantChange,
  onTokenChange,
}: DesignSystemSectionProps) {
  const t = useT();
  const tokenSource = useDesignColorTokenSource();
  const variant = VARIANTS.some((v) => v === capturedVariant)
    ? capturedVariant
    : undefined;
  const rows = Object.entries(tokens ?? {});
  const hasTokenRows = rows.length > 0;
  useEffect(() => {
    if (hasTokenRows) tokenSource?.request();
  }, [hasTokenRows, tokenSource]);

  if (!variant && !hasTokenRows) return null;
  const colorTokens =
    tokenSource?.tokens.status === "ready"
      ? tokenSource.tokens.tokens.map((token) => token.cssVar)
      : [];
  return (
    <section className="shrink-0 px-3 py-2" data-testid="design-system-section">
      <div>
        <div className="flex flex-col gap-2">
          {variant ? (
            <InspectorGrid className="items-center">
              <Text as="span" textStyle="caption" color="gray" truncate>
                {t("designEditor.designSystem.variant")}
              </Text>
              <OptionSelect
                value={variant}
                options={VARIANTS}
                label={t("designEditor.designSystem.variant")}
                onChange={onVariantChange}
              />
            </InspectorGrid>
          ) : null}
          {rows.map(([property, cssVar]) => (
            <InspectorGrid key={property} className="items-center">
              <Text as="span" textStyle="caption" color="gray" truncate>
                {property}
              </Text>
              {COLOR_PROPERTY.test(property) && colorTokens.length > 0 ? (
                <OptionSelect
                  value={cssVar}
                  options={
                    colorTokens.includes(cssVar)
                      ? colorTokens
                      : [cssVar, ...colorTokens]
                  }
                  label={t("designEditor.designSystem.tokens")}
                  onChange={(next) => onTokenChange(property, next)}
                />
              ) : (
                <Text
                  as="span"
                  textStyle="caption"
                  color="gray"
                  truncate
                  className="font-mono"
                >
                  {cssVar}
                </Text>
              )}
            </InspectorGrid>
          ))}
        </div>
      </div>
    </section>
  );
}
