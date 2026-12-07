import { useT } from "@agent-native/core/client/i18n";
import { Button, IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { Input } from "@agent-native/toolkit/ui/base-ui/input";
import { InspectorSelectPopup } from "@agent-native/toolkit/ui/base-ui/inspector";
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
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/base-ui/select";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { IconAdjustmentsHorizontal, IconMinus } from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  DEFAULT_EXPORT_QUALITY,
  exportSettingsFor,
  EXPORT_QUALITY_PRESETS,
  EXPORT_QUALITY_VALUES,
  nearestQualityPreset,
  type ExportQualityPreset,
  qualityFor,
  type ExportFormat,
} from "./export-format-settings";
import {
  InspectorControlField,
  InspectorControlPopoverContent,
} from "./InspectorControlPopover";

export type { ExportFormat } from "./export-format-settings";

export type ExportScale = "0.5" | "1" | "2" | "3" | "4" | "custom";

export interface ExportSettingsValue {
  scale: number;
  format: ExportFormat;
  suffix: string;
  quality?: number;
}

export interface ExportSettingsPanelProps {
  rows: ExportRow[];
  onPatchRow: (id: number, patch: Partial<ExportRow>) => void;
  onRemoveRow: (id: number) => void;
  onEmptied?: () => void;
  onExport: (settings: ExportSettingsValue[]) => void;
  formats?: ExportFormat[];
  layerName: string;
  selectionCount?: number;
  disabled?: boolean;
  exporting?: boolean;
  preview?: ReactNode;
}

const QUALITY_LABEL_KEYS = {
  low: "editPanel.export.qualityLow",
  medium: "editPanel.export.qualityMedium",
  high: "editPanel.export.qualityHigh",
} as const;

const DEFAULT_FORMATS: ExportFormat[] = ["png", "jpg", "svg", "pdf", "webp"];

const MIN_EXPORT_SCALE = 0.1;
const MAX_EXPORT_SCALE = 4;

const SCALE_PRESETS: { label: string; value: ExportScale }[] = [
  { label: "0.5x", value: "0.5" },
  { label: "1x", value: "1" },
  { label: "2x", value: "2" },
  { label: "3x", value: "3" },
  { label: "4x", value: "4" },
  { label: "Custom…", value: "custom" }, // i18n-ignore fixed scale preset label
];

function scaleToPreset(scale: number): ExportScale {
  const hit = SCALE_PRESETS.find(
    (p) => p.value !== "custom" && Number(p.value) === scale,
  );
  return hit ? hit.value : "custom";
}

export interface ExportRow {
  id: number;
  scale: number;
  format: ExportFormat;
  suffix: string;
  quality: number;
  customScale: boolean;
}

let _nextId = 1;

export function useExportRows() {
  const [rows, setRows] = useState<ExportRow[]>([]);
  const addRow = useCallback(
    () =>
      setRows((prev) => [
        ...prev,
        {
          id: _nextId++,
          scale: 1,
          format: "png",
          suffix: "",
          quality: DEFAULT_EXPORT_QUALITY,
          customScale: false,
        },
      ]),
    [],
  );
  const patchRow = useCallback(
    (id: number, patch: Partial<ExportRow>) =>
      setRows((prev) =>
        prev.map((row) => (row.id === id ? { ...row, ...patch } : row)),
      ),
    [],
  );
  const removeRow = useCallback(
    (id: number) => setRows((prev) => prev.filter((row) => row.id !== id)),
    [],
  );
  const reset = useCallback(() => setRows([]), []);
  return { rows, addRow, patchRow, removeRow, reset };
}

