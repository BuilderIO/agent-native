import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { InspectorSelectPopup } from "@agent-native/toolkit/ui/base-ui/inspector";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/base-ui/select";
import { ColumnsIcon, GridIcon, RowsIcon } from "@radix-ui/react-icons";
import { IconChevronDown, IconPlus } from "@tabler/icons-react";

import { InspectorControlField } from "../inspector/InspectorControlPopover";
import type { ElementInfo } from "../types";
import { EffectNumber, EffectPopoverRow } from "./effects-properties";
import { SectionIconButton } from "./inspector-controls";
import {
  DEFAULT_LAYOUT_GUIDE,
  type LayoutGuide,
  type LayoutGuideAlignment,
  type LayoutGuideKind,
  layoutGuidesPatch,
  normalizeGuideColor,
  readLayoutGuides,
} from "./layout-guide";
import { ColorInput, PanelSection } from "./panel-primitives";
import type {
  StyleChangeMeta,
  StylesChangeHandler,
} from "./style-change-types";

const KIND_ICONS: Record<LayoutGuideKind, typeof GridIcon> = {
  grid: GridIcon,
  columns: ColumnsIcon,
  rows: RowsIcon,
};

const KIND_LABEL_KEYS = {
  grid: "editPanel.labels.layoutGuideGrid",
  columns: "editPanel.labels.layoutGuideColumns",
  rows: "editPanel.labels.layoutGuideRows",
} as const;

const ALIGNMENT_LABEL_KEYS = {
  stretch: "editPanel.labels.layoutGuideStretch",
  start: "editPanel.labels.layoutGuideStart",
  center: "editPanel.labels.layoutGuideCenter",
  end: "editPanel.labels.layoutGuideEnd",
} as const;

export function LayoutGuideProperties({
  element,
  onStylesChange,
}: {
  element: ElementInfo;
  onStylesChange: StylesChangeHandler;
}) {
  const t = useT();
  const guides = readLayoutGuides(element);

  const write = (next: LayoutGuide[], meta?: StyleChangeMeta) =>
    onStylesChange(layoutGuidesPatch(element, next), meta);
  const update = (
    index: number,
    patch: Partial<LayoutGuide>,
    meta?: StyleChangeMeta,
  ) =>
    write(
      guides.map((guide, i) => (i === index ? { ...guide, ...patch } : guide)),
      meta,
    );

  return (
    <PanelSection
      title={t("editPanel.labels.layoutGuide")}
      actions={
        <SectionIconButton
          label={t("editPanel.labels.addLayoutGuide")}
          onClick={() => write([...guides, DEFAULT_LAYOUT_GUIDE])}
        >
          <IconPlus />
        </SectionIconButton>
      }
    >
      {guides.length
        ? guides.map((guide, index) => (
            <LayoutGuideRow
              // Guides have no identity beyond their place in the list.
              // oxlint-disable-next-line react/no-array-index-key
              key={index}
              guide={guide}
              onChange={(patch, meta) => update(index, patch, meta)}
              onRemove={() => write(guides.filter((_, i) => i !== index))}
            />
          ))
        : null}
    </PanelSection>
  );
}

function LayoutGuideRow({
  guide,
  onChange,
  onRemove,
}: {
  guide: LayoutGuide;
  onChange: (patch: Partial<LayoutGuide>, meta?: StyleChangeMeta) => void;
  onRemove: () => void;
}) {
  const t = useT();
  const Icon = KIND_ICONS[guide.kind];
  const kindLabel = t(KIND_LABEL_KEYS[guide.kind]);
  const rowTitle =
    guide.kind === "grid"
      ? t("editPanel.labels.layoutGuideGridTitle", { size: guide.size })
      : t(
          guide.kind === "columns"
            ? "editPanel.labels.layoutGuideColumnsTitle"
            : "editPanel.labels.layoutGuideRowsTitle",
          { count: guide.count },
        );
  const auto = t("editPanel.labels.layoutGuideAuto");
  const alignmentOptions = (
    Object.keys(ALIGNMENT_LABEL_KEYS) as LayoutGuideAlignment[]
  ).map((value) => ({ value, label: t(ALIGNMENT_LABEL_KEYS[value]) }));
  const number = (
    key: "count" | "size" | "inset" | "gap",
    labelKey: string,
    options: { min: number; auto?: boolean },
  ) => (
    <InspectorControlField label={t(labelKey)}>
      <EffectNumber
        label={t(labelKey)}
        value={options.auto ? null : guide[key]}
        min={options.min}
        disabled={options.auto}
        placeholder={options.auto ? auto : undefined}
        onChange={(value, meta) =>
          onChange(
            {
              [key]: key === "count" ? Math.round(value) : value,
            },
            meta,
          )
        }
      />
    </InspectorControlField>
  );

  return (
    <EffectPopoverRow
      title={rowTitle}
      icon={<Icon />}
      visible={guide.visible}
      onToggleVisibility={() => onChange({ visible: !guide.visible })}
      onRemove={onRemove}
      popoverTitle={kindLabel}
      titleAccessory={
        <Menu>
          <MenuTrigger
            render={
              <IconButton
                type="button"
                variant="ghost"
                color="gray"
                size="sm"
                aria-label={t("editPanel.labels.layoutGuideChangeType")}
              />
            }
          >
            <IconChevronDown />
          </MenuTrigger>
          <MenuPopup size="sm" align="start">
            {(Object.keys(KIND_LABEL_KEYS) as LayoutGuideKind[]).map((kind) => (
              <MenuItem key={kind} onClick={() => onChange({ kind })}>
                {t(KIND_LABEL_KEYS[kind])}
              </MenuItem>
            ))}
          </MenuPopup>
        </Menu>
      }
    >
      {guide.kind === "grid" ? (
        number("size", "editPanel.labels.layoutGuideSize", { min: 1 })
      ) : (
        <>
          {number("count", "editPanel.labels.layoutGuideCount", { min: 1 })}
          <InspectorControlField
            label={t("editPanel.labels.layoutGuideAlignment")}
          >
            <Select
              value={guide.alignment}
              items={alignmentOptions}
              aria-label={t("editPanel.labels.layoutGuideAlignment")}
              onValueChange={(next) =>
                next && onChange({ alignment: next as LayoutGuideAlignment })
              }
            >
              <SelectTrigger className="w-full min-w-0">
                <SelectValue />
              </SelectTrigger>
              <InspectorSelectPopup>
                {alignmentOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </InspectorSelectPopup>
            </Select>
          </InspectorControlField>
          {number("size", "editPanel.labels.layoutGuideSize", {
            min: 1,
            auto: guide.alignment === "stretch",
          })}
          {number("inset", "editPanel.labels.layoutGuideInset", {
            min: 0,
            auto: guide.alignment === "center",
          })}
          {number("gap", "editPanel.labels.layoutGuideGap", { min: 0 })}
        </>
      )}
      <InspectorControlField label={t("editPanel.labels.layoutGuideColor")}>
        <ColorInput
          label={t("editPanel.labels.layoutGuideColor")}
          value={guide.color}
          onChange={(value, meta) =>
            onChange({ color: normalizeGuideColor(value) }, meta)
          }
        />
      </InspectorControlField>
    </EffectPopoverRow>
  );
}
