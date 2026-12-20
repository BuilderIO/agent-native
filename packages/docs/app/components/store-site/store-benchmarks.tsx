import {
  IconArrowRight,
  IconArrowUpRight,
  IconBrandGithub,
} from "@tabler/icons-react";
import { useState } from "react";
import { Link } from "react-router";

import codingTools from "../../../scripts/store-evidence/coding-tools/summary.json";
import editorLaunches from "../../../scripts/store-evidence/editors/readable/trials.json";
import editorSaves from "../../../scripts/store-evidence/editors/save/results.json";
import officeCases from "../../../scripts/store-evidence/fieldwork/office/fidelity/cases.csv?raw";
import localOffice from "../../../scripts/store-evidence/fieldwork/office/local.json";
import datagripExports from "../../../scripts/store-evidence/fieldwork/sql/raw/datagrip-exports.json";
import sqlExports from "../../../scripts/store-evidence/fieldwork/sql/raw/exports.json";
import designFiles from "../../../scripts/store-evidence/fig-files/summary.json";
import designExports from "../../../scripts/store-evidence/figexports/chart-input.json";
import compositorPsd from "../../../scripts/store-evidence/psd-import/compositor/results.json";
import psds from "../../../scripts/store-evidence/psd-import/metrics.json";
import photoWorkflow from "../../../scripts/store-evidence/psd-import/workflow/summary.json";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { benchmarkIndex, photoshopStudy } from "./benchmark-pages";
import { alternativesPath } from "./store-alternatives-data";
import { storeApps, type App } from "./store-content";
import { DataDate } from "./store-data-date";
import { diagramActions } from "./store-diagram-timing";
import { medianMs } from "./store-fieldwork";
import { designMatch } from "./store-file-fidelity";
import { StoreDisclaimer } from "./store-parts";
import { evidenceUrl } from "./store-photo-report-data";
import { reportPath, reportTitle } from "./store-report-shared";
import { useStorePath } from "./store-site-flag";
import { AppIcon } from "./store-tiles";

type CategoryId = "all" | "creative" | "editors" | "office" | "data";
type ScopeFilter = "all" | "study" | "fidelity" | "timing";

type ProductRef =
  | { kind: "store"; id: string; display: string }
  | { kind: "brand"; slug: string; display: string };

type BarDatum = {
  product: ProductRef;
  value: number;
  displayValue: string;
  tone: string;
};

type RangeDatum = {
  product: ProductRef;
  low: number;
  high: number;
  displayValue: string;
  tone: string;
};

type LinkTarget = {
  routePath: string;
  hash?: string;
  anchorText: string;
};

type BenchmarkEntry = {
  id: string;
  category: Exclude<CategoryId, "all">;
  kind: "study" | "guide";
  measurement: "fidelity" | "timing";
  entryHeading: string;
  scopeLine: string;
  products: ProductRef[];
  links: LinkTarget[];
  sourceHref: string;
  sourceAnchor: string;
};

const photoshopStudyPath = photoshopStudy.path;

function evidenceHref(subpath: string) {
  return evidenceUrl.replace("/README.md", subpath);
}

function requireStoreApp(id: string): App {
  const found = storeApps.find((entry) => entry.id === id);
  if (!found) throw new Error(`Missing Store app: ${id}`);
  return found;
}

function storeProduct(id: string, display?: string): ProductRef {
  const app = requireStoreApp(id);
  return { kind: "store", id: app.id, display: display ?? app.name };
}

function brandProduct(slug: string, display: string): ProductRef {
  return { kind: "brand", slug, display };
}

