import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  isPageTranslationComplete,
  loadGuideI18n,
  resolveLocalizedMap,
  resolveUnit,
  sourceHash,
  type GuideI18nBundle,
} from "./guides-i18n.server";

const fsMock = vi.hoisted(() => ({ readFileSync: vi.fn() }));
vi.mock("node:fs", async (importOriginal) => {
  const orig = await importOriginal<typeof import("node:fs")>();
  return { ...orig, readFileSync: fsMock.readFileSync };
});

const LEAD_ID = "comparison:finder:alt-prose:lead";
// Trial-finder English (commit 90d95c63) and the corrected de-DE/ja-JP texts.
const LEAD_EN =
  "When you’re sorting photos in Finder, you can switch tabs or line up two windows to see what’s already in the other folder. **RustyFiles and muCommander both put two folders in one window.** Which one fits your work?";
const LEAD_DE =
  "Wenn Sie in Finder Fotos sortieren, können Sie Tabs wechseln oder zwei Fenster nebeneinander anordnen, um zu sehen, was bereits im anderen Ordner liegt. **RustyFiles und muCommander bringen beide zwei Ordner in einem Fenster unter.** Welcher passt zu Ihrer Arbeit?";
const LEAD_JA =
  "Finderで写真を仕分けするとき、もう一方のフォルダに何が入っているか確認するには、タブを切り替えるか2つのウィンドウを並べます。**RustyFilesとmuCommanderはどちらも、2つのフォルダを1つのウィンドウに表示します。** あなたの作業に合うのはどれでしょうか？";

function bundle(overrides: GuideI18nBundle = {}): GuideI18nBundle {
  return { "u:text": { h: sourceHash("Hello"), t: "Hallo" }, ...overrides };
}

beforeEach(() => {
  vi.resetModules();
  fsMock.readFileSync.mockReset();
});

describe("sourceHash", () => {
  it("matches the known sha256 empty-stream vector", () => {
    expect(sourceHash("")).toBe("e3b0c44298fc");
  });

  it("trims before hashing", () => {
    expect(sourceHash(" Hello ")).toBe(sourceHash("Hello"));
  });
});

describe("resolveUnit", () => {
  it("returns text on hash match", () => {
    expect(resolveUnit(bundle(), "u:text", "Hello")).toBe("Hallo");
  });

  it("returns null on hash mismatch (stale English)", () => {
    expect(resolveUnit(bundle(), "u:text", "Hello!")).toBeNull();
  });

  it("returns null for missing bundle or unit", () => {
    expect(resolveUnit(null, "u:text", "Hello")).toBeNull();
    expect(resolveUnit(bundle(), "u:absent", "Hello")).toBeNull();
  });

  it("rejects empty or whitespace text", () => {
    const b = bundle({ "u:text": { h: sourceHash("Hello"), t: "  " } });
    expect(resolveUnit(b, "u:text", "Hello")).toBeNull();
  });
});

