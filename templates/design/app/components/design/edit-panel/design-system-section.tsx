import { useT } from "@agent-native/core/client/i18n";
import { VARIANTS } from "@agent-native/toolkit/design-system";
import { useEffect } from "react";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { useDesignColorTokenSource } from "./design-color-tokens";
import { InspectorGrid, InspectorGridCell } from "./inspector-grid";

export interface DesignSystemSectionProps {
  variant?: string;
  tokens?: Record<string, string>;
  onVariantChange: (variant: string) => void;
  onTokenChange: (property: string, cssVar: string) => void;
}

const COLOR_PROPERTY = /color$|^(fill|stroke|background)$/;

const triggerClass =
  "h-6 w-full min-w-0 rounded-md border-[var(--design-editor-control-border)] bg-[var(--design-editor-control-bg)] px-1.5 !text-[11px] shadow-none focus:ring-1 focus:ring-[var(--design-editor-accent-color)]";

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
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={triggerClass} aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function DesignSystemSection({
  variant,
  tokens,
  onVariantChange,
  onTokenChange,
}: DesignSystemSectionProps) {
  const t = useT();
  const tokenSource = useDesignColorTokenSource();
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
  const variants =
    variant && !VARIANTS.some((v) => v === variant)
      ? [variant, ...VARIANTS]
      : VARIANTS;

  return (
    <section
      className="design-sidebar-section shrink-0"
      data-testid="design-system-section"
    >
      <div className="design-sidebar-section-content !text-[11px]">
        <div className="design-sidebar-control-stack">
          {variant ? (
            <InspectorGrid className="items-center">
              <InspectorGridCell span={8}>
                <Label className="design-sidebar-field-label min-w-0 truncate text-muted-foreground">
                  {t("designEditor.designSystem.variant")}
                </Label>
              </InspectorGridCell>
              <InspectorGridCell span={20}>
                <OptionSelect
                  value={variant}
                  options={variants}
                  label={t("designEditor.designSystem.variant")}
                  onChange={onVariantChange}
                />
              </InspectorGridCell>
            </InspectorGrid>
          ) : null}
          {rows.map(([property, cssVar]) => (
            <InspectorGrid key={property} className="items-center">
              <InspectorGridCell span={8}>
                <Label className="design-sidebar-field-label min-w-0 truncate text-muted-foreground">
                  {property}
                </Label>
              </InspectorGridCell>
              <InspectorGridCell span={20}>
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
                  <span className="design-sidebar-field-label block truncate font-mono text-muted-foreground">
                    {cssVar}
                  </span>
                )}
              </InspectorGridCell>
            </InspectorGrid>
          ))}
        </div>
      </div>
    </section>
  );
}