function formatMs(ms: number) {
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)} s`;
  if (ms >= 100) return `${Math.round(ms)} ms`;
  return `${Number(ms.toFixed(1))} ms`;
}

function launchWindow(runs: { low: number; high: number }[]) {
  return {
    low: Math.floor(medianMs(runs.map((r) => r.low))),
    high: Math.ceil(medianMs(runs.map((r) => r.high))),
  };
}

function sqlMedian(code: "db" | "tp") {
  const samples = sqlExports
    .filter((row) => row.app === code && row.run !== 0)
    .map((row) => {
      if (row.startMs === null) throw new Error(`Missing startMs for ${code}`);
      return (
        Number(BigInt(row.mtimeNs) - BigInt(row.startMs) * 1_000_000n) / 1e6
      );
    });
  return medianMs(samples);
}

const datagripMedian = medianMs(
  datagripExports.filter((row) => row.file !== "dg0.csv").map((row) => row.ms),
);

const dbeaverMedian = sqlMedian("db");
const tableplusMedian = sqlMedian("tp");

const products = {
  photoshop: brandProduct("photoshop", "Photoshop"),
  photocraft: storeProduct("photocraft", "PhotoCraft"),
  compositor: storeProduct("compositor", "Compositor"),
  figma: brandProduct("figma", "Figma"),
  figcraft: storeProduct("figcraft", "FigCraft"),
  openpencil: storeProduct("openpencil", "OpenPencil"),
  opencode: storeProduct("opencode"),
  t3: storeProduct("t3"),
  vscode: brandProduct("vs-code", "VS Code"),
  vscodeOss: storeProduct("code-server", "VS Code (OSS)"),
  zed: storeProduct("zed", "Zed"),
  lapce: storeProduct("lapce", "Lapce"),
  codeedit: storeProduct("codeedit", "CodeEdit"),
  excel: brandProduct("excel", "Microsoft Excel"),
  gridcraft: storeProduct("gridcraft", "GridCraft"),
  word: brandProduct("word", "Microsoft Word"),
  wordcraft: storeProduct("wordcraft", "WordCraft"),
  powerpoint: brandProduct("powerpoint", "Microsoft PowerPoint"),
  deckcraft: storeProduct("deckcraft", "DeckCraft"),
  datagrip: brandProduct("datagrip", "DataGrip"),
  tableplus: brandProduct("tableplus", "TablePlus"),
  dbeaver: storeProduct("dbeaver", "DBeaver"),
  mermaid: storeProduct("mermaid", "Mermaid"),
  excalidraw: storeProduct("excalidraw", "Excalidraw"),
};

type PsdBucket = "exact" | "within8" | "over8" | "excluded";

const psdTiles = psds
  .map((row) => {
    const bucket: PsdBucket =
      row.maxDelta === undefined
        ? "excluded"
        : row.maxDelta === 0
          ? "exact"
          : row.maxDelta <= 8
            ? "within8"
            : "over8";
    const detail =
      row.maxDelta === undefined
        ? row.depth === 8
          ? "size differs"
          : `${row.depth}-bit`
        : row.maxDelta === 0
          ? "exact pixel match"
          : `max channel diff ${row.maxDelta}/255`;
    return {
      id: row.id,
      bucket,
      maxDelta: row.maxDelta ?? 999,
      detail: `${row.id}.psd · ${detail}`,
    };
  })
  .sort((a, b) => a.maxDelta - b.maxDelta);

const psdTotal = psds.length;
const psdExact = psdTiles.filter((t) => t.bucket === "exact").length;
const psdWithin8 = psdTiles.filter((t) => t.bucket === "within8").length;
const psdOver8 = psdTiles.filter((t) => t.bucket === "over8").length;
const psdExcluded = psdTiles.filter((t) => t.bucket === "excluded").length;
const psdComparable = psdTotal - psdExcluded;

const compositorTiles = [...compositorPsd.results]
  .sort((a, b) => (a.outcome === b.outcome ? 0 : a.outcome === "ok" ? -1 : 1))
  .map((row) => ({
    id: row.file,
    ok: row.outcome === "ok",
    detail:
      row.outcome === "ok"
        ? `${row.file} · decoded (${row.layer_count} layers)`
        : `${row.file} · rejected (32-bit)`,
  }));

const figcraftMatch = designMatch("figcraft");
const openpencilMatch = designMatch("pencil");
const figScoredCount = figcraftMatch.values.length;
const figTotalCount = designFiles.length;

function figBuckets(values: number[]) {
  return [
    values.filter((v) => v < 1).length,
    values.filter((v) => v >= 1 && v <= 5).length,
    values.filter((v) => v > 5).length,
  ] as const;
}

const figcraftBuckets = figBuckets(figcraftMatch.values);
const openpencilBuckets = figBuckets(openpencilMatch.values);

const figmaExportFormats = ["SVG", "PNG", "PDF", "JPEG"] as const;
type FigmaFormat = (typeof figmaExportFormats)[number];

function figmaFormatBars(format: FigmaFormat): BarDatum[] {
  const apps: [string, ProductRef, string][] = [
    ["OpenPencil", products.openpencil, "bg-amber-400 light:bg-amber-500"],
    ["FigCraft", products.figcraft, "bg-violet-400 light:bg-violet-600"],
    ["Figma", products.figma, "bg-sky-400 light:bg-sky-600"],
  ];
  return apps.map(([appKey, product, tone]) => {
    const row = designExports.series.find(
      (item) => item.app === appKey && item.format === format,
    );
    if (!row) throw new Error(`Missing Figma export data: ${appKey} ${format}`);
    return {
      product,
      value: row.medianMs,
      displayValue: formatMs(row.medianMs),
      tone,
    };
  });
}

const editorLaunchRows: RangeDatum[] = [
  {
    product: products.lapce,
    ...launchWindow(editorLaunches.Lapce),
    tone: "bg-rose-400 light:bg-rose-600",
    displayValue: "",
  },
  {
    product: products.zed,
    ...launchWindow(editorLaunches.Zed),
    tone: "bg-amber-400 light:bg-amber-500",
    displayValue: "",
  },
  {
    product: products.codeedit,
    ...launchWindow(editorLaunches.CodeEdit),
    tone: "bg-emerald-400 light:bg-emerald-600",
    displayValue: "",
  },
  {
    product: products.vscode,
    ...launchWindow(editorLaunches["VS Code"]),
    tone: "bg-sky-400 light:bg-sky-600",
    displayValue: "",
  },
].map((row) => ({
  ...row,
  displayValue: `${row.low}-${row.high} ms`,
}));

const editorSaveRows: BarDatum[] = [
  {
    product: products.zed,
    value: editorSaves.medians.Zed,
    displayValue: formatMs(editorSaves.medians.Zed),
    tone: "bg-amber-400 light:bg-amber-500",
  },
  {
    product: products.vscode,
    value: editorSaves.medians.VS,
    displayValue: formatMs(editorSaves.medians.VS),
    tone: "bg-sky-400 light:bg-sky-600",
  },
  {
    product: products.lapce,
    value: editorSaves.medians.Lapce,
    displayValue: formatMs(editorSaves.medians.Lapce),
    tone: "bg-rose-400 light:bg-rose-600",
  },
  {
    product: products.vscodeOss,
    value: editorSaves.medians.OSS,
    displayValue: formatMs(editorSaves.medians.OSS),
    tone: "bg-violet-400 light:bg-violet-600",
  },
  {
    product: products.codeedit,
    value: editorSaves.medians.CodeEdit,
    displayValue: formatMs(editorSaves.medians.CodeEdit),
    tone: "bg-emerald-400 light:bg-emerald-600",
  },
];

const officeLocalTasks = ["excel", "word", "powerpoint"] as const;
type OfficeTaskKey = (typeof officeLocalTasks)[number];

const officeLocalMeta = {
  excel: {
    tabText: "XLSX save",
    original: products.excel,
    alt: products.gridcraft,
  },
  word: {
    tabText: "DOCX save",
    original: products.word,
    alt: products.wordcraft,
  },
  powerpoint: {
    tabText: "PPTX to PDF",
    original: products.powerpoint,
    alt: products.deckcraft,
  },
};

function officeLocalBars(task: OfficeTaskKey): BarDatum[] {
  const entry = localOffice[task];
  const meta = officeLocalMeta[task];
  const originalRun = entry.runs.find((r) => r.app === meta.original.display);
  const altRun = entry.runs.find((r) => r.app === meta.alt.display);
  if (!originalRun || !altRun)
    throw new Error(`Missing Office local timing for ${task}`);
  const altMs = medianMs(altRun.ms);
  const origMs = medianMs(originalRun.ms);
  return [
    {
      product: meta.alt,
      value: altMs,
      displayValue: formatMs(altMs),
      tone: "bg-violet-400 light:bg-violet-600",
    },
    {
      product: meta.original,
      value: origMs,
      displayValue: formatMs(origMs),
      tone: "bg-sky-400 light:bg-sky-600",
    },
  ];
}

const sqlCsvRows: BarDatum[] = [
  {
    product: products.tableplus,
    value: tableplusMedian,
    displayValue: formatMs(tableplusMedian),
    tone: "bg-amber-400 light:bg-amber-500",
  },
  {
    product: products.datagrip,
    value: datagripMedian,
    displayValue: formatMs(datagripMedian),
    tone: "bg-sky-400 light:bg-sky-600",
  },
  {
    product: products.dbeaver,
    value: dbeaverMedian,
    displayValue: formatMs(dbeaverMedian),
    tone: "bg-violet-400 light:bg-violet-600",
  },
];

const diagramTasks = [
  "First export",
  "Reopen & export",
  "Recolor & export",
  "255 shapes",
] as const;

const psdWorkflowRows: BarDatum[] = [
  {
    product: products.photoshop,
    value: photoWorkflow.photoshop.medianMs,
    displayValue: formatMs(photoWorkflow.photoshop.medianMs),
    tone: "bg-sky-400 light:bg-sky-600",
  },
  {
    product: products.photocraft,
    value: photoWorkflow.photocraft.medianMs,
    displayValue: formatMs(photoWorkflow.photocraft.medianMs),
    tone: "bg-violet-400 light:bg-violet-600",
  },
];

const directoryEntries: BenchmarkEntry[] = [
  {
    id: "photoshop-psd",
    category: "creative",
    kind: "study",
    measurement: "fidelity",
    entryHeading: "PSD import and visual match",
    scopeLine:
      "Photoshop and PhotoCraft rendered the same PSDs. Compositor’s standalone reader rejected three 32-bit files.",
    products: [products.photoshop, products.photocraft, products.compositor],
    links: [
      {
        routePath: photoshopStudyPath,
        anchorText: "Dedicated study",
      },
      {
        routePath: alternativesPath + "photoshop/",
        hash: "#file-compatibility",
        anchorText: "Photoshop guide",
      },
    ],
    sourceHref: evidenceHref("/psd-import/README.md"),
    sourceAnchor: "PSD fixtures & code",
  },
  {
    id: "photoshop-workflow",
    category: "creative",
    kind: "guide",
    measurement: "timing",
    entryHeading: "145 MiB layered PSD edit & PNG export",
    scopeLine:
      "11-layer photo · Open, invert the top layer and save a PNG · 5 runs on M4 Max",
    products: [products.photoshop, products.photocraft],
    links: [
      {
        routePath: alternativesPath + "photoshop/",
        hash: "#performance",
        anchorText: "Photoshop timing",
      },
      {
        routePath: photoshopStudyPath,
        anchorText: "Photoshop study",
      },
    ],
    sourceHref: evidenceHref("/psd-import/workflow/README.md"),
    sourceAnchor: "Workflow scripts",
  },
  {
    id: "figma-fidelity",
    category: "creative",
    kind: "guide",
    measurement: "fidelity",
    entryHeading: "How closely do imports match the .fig preview?",
    scopeLine: `${figTotalCount} .fig files opened · ${figScoredCount} compared against embedded previews (16/255 cutoff)`,
    products: [products.figcraft, products.openpencil],
    links: [
      {
        routePath: alternativesPath + "figma/",
        hash: "#file-compatibility",
        anchorText: "Figma file checks",
      },
    ],
    sourceHref: evidenceHref("/fig-files/README.md"),
    sourceAnchor: ".fig test corpus",
  },
  {
    id: "figma-exports",
    category: "creative",
    kind: "guide",
    measurement: "timing",
    entryHeading: "Figma storefront export latency",
    scopeLine: "1440 x 900 frame · 7 runs per format in Chrome on M4 Max",
    products: [products.figma, products.figcraft, products.openpencil],
    links: [
      {
        routePath: alternativesPath + "figma/",
        hash: "#performance",
        anchorText: "Figma timing",
      },
    ],
    sourceHref: evidenceHref("/figexports/README.md"),
    sourceAnchor: "Export timings",
  },
  {
    id: "coding-tools",
    category: "editors",
    kind: "guide",
    measurement: "timing",
    entryHeading: "OpenCode and T3 Code startup pilot",
    scopeLine:
      "Six rounds on one M4 Max. We timed each local server through the first JavaScript download. A separate test timed the first visible content on reload. Neither test measures coding quality.",
    products: [products.opencode, products.t3],
    links: [
      {
        routePath: "/apps/store/opencode/",
        anchorText: products.opencode.display,
      },
      { routePath: "/apps/store/t3/", anchorText: products.t3.display },
    ],
    sourceHref: evidenceHref("/coding-tools/README.md"),
    sourceAnchor: "Trials and method",
  },
  {
    id: "editors-open",
    category: "editors",
    kind: "guide",
    measurement: "timing",
    entryHeading: "Code editor launch to readable text",
    scopeLine:
      "1.8 MiB YAML · 8 launches per app on M2 Pro after warm-up. The ranges for Lapce and Zed overlap.",
    products: [
      products.vscode,
      products.zed,
      products.lapce,
      products.codeedit,
    ],
    links: [
      {
        routePath: alternativesPath + "vs-code/",
        hash: "#performance",
        anchorText: "VS Code guide",
      },
    ],
    sourceHref: evidenceHref("/editors/readable/README.md"),
    sourceAnchor: "Launch trials",
  },
  {
    id: "editors-save",
    category: "editors",
    kind: "guide",
    measurement: "timing",
    entryHeading: "Code editor 10 MiB edit & save",
    scopeLine:
      "10 MiB text file · Insert 1 byte, wait 5 ms, save · 11 runs on M4 Max",
    products: [
      products.vscode,
      products.vscodeOss,
      products.zed,
      products.lapce,
      products.codeedit,
    ],
    links: [
      {
        routePath: alternativesPath + "vs-code/",
        hash: "#performance",
        anchorText: "VS Code timing",
      },
    ],
    sourceHref: evidenceHref("/editors/save/README.md"),
    sourceAnchor: "Save harness",
  },
  {
    id: "office-fidelity",
    category: "office",
    kind: "guide",
    measurement: "fidelity",
    entryHeading: "Office files after editing and reopening",
    scopeLine:
      "Synthetic files in local web apps. Python libraries checked the saved content independently. Microsoft Office did not open these files.",
    products: [products.gridcraft, products.wordcraft, products.deckcraft],
    links: [
      {
        routePath: alternativesPath + "excel/",
        hash: "#office-files",
        anchorText: "Excel",
      },
      {
        routePath: alternativesPath + "word/",
        hash: "#office-files",
        anchorText: "Word",
      },
      {
        routePath: alternativesPath + "powerpoint/",
        hash: "#office-files",
        anchorText: "PowerPoint",
      },
    ],
    sourceHref: evidenceHref("/fieldwork/office/fidelity/README.md"),
    sourceAnchor: "Files and checks",
  },
  {
    id: "office-local-timing",
    category: "office",
    kind: "guide",
    measurement: "timing",
    entryHeading: "Office local save & PDF export",
    scopeLine:
      "5 runs on M4 Max · Office for Mac saved directly. Craft ran locally in Chrome and downloaded each file.",
    products: [
      products.excel,
      products.gridcraft,
      products.word,
      products.wordcraft,
      products.powerpoint,
      products.deckcraft,
    ],
    links: [
      {
        routePath: alternativesPath + "excel/",
        hash: "#performance",
        anchorText: "Excel",
      },
      {
        routePath: alternativesPath + "word/",
        hash: "#performance",
        anchorText: "Word",
      },
      {
        routePath: alternativesPath + "powerpoint/",
        hash: "#performance",
        anchorText: "PowerPoint",
      },
    ],
    sourceHref: evidenceHref(
      "/fieldwork/office/README.md#local-saves-and-exports",
    ),
    sourceAnchor: "Local trial logs",
  },
  {
    id: "sql-csv-export",
    category: "data",
    kind: "guide",
    measurement: "timing",
    entryHeading: "SQL client 20-row CSV export",
    scopeLine: "100,000 SQLite orders grouped to 20 rows · 3 timed saves on M5",
    products: [products.tableplus, products.datagrip, products.dbeaver],
    links: [
      {
        routePath: alternativesPath + "datagrip/",
        hash: "#performance",
        anchorText: "DataGrip guide",
      },
      {
        routePath: alternativesPath + "tableplus/",
        hash: "#performance",
        anchorText: "TablePlus guide",
      },
    ],
    sourceHref: evidenceHref("/fieldwork/sql/README.md"),
    sourceAnchor: "SQL fixtures",
  },
  {
    id: "diagrams-svg",
    category: "data",
    kind: "guide",
    measurement: "timing",
    entryHeading: "Diagram library SVG export",
    scopeLine:
      "127 shapes or 255 for the larger diagram · 12 runs in Chromium on M4 Max. Excalidraw reused the saved layout on repeat exports.",
    products: [products.mermaid, products.excalidraw],
    links: [
      {
        routePath: alternativesPath + "miro/",
        hash: "#performance",
        anchorText: "Miro guide",
      },
    ],
    sourceHref: evidenceUrl + "#diagram-benchmark",
    sourceAnchor: "Diagram data",
  },
];

const copy = {
  pageTitle: benchmarkIndex.title,
  leadHeading: "Can PhotoCraft handle Photoshop files?",
  leadSummary: `PhotoCraft opened all ${psdTotal} PSDs. Of ${psdComparable} comparable exports, ${psdExact} matched Photoshop pixel for pixel. In one file, a purple square turned red.`,
  leadCta: "Open Photoshop benchmark",
  clippingDetail: "Lower-left detail from the same PSD",
  psdLegendExact: "exact",
  compositorLegendOk: "decoded",
  directoryHeading: "Benchmark directory",
  filterCategoryGroup: "Filter benchmarks by category",
  filterScopeGroup: "Filter benchmarks by type",
  catAll: "All",
  catCreative: "Creative",
  catEditors: "Coding tools",
  catOffice: "Office",
  catData: "Data & diagrams",
  scopeAll: "All metrics",
  scopeStudy: "Dedicated study",
  scopeFidelity: "File fidelity",
  scopeTiming: "Task timing",
  showingPrefix: "Showing",
  showingOf: "of",
  showingUnit: "benchmarks",
  emptyResult: "No benchmarks match that filter combination.",
  resetFilters: "Show all",
  axisLowerFaster: "Median time · Lower is faster",
  axisLaunchWindow: "Median capture window to readable text · Lower is faster",
  axisFigMatch: "Median pixel match within 16/255 · Higher is closer",
  axisOfficePass:
    "Files that kept the checked content on export, edit and reopen",
  figmaFormatGroup: "Choose export format",
  officeTaskGroup: "Choose Office format test",
  diagramTaskGroup: "Choose diagram export task",
  figmaOnlineNote:
    "Figma used the space bar online. The local apps used a click. File detection also differed.",
  photoshopWorkflowNote:
    "Photoshop timed a desktop script through Save As. PhotoCraft included browser automation and the download. The PNG encoders also differed.",
  codingMedian: "Median time",
  codingFresh: "Fresh profile",
  codingRestart: "Restart",
  codingReload: "Pairing page reload",
  codingNote: `With both servers already running, median reload times differed by ${Math.abs(codingTools.tc.reload.firstContentfulPaintMs.median - codingTools.oc.reload.firstContentfulPaintMs.median)} ms.`,
  workflowMedian: "Median time for each workflow",
  saveKeypress: "Keyboard input · Median edit to file change",
  saveExtension: "Editor extension · Median edit to file change",
  figBucketsUnder1: "<1% diff",
  figBucketsMid: "1–5% diff",
  figBucketsOver5: ">5% diff",
  sqlNote:
    "All 12 exports matched SQLite reference values. DBeaver quoted headers.",
  officeNote:
    "A content pass does not guarantee the same layout. In two spot checks, the saved text still contained 東京, but the apps showed boxes.",
  psdDirectoryVisual: `Visual match (${psdComparable} comparable PNGs)`,
  psdDirectoryDecoder: "Compositor decoder only · no rendering",
  psdBuckets: `${psdWithin8} more within 8/255 · ${psdOver8} over 8/255 · ${psdExcluded} excluded (three 32-bit files and one size mismatch)`,
  methodHeading: "Methodology & open data",
  methodBody:
    "Each test links to its files and method. Compare times only when the task, controls and finish point match.",
  methodLink: "Browse all evidence, fixtures, and scripts",
  reportBlockHeading: reportTitle,
  reportBlockBody:
    "Looking for feature-by-feature coverage across all guides, UI screenshots, and community feedback?",
  reportBlockCta: "Read the full software report",
};

const categoryOptions: { id: CategoryId; textKey: keyof typeof copy }[] = [
  { id: "all", textKey: "catAll" },
  { id: "creative", textKey: "catCreative" },
  { id: "editors", textKey: "catEditors" },
  { id: "office", textKey: "catOffice" },
  { id: "data", textKey: "catData" },
];

const scopeOptions: { id: ScopeFilter; textKey: keyof typeof copy }[] = [
  { id: "all", textKey: "scopeAll" },
  { id: "study", textKey: "scopeStudy" },
  { id: "fidelity", textKey: "scopeFidelity" },
  { id: "timing", textKey: "scopeTiming" },
];

const tileTone: Record<PsdBucket, string> = {
  exact: "bg-emerald-500 light:bg-emerald-600",
  within8: "bg-amber-400 light:bg-amber-500",
  over8: "bg-rose-400 light:bg-rose-600",
  excluded: "bg-[color-mix(in_srgb,var(--b-text-primary)_18%,transparent)]",
};

const barTrack = "bg-[color-mix(in_srgb,var(--b-text-primary)_9%,transparent)]";
const pillBase =
  "cursor-pointer rounded-full border border-[var(--b-border-default)] px-3.5 py-1.5 text-xs sm:text-sm font-medium text-[var(--b-text-secondary)] transition-colors hover:text-[var(--b-text-primary)] aria-pressed:border-[var(--b-text-primary)] aria-pressed:bg-[var(--b-text-primary)] aria-pressed:text-[var(--b-bg-page)]";
const miniTab =
  "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium text-[var(--b-text-secondary)] transition-colors hover:text-[var(--b-text-primary)] aria-pressed:bg-[var(--b-text-primary)] aria-pressed:text-[var(--b-bg-page)]";

function ProductIcon({
  product,
  size = 20,
}: {
  product: ProductRef;
  size?: number;
}) {
  if (product.kind === "store") {
    return <AppIcon app={requireStoreApp(product.id)} size={size} />;
  }
  return (
    <img
      loading="lazy"
      decoding="async"
      src={`/store-preview/brands/${product.slug}.png`}
      width={size}
      height={size}
      alt=""
      className="shrink-0 rounded-[22%] object-contain"
      style={{ width: size, height: size }}
    />
  );
}

function SharedBars({
  rows,
  axisLine,
  noteLine,
  comparable = true,
}: {
  rows: BarDatum[];
  axisLine: string;
  noteLine?: string;
  comparable?: boolean;
}) {
  const max = Math.max(...rows.map((r) => r.value));
  return (
    <div className="min-w-0">
      <div className="mb-2.5 text-xs text-[var(--b-text-secondary)]">
        {axisLine}
      </div>
      <div className="space-y-2">
        {rows.map((row) => (
          <div
            key={row.product.display}
            className={`grid ${comparable ? "grid-cols-[minmax(6.75rem,8.75rem)_1fr_4.75rem]" : "grid-cols-[1fr_auto]"} items-center gap-2.5 text-sm tabular-nums`}
          >
            <span className="flex min-w-0 items-center gap-2">
              <ProductIcon product={row.product} size={18} />
              <span className="truncate text-xs sm:text-sm">
                {row.product.display}
              </span>
            </span>
            {comparable && (
              <div className={`h-2.5 overflow-hidden rounded-sm ${barTrack}`}>
                <div
                  className={`h-full rounded-sm ${row.tone}`}
                  style={{ width: `${(100 * row.value) / max}%` }}
                />
              </div>
            )}
            <span className="text-end text-xs font-medium whitespace-nowrap sm:text-sm">
              {row.displayValue}
            </span>
          </div>
        ))}
      </div>
      {noteLine && (
        <p className="mt-2.5 mb-0 text-xs leading-relaxed text-[var(--b-text-secondary)]">
          {noteLine}
        </p>
      )}
    </div>
  );
}

function RangeBars({
  rows,
  axisLine,
}: {
  rows: RangeDatum[];
  axisLine: string;
}) {
  const end = Math.ceil(Math.max(...rows.map((r) => r.high)) / 100) * 100;
  return (
    <div className="min-w-0">
      <div className="mb-2.5 text-xs text-[var(--b-text-secondary)]">
        {axisLine}
      </div>
      <div className="space-y-2">
        {rows.map((row) => (
          <div
            key={row.product.display}
            className="grid grid-cols-[minmax(6.75rem,8.75rem)_1fr_5.5rem] items-center gap-2.5 text-sm tabular-nums"
          >
            <span className="flex min-w-0 items-center gap-2">
              <ProductIcon product={row.product} size={18} />
              <span className="truncate text-xs sm:text-sm">
                {row.product.display}
              </span>
            </span>
            <div className={`relative h-2.5 rounded-sm ${barTrack}`}>
              <span
                aria-hidden="true"
                className={`absolute inset-y-0 rounded-sm ${row.tone}`}
                style={{
                  left: `${(100 * row.low) / end}%`,
                  width: `${Math.max(2, (100 * (row.high - row.low)) / end)}%`,
                }}
              />
            </div>
            <span className="text-end text-xs font-medium whitespace-nowrap sm:text-sm">
              {row.displayValue}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function FigFidelityChart() {
  const items = [
    {
      product: products.figcraft,
      match: figcraftMatch.match,
      buckets: figcraftBuckets,
    },
    {
      product: products.openpencil,
      match: openpencilMatch.match,
      buckets: openpencilBuckets,
    },
  ];
  const segmentTones = [
    "bg-emerald-500 light:bg-emerald-600",
    "bg-amber-400 light:bg-amber-500",
    "bg-rose-400 light:bg-rose-600",
  ];
  const bucketTexts = [
    copy.figBucketsUnder1,
    copy.figBucketsMid,
    copy.figBucketsOver5,
  ];
  return (
    <div className="min-w-0">
      <div className="mb-2.5 text-xs text-[var(--b-text-secondary)]">
        {copy.axisFigMatch}
      </div>
      <div className="space-y-3">
        {items.map(({ product, match, buckets }) => (
          <div key={product.display} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-sm tabular-nums">
              <span className="flex min-w-0 items-center gap-2">
                <ProductIcon product={product} size={18} />
                <span className="font-medium">{product.display}</span>
              </span>
              <span className="text-xs font-medium sm:text-sm">{match}</span>
            </div>
            <div
              aria-hidden="true"
              className="flex h-2.5 gap-0.5 overflow-hidden rounded-sm"
            >
              {buckets.map((count, idx) => (
                <span
                  key={bucketTexts[idx]}
                  className={segmentTones[idx]}
                  style={{ flex: count }}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--b-text-secondary)] tabular-nums">
              {buckets.map((count, idx) => (
                <span
                  key={bucketTexts[idx]}
                  className="inline-flex items-center gap-1.5"
                >
                  <span
                    aria-hidden="true"
                    className={`size-2 rounded-xs ${segmentTones[idx]}`}
                  />
                  <span className="text-[var(--b-text-primary)]">{count}</span>
                  <span>{bucketTexts[idx]}</span>
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const officeRows = officeCases
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => {
    const [file, , unedited, edited, reopened, , visual] = line.split(",");
    if (
      !file ||
      !unedited ||
      !edited ||
      !reopened ||
      typeof visual !== "string"
    )
      throw new Error("Incomplete Office case");
    return {
      file,
      passed: [unedited, edited, reopened].every((value) => value === "pass"),
      visual,
    };
  });

function OfficeFidelityChart() {
  const formats = [
    { format: "xlsx", product: products.gridcraft },
    { format: "docx", product: products.wordcraft },
    { format: "pptx", product: products.deckcraft },
  ];
  return (
    <div className="min-w-0">
      <div className="mb-2.5 text-xs text-[var(--b-text-secondary)]">
        {copy.axisOfficePass}
      </div>
      <div className="space-y-3">
        {formats.map(({ format, product }) => {
          const rows = officeRows.filter(({ file }) =>
            file.endsWith("." + format),
          );
          const passed = rows.filter((row) => row.passed).length;
          return (
            <div key={format} className="text-sm tabular-nums">
              <div className="flex items-center gap-2">
                <ProductIcon product={product} size={18} />
                <span>{product.display}</span>
                <span className="text-xs text-[var(--b-text-secondary)]">
                  {format.toUpperCase()}
                </span>
                <span className="ms-auto font-medium">
                  {passed}/{rows.length}
                </span>
              </div>
              {rows
                .filter((row) => row.visual)
                .map(({ file, visual }) => (
                  <p
                    key={file}
                    className="mt-1 mb-0 text-xs text-amber-400 light:text-amber-800"
                  >
                    {file} · {visual}
                  </p>
                ))}
            </div>
          );
        })}
      </div>
      <p className="mt-2.5 mb-0 text-xs leading-relaxed text-[var(--b-text-secondary)]">
        {copy.officeNote}
      </p>
    </div>
  );
}

function PsdCompactSummary() {
  return (
    <div className="min-w-0 space-y-3.5">
      <div>
        <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs">
          <span className="text-[var(--b-text-secondary)]">
            {copy.psdDirectoryVisual}
          </span>
          <span className="font-medium tabular-nums text-emerald-400 light:text-emerald-800">
            {psdExact}/{psdComparable} {copy.psdLegendExact}
          </span>
        </div>
        <div
          aria-hidden="true"
          className="flex h-3 gap-0.5 overflow-hidden rounded-sm"
        >
          {psdTiles.map((tile) => (
            <span
              key={tile.id}
              title={tile.detail}
              className={`flex-1 rounded-[1px] ${tileTone[tile.bucket]}`}
            />
          ))}
        </div>
        <p className="mt-1.5 mb-0 text-xs text-[var(--b-text-secondary)]">
          {copy.psdBuckets}
        </p>
      </div>
      <div>
        <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs">
          <span className="text-[var(--b-text-secondary)]">
            {copy.psdDirectoryDecoder}
          </span>
          <span className="font-medium tabular-nums text-sky-400 light:text-sky-800">
            {compositorPsd.ok}/{compositorPsd.files} {copy.compositorLegendOk}
          </span>
        </div>
        <div
          aria-hidden="true"
          className="flex h-3 gap-0.5 overflow-hidden rounded-sm"
        >
          {compositorTiles.map((tile) => (
            <span
              key={tile.id}
              title={tile.detail}
              className={`flex-1 rounded-[1px] ${
                tile.ok
                  ? "bg-sky-400 light:bg-sky-600"
                  : "bg-rose-400/75 light:bg-rose-600/75"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function CodingToolsTable() {
  const { oc, tc } = codingTools;
  const rows = [
    { label: copy.codingFresh, oc: oc.fresh.entryMs, tc: tc.fresh.entryMs },
    {
      label: copy.codingRestart,
      oc: oc.restart.entryMs,
      tc: tc.restart.entryMs,
    },
    {
      label: copy.codingReload,
      oc: oc.reload.firstContentfulPaintMs,
      tc: tc.reload.firstContentfulPaintMs,
    },
  ];
  return (
    <div>
      <table className="w-full text-end text-xs sm:text-sm tabular-nums">
        <thead>
          <tr>
            <th scope="col" className="text-start font-medium">
              {copy.codingMedian}
            </th>
            <th scope="col" className="font-medium">
              {products.opencode.display}
            </th>
            <th scope="col" className="font-medium">
              {products.t3.display}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, oc, tc }) => (
            <tr
              key={label}
              className="border-b border-[var(--b-border-subtle)]"
            >
              <th
                scope="row"
                className="py-2 text-start font-normal text-[var(--b-text-secondary)]"
              >
                {label}
              </th>
              <td className="ps-2 whitespace-nowrap">{oc.median} ms</td>
              <td className="ps-2 whitespace-nowrap">{tc.median} ms</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2.5 mb-0 text-xs leading-relaxed text-[var(--b-text-secondary)]">
        {copy.codingNote}
      </p>
    </div>
  );
}