describe("loadGuideI18n", () => {
  it("short-circuits en-US without touching fs", async () => {
    const m = await import("./guides-i18n.server");
    expect(m.loadGuideI18n("en-US", "comparison", "finder")).toBeNull();
    expect(fsMock.readFileSync).not.toHaveBeenCalled();
  });

  it("returns null when the bundle file is missing", async () => {
    fsMock.readFileSync.mockImplementation(() => {
      throw new Error("ENOENT");
    });
    const m = await import("./guides-i18n.server");
    expect(m.loadGuideI18n("de-DE", "comparison", "finder")).toBeNull();
  });

  it("returns null for malformed JSON or missing units", async () => {
    fsMock.readFileSync.mockReturnValue("not json");
    const m1 = await import("./guides-i18n.server");
    expect(m1.loadGuideI18n("de-DE", "comparison", "finder")).toBeNull();
    vi.resetModules();
    fsMock.readFileSync.mockReturnValue(JSON.stringify({ nope: true }));
    const m2 = await import("./guides-i18n.server");
    expect(m2.loadGuideI18n("fr-FR", "comparison", "finder")).toBeNull();
  });

  it("rejects locale/slug path traversal without touching fs", async () => {
    const m = await import("./guides-i18n.server");
    fsMock.readFileSync.mockClear();
    expect(m.loadGuideI18n("de-DE", "comparison", "../shared")).toBeNull();
    expect(m.loadGuideI18n("de-DE", "comparison", "..\\..\\etc")).toBeNull();
    expect(m.loadGuideI18n("de-DE", "review", "a/b")).toBeNull();
    expect(m.loadGuideI18n("de-DE", "review", "finder\u0000evil")).toBeNull();
    expect(
      m.loadGuideI18n("../../etc" as never, "comparison", "finder"),
    ).toBeNull();
    expect(
      m.loadGuideI18n("de_DE" as never, "comparison", "finder"),
    ).toBeNull();
    expect(fsMock.readFileSync).not.toHaveBeenCalled();
  });
});

describe("completeness gate", () => {
  const required = [
    { id: "u:text", en: "Hello" },
    { id: "u:bye", en: "Bye" },
  ];
  const complete = bundle({ "u:bye": { h: sourceHash("Bye"), t: "Tschüss" } });

  it("passes when every unit resolves", () => {
    expect(isPageTranslationComplete(complete, required)).toBe(true);
    expect(resolveLocalizedMap(complete, required)).toEqual({
      "u:text": "Hallo",
      "u:bye": "Tschüss",
    });
  });

  it("fails when a unit is missing", () => {
    expect(isPageTranslationComplete(bundle(), required)).toBe(false);
    expect(resolveLocalizedMap(bundle(), required)).toBeNull();
  });

  it("fails when a hash is stale", () => {
    const stale = bundle({
      "u:bye": { h: sourceHash("Bye!"), t: "Tschüss" },
    });
    expect(isPageTranslationComplete(stale, required)).toBe(false);
    expect(resolveLocalizedMap(stale, required)).toBeNull();
  });

  it("fails when a text is empty", () => {
    const empty = bundle({
      "u:text": { h: sourceHash("Hello"), t: "" },
      "u:bye": { h: sourceHash("Bye"), t: "Tschüss" },
    });
    expect(isPageTranslationComplete(empty, required)).toBe(false);
  });

  it("fails for null bundle or empty required list", () => {
    expect(isPageTranslationComplete(null, required)).toBe(false);
    expect(isPageTranslationComplete(complete, [])).toBe(false);
    expect(resolveLocalizedMap(null, required)).toBeNull();
    expect(resolveLocalizedMap(complete, [])).toBeNull();
  });
});

describe("assembled trial-finder shape compatibility", () => {
  const deBundle: GuideI18nBundle = {
    [LEAD_ID]: { h: sourceHash(LEAD_EN), t: LEAD_DE },
  };
  const jaBundle: GuideI18nBundle = {
    [LEAD_ID]: { h: sourceHash(LEAD_EN), t: LEAD_JA },
  };

  it("resolves de-DE and ja-JP finder lead text", () => {
    expect(resolveUnit(deBundle, LEAD_ID, LEAD_EN)).toBe(LEAD_DE);
    expect(resolveUnit(jaBundle, LEAD_ID, LEAD_EN)).toBe(LEAD_JA);
    expect(
      isPageTranslationComplete(deBundle, [{ id: LEAD_ID, en: LEAD_EN }]),
    ).toBe(true);
  });

  it("returns null when the English changed after assembly", () => {
    expect(
      resolveUnit(
        deBundle,
        LEAD_ID,
        LEAD_EN.replace("switch tabs", "switch windows"),
      ),
    ).toBeNull();
    expect(resolveUnit(jaBundle, LEAD_ID, "Different lead")).toBeNull();
  });
});