function ScaleSelect({
  scale,
  disabled,
  label,
  onPresetChange,
}: {
  label: string;
  scale: number;
  disabled: boolean;
  onPresetChange: (preset: ExportScale, raw: number) => void;
}) {
  return (
    <Select
      value={scaleToPreset(scale)}
      items={SCALE_PRESETS}
      disabled={disabled}
      aria-label={label}
      onValueChange={(v) => {
        const p = v as ExportScale | null;
        if (p === null) return;
        onPresetChange(p, p === "custom" ? scale : Number(p));
      }}
    >
      <SelectTrigger className="w-full min-w-0">
        <SelectValue />
      </SelectTrigger>
      <InspectorSelectPopup>
        <SelectGroup>
          {SCALE_PRESETS.map((p) => (
            <SelectItem key={p.value} value={p.value}>
              {p.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </InspectorSelectPopup>
    </Select>
  );
}

export function ExportSettingsPanel({
  rows,
  onPatchRow,
  onRemoveRow,
  onEmptied,
  onExport,
  formats = DEFAULT_FORMATS,
  layerName,
  selectionCount = 1,
  disabled = false,
  exporting = false,
  preview,
}: ExportSettingsPanelProps) {
  const t = useT();
  const isDisabled = disabled || exporting;
  const controls = useRef(new Map<string, HTMLButtonElement>());
  const pendingFocus = useRef<string | null>(null);

  function removeRow(id: number) {
    const index = rows.findIndex((r) => r.id === id);
    if (index < 0) return;
    const next = rows.filter((r) => r.id !== id);
    const neighbor = next.find(
      (_, i) => i === Math.min(index, next.length - 1),
    );
    if (neighbor) pendingFocus.current = `${neighbor.id}:remove`;
    else onEmptied?.();
    onRemoveRow(id);
  }

  useEffect(() => {
    const key = pendingFocus.current;
    pendingFocus.current = null;
    if (key) controls.current.get(key)?.focus();
  }, [rows]);

  function handleExport() {
    if (rows.length === 0) return;
    onExport(
      rows.map((r) => {
        const quality = qualityFor(r.format, r.quality);
        return {
          scale: r.scale,
          format: r.format,
          suffix: r.suffix,
          ...(quality === undefined ? {} : { quality }),
        };
      }),
    );
  }

  if (rows.length === 0) return null;

  const name = layerName.trim();
  const exportLabel =
    selectionCount > 1 || name === ""
      ? t("editPanel.export.exportLayers", {
          count: Math.max(1, selectionCount),
        })
      : t("editPanel.export.exportLayer", { name });

  return (
    <>
      {rows.map((row, index) => (
        <ExportRow
          key={row.id}
          row={row}
          position={index + 1}
          registerControl={(key, element) => {
            if (element) controls.current.set(`${row.id}:${key}`, element);
            else controls.current.delete(`${row.id}:${key}`);
          }}
          formats={formats}
          isDisabled={isDisabled}
          onPatchRow={onPatchRow}
          onRemoveRow={removeRow}
        />
      ))}

      <Tooltip>
        <TooltipTrigger render={<span className="flex min-w-0" />}>
          <Button
            type="button"
            variant="surface"
            color="gray"
            highContrast
            disabled={isDisabled}
            aria-label={exportLabel}
            onClick={handleExport}
            className="w-full min-w-0"
          >
            {exportLabel}
          </Button>
        </TooltipTrigger>
        <TooltipPopup>{exportLabel}</TooltipPopup>
      </Tooltip>
      {preview}
    </>
  );
}

function ExportRow({
  row,
  position,
  registerControl,
  formats,
  isDisabled,
  onPatchRow,
  onRemoveRow,
}: {
  row: ExportRow;
  position: number;
  registerControl: (
    key: "settings" | "remove",
    element: HTMLButtonElement | null,
  ) => void;
  formats: ExportFormat[];
  isDisabled: boolean;
  onPatchRow: (id: number, patch: Partial<ExportRow>) => void;
  onRemoveRow: (id: number) => void;
}) {
  const t = useT();
  const [scaleDraft, setScaleDraft] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const supported = exportSettingsFor(row.format);
  const settingsLabel = t("editPanel.export.settingsRow", { index: position });
  const removeLabel = t("editPanel.export.removeExport", { index: position });

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_var(--control-height-3)_var(--control-height-3)] items-center gap-x-2">
      {row.customScale ? (
        <Input
          type="number"
          value={scaleDraft ?? row.scale}
          disabled={isDisabled}
          min={MIN_EXPORT_SCALE}
          max={MAX_EXPORT_SCALE}
          step={0.5}
          onChange={(e) => {
            setScaleDraft(e.target.value);
            const parsed = parseFloat(e.target.value);
            if (!Number.isNaN(parsed) && parsed > 0) {
              const clamped = Math.min(
                MAX_EXPORT_SCALE,
                Math.max(MIN_EXPORT_SCALE, parsed),
              );
              onPatchRow(row.id, { scale: clamped });
            }
          }}
          onBlur={() => {
            setScaleDraft(null);
            if (scaleToPreset(row.scale) !== "custom") {
              onPatchRow(row.id, { customScale: false });
            }
          }}
          className="min-w-0"
          aria-label={t("editPanel.export.scale")}
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
        />
      ) : (
        <ScaleSelect
          scale={row.scale}
          disabled={isDisabled}
          label={t("editPanel.export.scale")}
          onPresetChange={(preset, raw) => {
            if (preset === "custom") {
              onPatchRow(row.id, { customScale: true });
            } else {
              onPatchRow(row.id, { scale: raw, customScale: false });
            }
          }}
        />
      )}

      <Select
        value={row.format}
        items={formats.map((format) => ({
          value: format,
          label: format.toUpperCase(),
        }))}
        disabled={isDisabled}
        aria-label={t("editPanel.export.format")}
        onValueChange={(format) => {
          if (format === null) return;
          onPatchRow(row.id, { format: format as ExportFormat });
        }}
      >
        <SelectTrigger className="w-full min-w-0">
          <SelectValue />
        </SelectTrigger>
        <InspectorSelectPopup>
          <SelectGroup>
            {formats.map((format) => (
              <SelectItem key={format} value={format}>
                {format.toUpperCase()}
              </SelectItem>
            ))}
          </SelectGroup>
        </InspectorSelectPopup>
      </Select>

      {supported.length > 0 ? (
        <Popover open={settingsOpen} onOpenChange={setSettingsOpen}>
          <Tooltip>
            <TooltipTrigger
              render={
                <PopoverTrigger
                  render={
                    <IconButton
                      ref={(element) => registerControl("settings", element)}
                      type="button"
                      variant="ghost"
                      color="gray"
                      disabled={isDisabled}
                      aria-label={settingsLabel}
                    />
                  }
                />
              }
            >
              <IconAdjustmentsHorizontal />
            </TooltipTrigger>
            <TooltipPopup>{settingsLabel}</TooltipPopup>
          </Tooltip>
          <InspectorControlPopoverContent
            title={t("editPanel.export.settings")}
            onClose={() => setSettingsOpen(false)}
            align="end"
            sideOffset={8}
          >
            {supported.includes("suffix") ? (
              <InspectorControlField label={t("editPanel.export.suffix")}>
                <Input
                  value={row.suffix}
                  disabled={isDisabled}
                  onChange={(e) =>
                    onPatchRow(row.id, { suffix: e.target.value })
                  }
                  placeholder="@2x"
                  className="w-full min-w-0"
                  aria-label={t("editPanel.export.suffix")}
                />
              </InspectorControlField>
            ) : null}
            {supported.includes("quality") ? (
              <InspectorControlField label={t("editPanel.export.quality")}>
                <SegmentedControl
                  className="w-full"
                  aria-label={t("editPanel.export.quality")}
                  value={nearestQualityPreset(row.quality)}
                  disabled={isDisabled}
                  onValueChange={(next) =>
                    onPatchRow(row.id, {
                      quality:
                        EXPORT_QUALITY_VALUES[next as ExportQualityPreset],
                    })
                  }
                >
                  {EXPORT_QUALITY_PRESETS.map((preset) => (
                    <SegmentedControlItem key={preset} value={preset}>
                      {t(QUALITY_LABEL_KEYS[preset])}
                    </SegmentedControlItem>
                  ))}
                </SegmentedControl>
              </InspectorControlField>
            ) : null}
          </InspectorControlPopoverContent>
        </Popover>
      ) : (
        <span aria-hidden />
      )}

      <Tooltip>
        <TooltipTrigger render={<span className="flex shrink-0" />}>
          <IconButton
            ref={(element) => registerControl("remove", element)}
            type="button"
            variant="ghost"
            color="gray"
            disabled={isDisabled}
            aria-label={removeLabel}
            onClick={() => onRemoveRow(row.id)}
          >
            <IconMinus />
          </IconButton>
        </TooltipTrigger>
        <TooltipPopup>{removeLabel}</TooltipPopup>
      </Tooltip>
    </div>
  );
}