function BenchmarkVisual({
  entryId,
  figmaFormat,
  setFigmaFormat,
  officeTask,
  setOfficeTask,
  diagramTask,
  setDiagramTask,
}: {
  entryId: string;
  figmaFormat: FigmaFormat;
  setFigmaFormat: (f: FigmaFormat) => void;
  officeTask: OfficeTaskKey;
  setOfficeTask: (k: OfficeTaskKey) => void;
  diagramTask: number;
  setDiagramTask: (id: number) => void;
}) {
  if (entryId === "photoshop-psd") return <PsdCompactSummary />;

  if (entryId === "photoshop-workflow") {
    return (
      <SharedBars
        rows={psdWorkflowRows}
        comparable={false}
        axisLine={copy.workflowMedian}
        noteLine={copy.photoshopWorkflowNote}
      />
    );
  }

  if (entryId === "figma-fidelity") return <FigFidelityChart />;

  if (entryId === "figma-exports") {
    return (
      <div className="min-w-0 space-y-3">
        <div
          role="group"
          aria-label={copy.figmaFormatGroup}
          className="inline-flex flex-wrap gap-1 rounded-lg border border-[var(--b-border-default)] p-0.5"
        >
          {figmaExportFormats.map((fmt) => (
            <button
              key={fmt}
              type="button"
              aria-pressed={figmaFormat === fmt}
              onClick={() => setFigmaFormat(fmt)}
              className={miniTab}
            >
              {fmt}
            </button>
          ))}
        </div>
        <SharedBars
          rows={figmaFormatBars(figmaFormat)}
          comparable={false}
          axisLine={`${figmaFormat} · ${copy.workflowMedian}`}
          noteLine={copy.figmaOnlineNote}
        />
      </div>
    );
  }

  if (entryId === "coding-tools") return <CodingToolsTable />;

  if (entryId === "editors-open") {
    return (
      <RangeBars rows={editorLaunchRows} axisLine={copy.axisLaunchWindow} />
    );
  }

  if (entryId === "editors-save") {
    const extension = (row: BarDatum) =>
      row.product === products.vscode || row.product === products.vscodeOss;
    return (
      <div className="space-y-4">
        <SharedBars
          rows={editorSaveRows.filter((row) => !extension(row))}
          axisLine={copy.saveKeypress}
        />
        <SharedBars
          rows={editorSaveRows.filter(extension)}
          axisLine={copy.saveExtension}
        />
      </div>
    );
  }

  if (entryId === "office-fidelity") return <OfficeFidelityChart />;

  if (entryId === "office-local-timing") {
    const entry = localOffice[officeTask];
    return (
      <div className="min-w-0 space-y-3">
        <div
          role="group"
          aria-label={copy.officeTaskGroup}
          className="inline-flex flex-wrap gap-1 rounded-lg border border-[var(--b-border-default)] p-0.5"
        >
          {officeLocalTasks.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={officeTask === key}
              onClick={() => setOfficeTask(key)}
              className={miniTab}
            >
              {officeLocalMeta[key].tabText}
            </button>
          ))}
        </div>
        <SharedBars
          rows={officeLocalBars(officeTask)}
          comparable={false}
          axisLine={`${entry.task} · ${copy.workflowMedian}`}
          noteLine={entry.scope}
        />
      </div>
    );
  }

  if (entryId === "sql-csv-export") {
    return (
      <SharedBars
        rows={sqlCsvRows}
        axisLine={copy.axisLowerFaster}
        noteLine={copy.sqlNote}
      />
    );
  }

  if (entryId === "diagrams-svg") {
    const selected = diagramActions.at(diagramTask);
    if (!selected) throw new Error("Missing diagram task");
    const rows: BarDatum[] = selected.values.map((value, index) => ({
      product: index === 0 ? products.mermaid : products.excalidraw,
      value,
      displayValue: formatMs(value),
      tone:
        index === 0
          ? "bg-sky-400 light:bg-sky-600"
          : "bg-violet-400 light:bg-violet-600",
    }));
    return (
      <div className="min-w-0 space-y-3">
        <div
          role="group"
          aria-label={copy.diagramTaskGroup}
          className="inline-flex flex-wrap gap-1 rounded-lg border border-[var(--b-border-default)] p-0.5"
        >
          {diagramTasks.map((name, index) => (
            <button
              key={name}
              type="button"
              aria-pressed={diagramTask === index}
              onClick={() => setDiagramTask(index)}
              className={miniTab}
            >
              {name}
            </button>
          ))}
        </div>
        <SharedBars
          rows={rows}
          axisLine={selected.task + " · " + copy.axisLowerFaster}
        />
      </div>
    );
  }

  return null;
}

