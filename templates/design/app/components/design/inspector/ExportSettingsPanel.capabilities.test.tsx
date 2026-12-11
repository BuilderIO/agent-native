// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_EXPORT_QUALITY,
  EXPORT_FORMAT_SETTINGS,
  EXPORT_QUALITY_VALUES,
  nearestQualityPreset,
  exportSettingsFor,
  qualityFor,
  type ExportFormat,
  type ExportSettingKey,
} from "./export-format-settings";
import {
  ExportPanelHost,
  type ExportRowsApi,
} from "./ExportSettingsPanel.test-host";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const SETTINGS = '[aria-label^="Export settings "]';

describe("export format capability table", () => {
  it("lists exactly what each exporter reads", () => {
    expect(EXPORT_FORMAT_SETTINGS).toEqual({
      png: ["suffix"],
      jpg: ["suffix", "quality"],
      webp: ["suffix", "quality"],
      svg: ["suffix"],
      pdf: ["suffix"],
    });
  });

  it("answers from a table, so a format with nothing extra lists nothing", () => {
    const none: Record<ExportFormat, readonly ExportSettingKey[]> = {
      ...EXPORT_FORMAT_SETTINGS,
      pdf: [],
    };
    expect(exportSettingsFor("pdf", none)).toEqual([]);
  });

  it("maps the presets to encoder quality, High at 95 and Medium the default", () => {
    expect(EXPORT_QUALITY_VALUES).toEqual({ low: 60, medium: 85, high: 95 });
    expect(DEFAULT_EXPORT_QUALITY).toBe(85);
  });

  it("snaps any other stored quality to the nearest preset", () => {
    expect(nearestQualityPreset(100)).toBe("high");
    expect(nearestQualityPreset(95)).toBe("high");
    expect(nearestQualityPreset(91)).toBe("high");
    expect(nearestQualityPreset(89)).toBe("medium");
    expect(nearestQualityPreset(80)).toBe("medium");
    expect(nearestQualityPreset(75)).toBe("medium");
    expect(nearestQualityPreset(70)).toBe("low");
    expect(nearestQualityPreset(10)).toBe("low");
  });

  it("carries quality only for formats that encode with it", () => {
    expect(qualityFor("jpg", 80)).toBe(80);
    expect(qualityFor("webp", 80)).toBe(80);
    expect(qualityFor("png", 80)).toBeUndefined();
    expect(qualityFor("svg", 80)).toBeUndefined();
    expect(qualityFor("pdf", 80)).toBeUndefined();
  });
});

describe("ExportSettingsPanel format settings", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  const apiRef: { current: ExportRowsApi | null } = { current: null };
  async function render(format: ExportFormat, onExport = vi.fn()) {
    await act(async () =>
      root.render(<ExportPanelHost apiRef={apiRef} onExport={onExport} />),
    );
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>("[data-test-add-export]")
        ?.click(),
    );
    await setFormat(format);
  }
  const setFormat = (format: ExportFormat) =>
    act(async () => {
      const id = apiRef.current?.rows[0]?.id;
      if (id !== undefined) apiRef.current?.patchRow(id, { format });
    });
  const openSettings = () =>
    act(async () =>
      container.querySelector<HTMLButtonElement>(SETTINGS)?.click(),
    );
  const controls = () => ({
    suffix: document.body.querySelector('input[aria-label="Suffix"]'),
    quality: document.body.querySelector('[aria-label="Quality"]'),
  });

  it.each([
    ["png", true, false],
    ["svg", true, false],
    ["pdf", true, false],
    ["jpg", true, true],
    ["webp", true, true],
  ] as const)(
    "%s: suffix %s, quality %s",
    async (format, hasSuffix, hasQuality) => {
      await render(format);
      expect(container.querySelector(SETTINGS)).not.toBeNull();
      await openSettings();
      expect(controls().suffix !== null).toBe(hasSuffix);
      expect(controls().quality !== null).toBe(hasQuality);
    },
  );

  it("re-evaluates live when the format changes under an open popover", async () => {
    await render("jpg");
    await openSettings();
    expect(controls().quality).not.toBeNull();
    await setFormat("png");
    expect(controls().quality).toBeNull();
    expect(controls().suffix).not.toBeNull();
  });

  it("exports the preset the row has chosen", async () => {
    const onExport = vi.fn();
    await render("webp", onExport);
    await openSettings();
    const low = Array.from(
      document.body.querySelectorAll<HTMLElement>(
        '[aria-label="Quality"] button',
      ),
    ).find((item) => item.textContent === "Low");
    await act(async () => low?.click());
    const exportButton = Array.from(container.querySelectorAll("button")).find(
      (b) => b.getAttribute("aria-label")?.startsWith("Export Hero"),
    );
    await act(async () => exportButton?.click());
    expect(onExport).toHaveBeenLastCalledWith([
      { scale: 1, format: "webp", suffix: "", quality: 60 },
    ]);
  });

  it("never exports a quality left over from a format that has none", async () => {
    const onExport = vi.fn();
    await render("jpg", onExport);
    const exportButton = () =>
      Array.from(container.querySelectorAll("button")).find((b) =>
        b.getAttribute("aria-label")?.startsWith("Export Hero"),
      );
    await act(async () => exportButton()?.click());
    expect(onExport).toHaveBeenLastCalledWith([
      { scale: 1, format: "jpg", suffix: "", quality: 85 },
    ]);
    await setFormat("png");
    await act(async () => exportButton()?.click());
    expect(onExport).toHaveBeenLastCalledWith([
      { scale: 1, format: "png", suffix: "" },
    ]);
  });
});
