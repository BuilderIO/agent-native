export type ExportFormat = "png" | "jpg" | "svg" | "pdf" | "webp";

export type ExportSettingKey = "suffix" | "quality";

export type ExportQualityPreset = "low" | "medium" | "high";

export const EXPORT_QUALITY_VALUES: Record<ExportQualityPreset, number> = {
  low: 60,
  medium: 85,
  high: 95,
};

export const EXPORT_QUALITY_PRESETS = Object.keys(
  EXPORT_QUALITY_VALUES,
) as ExportQualityPreset[];

export const DEFAULT_EXPORT_QUALITY = EXPORT_QUALITY_VALUES.medium;

export function nearestQualityPreset(quality: number): ExportQualityPreset {
  return EXPORT_QUALITY_PRESETS.reduce((best, preset) =>
    Math.abs(EXPORT_QUALITY_VALUES[preset] - quality) <
    Math.abs(EXPORT_QUALITY_VALUES[best] - quality)
      ? preset
      : best,
  );
}

export const EXPORT_FORMAT_SETTINGS: Record<
  ExportFormat,
  readonly ExportSettingKey[]
> = {
  png: ["suffix"],
  jpg: ["suffix", "quality"],
  webp: ["suffix", "quality"],
  svg: ["suffix"],
  pdf: ["suffix"],
};

export function exportSettingsFor(
  format: ExportFormat,
  table: Record<
    ExportFormat,
    readonly ExportSettingKey[]
  > = EXPORT_FORMAT_SETTINGS,
): readonly ExportSettingKey[] {
  return table[format];
}

export function qualityFor(
  format: ExportFormat,
  quality: number,
): number | undefined {
  return exportSettingsFor(format).includes("quality") ? quality : undefined;
}