export function StoreBenchmarks() {
  const path = useStorePath();
  const [category, setCategory] = useState<CategoryId>("all");
  const [scope, setScope] = useState<ScopeFilter>("all");
  const [figmaFormat, setFigmaFormat] = useState<FigmaFormat>("SVG");
  const [officeTask, setOfficeTask] = useState<OfficeTaskKey>("excel");
  const [diagramTask, setDiagramTask] = useState(0);

  const filtered = directoryEntries.filter((entry) => {
    if (category !== "all" && entry.category !== category) return false;
    if (scope === "study" && entry.kind !== "study") return false;
    if (scope === "fidelity" && entry.measurement !== "fidelity") return false;
    if (scope === "timing" && entry.measurement !== "timing") return false;
    return true;
  });

  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges" className="overflow-clip!">
        <GridInner className="flex flex-col gap-12 px-[var(--b-hero-px)] py-10 md:gap-16 md:py-12">
          <header className="flex flex-wrap items-baseline justify-between gap-3">
            <h1 className="m-0 text-balance text-[clamp(2.25rem,4.6vw,4.25rem)] font-medium leading-[1.03] tracking-[-0.045em]">
              {copy.pageTitle}
            </h1>
            <DataDate section="performance" />
          </header>

          <section
            aria-labelledby="featured-photoshop-study"
            className="grid items-center gap-6 border-t border-[var(--b-border-default)] pt-8 lg:grid-cols-2 lg:gap-12"
          >
            <div>
              <h2
                id="featured-photoshop-study"
                className="m-0 max-w-[22ch] text-balance text-2xl font-medium tracking-tight sm:text-4xl"
              >
                {copy.leadHeading}
              </h2>
              <p className="mt-3 mb-5 max-w-[48ch] text-base leading-relaxed text-[var(--b-text-secondary)]">
                {copy.leadSummary}
              </p>
              <Link
                to={path(photoshopStudyPath)}
                className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[var(--b-text-primary)] px-4 py-2 text-sm font-medium !text-[var(--b-bg-page)] !no-underline transition-opacity hover:opacity-85"
              >
                {copy.leadCta}
                <IconArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <figure className="m-0">
              <div className="grid grid-cols-2 gap-3 sm:gap-5">
                {[
                  {
                    product: products.photoshop,
                    image: "adobe",
                    color: "purple",
                  },
                  { product: products.photocraft, image: "web", color: "red" },
                ].map(({ product, image, color }) => (
                  <div key={image}>
                    <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                      <ProductIcon product={product} size={20} />
                      {product.display}
                    </div>
                    <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-[var(--b-border-subtle)]">
                      <img
                        loading="lazy"
                        decoding="async"
                        width={512}
                        height={512}
                        src={`/store-preview/samples/psd/blend-and-clipping-${image}.png`}
                        alt={`The overlap is ${color} in ${product.display}`}
                        className="absolute bottom-0 left-0 h-auto w-[200%] max-w-none"
                      />
                    </div>
                  </div>
                ))}
              </div>
              <figcaption className="mt-2 text-xs text-[var(--b-text-secondary)]">
                {copy.clippingDetail}
              </figcaption>
            </figure>
          </section>

          <section aria-labelledby="benchmark-directory-heading">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2
                  id="benchmark-directory-heading"
                  className="m-0 text-2xl font-medium tracking-tight sm:text-3xl"
                >
                  {copy.directoryHeading}
                </h2>
              </div>
              <span
                aria-live="polite"
                className="font-mono text-xs text-[var(--b-text-secondary)] tabular-nums"
              >
                {copy.showingPrefix} {filtered.length} {copy.showingOf}{" "}
                {directoryEntries.length} {copy.showingUnit}
              </span>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pb-6">
              <div
                role="group"
                aria-label={copy.filterCategoryGroup}
                className="flex flex-wrap gap-1.5"
              >
                {categoryOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={category === opt.id}
                    onClick={() => setCategory(opt.id)}
                    className={pillBase}
                  >
                    {copy[opt.textKey]}
                  </button>
                ))}
              </div>
              <div
                role="group"
                aria-label={copy.filterScopeGroup}
                className="flex flex-wrap gap-1.5"
              >
                {scopeOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={scope === opt.id}
                    onClick={() => setScope(opt.id)}
                    className={pillBase}
                  >
                    {copy[opt.textKey]}
                  </button>
                ))}
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="border-t border-[var(--b-border-default)] py-10 text-sm text-[var(--b-text-secondary)]">
                <span>{copy.emptyResult}</span>{" "}
                <button
                  type="button"
                  onClick={() => {
                    setCategory("all");
                    setScope("all");
                  }}
                  className="cursor-pointer text-[var(--b-text-primary)] underline underline-offset-4"
                >
                  {copy.resetFilters}
                </button>
              </div>
            ) : (
              <div>
                {filtered.map((entry) => (
                  <article
                    key={entry.id}
                    className="grid min-w-0 gap-5 border-t border-[var(--b-border-default)] py-6 lg:grid-cols-[minmax(0,21rem)_minmax(0,1fr)] lg:gap-10"
                  >
                    <div className="flex min-w-0 flex-col gap-3">
                      <h3 className="m-0 text-lg font-medium tracking-tight sm:text-xl">
                        {entry.entryHeading}
                      </h3>

                      <div className="flex flex-wrap items-center gap-2">
                        {entry.products.map((product) => (
                          <span
                            key={product.display}
                            className="inline-flex items-center gap-1.5 text-xs text-[var(--b-text-secondary)]"
                          >
                            <ProductIcon product={product} size={16} />
                            <span>{product.display}</span>
                          </span>
                        ))}
                      </div>

                      <p className="m-0 text-xs leading-relaxed text-[var(--b-text-secondary)] sm:text-sm">
                        {entry.scopeLine}
                      </p>

                      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs sm:text-sm">
                        {entry.links.map((item) => (
                          <a
                            key={item.routePath + (item.hash ?? "")}
                            href={path(item.routePath) + (item.hash ?? "")}
                            className="inline-flex items-center gap-1 font-medium underline underline-offset-4"
                          >
                            {item.anchorText}
                            <IconArrowRight size={14} aria-hidden="true" />
                          </a>
                        ))}
                        <a
                          href={entry.sourceHref}
                          className="inline-flex items-center gap-1 text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)]"
                        >
                          {entry.sourceAnchor}
                          <IconArrowUpRight size={14} aria-hidden="true" />
                        </a>
                      </div>
                    </div>

                    <div className="min-w-0 lg:pt-1">
                      <BenchmarkVisual
                        entryId={entry.id}
                        figmaFormat={figmaFormat}
                        setFigmaFormat={setFigmaFormat}
                        officeTask={officeTask}
                        setOfficeTask={setOfficeTask}
                        diagramTask={diagramTask}
                        setDiagramTask={setDiagramTask}
                      />
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section
            aria-labelledby="benchmarks-methodology-heading"
            className="grid gap-8 border-t border-[var(--b-border-default)] pt-8 md:grid-cols-2 md:gap-12"
          >
            <div>
              <h2
                id="benchmarks-methodology-heading"
                className="m-0 text-xl font-medium tracking-tight"
              >
                {copy.methodHeading}
              </h2>
              <p className="mt-3 mb-4 text-sm leading-relaxed text-[var(--b-text-secondary)]">
                {copy.methodBody}
              </p>
              <a
                href={evidenceUrl}
                className="inline-flex items-center gap-1.5 text-sm font-medium underline underline-offset-4"
              >
                <IconBrandGithub size={16} aria-hidden="true" />
                {copy.methodLink}
                <IconArrowUpRight size={14} aria-hidden="true" />
              </a>
            </div>

            <div className="border-t border-[var(--b-border-subtle)] pt-6 md:border-s md:border-t-0 md:ps-10 md:pt-0">
              <h2 className="m-0 text-xl font-medium tracking-tight">
                {copy.reportBlockHeading}
              </h2>
              <p className="mt-3 mb-4 text-sm leading-relaxed text-[var(--b-text-secondary)]">
                {copy.reportBlockBody}
              </p>
              <Link
                to={path(reportPath)}
                className="inline-flex items-center gap-1.5 text-sm font-medium underline underline-offset-4"
              >
                {copy.reportBlockCta}
                <IconArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </section>
        </GridInner>
      </PageSection>
      <StoreDisclaimer />
    </div>
  );
}
