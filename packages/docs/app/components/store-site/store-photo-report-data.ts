import photoRun from "../../../scripts/store-evidence/photocraft/results.json";
import { groupReport } from "./store-group-report-data";
// Support can be verified from first-party references. Hands-on checks are identified separately.
const adobe = "https://helpx.adobe.com/photoshop/desktop/";
const pinned =
  "https://github.com/storytold/photocraft/blob/3d66f4ef4448acd3ff969884df052d4b8cacf2f7";
const photo = pinned + "/README.md";
const psd =
  adobe +
  "save-and-export/export-files-to-different-formats/photoshop-file-formats-overview.html";
const adjustments =
  adobe +
  "create-manage-layers/create-layer-compositions/non-destructive-editing-techniques.html";
const fc =
  "https://github.com/storytold/figcraft/blob/7caa0f2a188a0ce83e7d50562dfff50d81705d20";
const fig = fc + "/README.md";
const figma = "https://help.figma.com/hc/en-us/articles/";
const sharing = figma + "360040531773-Share-files-and-prototypes";
const libraries = figma + "360025508373-Publish-a-library";
const formats = fc + "/docs/file-format-parity.md";
const samples = "/store-preview/samples/";
export const labels = {
  verified: "Verified",
  partial: "Partial",
  missing: "Unavailable",
  unknown: "Unverified",
  mod: "With mod",
} as const;
export type Status = keyof typeof labels;
type Feature = readonly [
  id: string,
  name: string,
  left: Status,
  right: "verified" | "partial" | "unknown" | "missing",
  note: string,
  leftSource: string,
  rightSource: string,
  modName?: string,
];
export type Report = {
  app: string;
  original: string;

  rows: readonly Feature[];
};
export const featureIntros: Partial<Record<string, string>> = {
  photoshop:
    "Both editors have masks, curves and editable filters. For a layered PSD, getting the file open is only the first step. Will the next person still be able to edit it?",
  figma:
    "Both editors support components and interactive prototypes. A checkmark for shared libraries can mean different things, though. FigCraft lets you manage the files yourself, while Figma can host them for the team.",
};
export const reportCopy = {
  heading: "Feature comparison", // i18n-ignore: English editorial edition only.
  date: "December 19, 2026",
  permalink: "Link to this feature",
  guidance: "Select a feature for details and sources.",
};
const reports: Partial<Record<string, Report>> = {
  photoshop: {
    app: "PhotoCraft",
    original: "Photoshop",
    rows: [
      [
        "open-psd",
        "Open a layered PSD",
        "verified",
        "verified",
        "The Riviera poster opened with separate layers in a modified build of PhotoCraft 0.24.6. Its lettering is made of pixels, so you can’t retype it.",
        samples + "riviera.psd",
        psd,
      ],
      [
        "masks",
        "Layer masks",
        "verified",
        "verified",
        "Both editors let you hide part of a layer without erasing it.",
        photo + "#L119-L125",
        adobe + "create-masks/layer-masks/edit-and-refine-layer-masks.html",
      ],
      [
        "curves",
        "Curves adjustment layers",
        "verified",
        "verified",
        "Reopen the curve to change the contrast without altering the original pixels.",
        photo + "#L103-L105",
        adobe +
          "adjust-color/color-corrections/apply-color-adjustments-with-adjustments-panel.html",
      ],
      [
        "smart-filters",
        "Editable filters",
        "verified",
        "verified",
        "In both editors, filters applied to a Smart Object can be adjusted later.",
        photo,
        adjustments,
      ],
      [
        "history",
        "Compare edits",
        "verified",
        "verified",
        "Toggle Last State switches between edits in PhotoCraft. Photoshop lets you revisit snapshots in the History panel.",
        photo + "#L167",
        adobe +
          "get-started/set-up-toolbars-panels/history-panel-overview.html",
      ],
      [
        "divider",
        "Before and after slider",
        "mod",
        "unknown",
        "History wipe adds a movable divider to PhotoCraft. We couldn’t confirm a matching slider in Photoshop’s History panel.",
        "/apps/?tab=mods&mod=photocraft-history-wipe",
        adobe +
          "get-started/set-up-toolbars-panels/history-panel-overview.html",
        "History wipe",
      ],
      [
        "psd-handoff",
        "Text and masks in saved PSDs",
        "unknown",
        "verified",
        "Opening a PSD is only half the job. We haven’t confirmed that Photoshop can still edit both after PhotoCraft saves the file.",
        pinned + "/docs/file-format-parity.md",
        psd,
      ],
      [
        "actions",
        "Photoshop actions",
        "partial",
        "verified",
        "An action can load in PhotoCraft but stop at an unsupported step. The editor names the step so you can replace it.",
        pinned + "/docs/atn.md#L10-L14",
        adobe +
          "automate-tasks/process-a-batch-of-files/batch-process-files.html",
      ],
      [
        "plugins",
        "Photoshop UXP panels",
        "missing",
        "verified",
        "PhotoCraft has its own plug-in format. Photoshop panels won’t load there.",
        pinned + "/docs/gaps.md",
        adobe + "app-integrations/install-and-manage-marketplace-plugins.html",
      ],
    ],
  },
  figma: {
    app: "FigCraft",
    original: "Figma",
    rows: [
      [
        "shapes",
        "Rectangles and ellipses",
        "verified",
        "verified",
        "We drew both shapes and could undo each one separately with Classic UI enabled.",
        fig,
        figma + "360040450133-Shape-tools",
      ],
      [
        "layout",
        "Auto layout",
        "verified",
        "verified",
        "Set spacing and padding once so a frame can adapt when its contents change.",
        fig,
        figma + "360040451373-Guide-to-auto-layout-in-Figma",
      ],
      [
        "components",
        "Reusable components",
        "verified",
        "verified",
        "Build a button once and reuse instances throughout your design.",
        fig,
        figma + "39723547036055-Components-collection-Library-fundamentals",
      ],
      [
        "libraries",
        "Shared libraries",
        "verified",
        "verified",
        "FigCraft can link a local library file or use your own server. Figma hosts shared libraries on eligible plans.",
        fc + "/docs/components-parity.md#libraries",
        libraries,
      ],
      [
        "prototypes",
        "Interactive prototypes",
        "verified",
        "verified",
        "FigCraft can export a standalone HTML prototype. Figma lets you share a link that follows your latest changes.",
        fig,
        sharing,
      ],
      [
        "collaboration",
        "Live collaboration",
        "partial",
        "verified",
        "FigCraft’s live sessions are in preview and need a local network or a server. Figma hosts the shared file.",
        fig,
        sharing,
      ],
      [
        "inspection",
        "Developer inspection",
        "verified",
        "verified",
        "Both expose spacing and component properties. Figma’s Dev Mode access depends on the seat and plan.",
        fig,
        figma + "15023124644247-Guide-to-Dev-Mode-in-Figma",
      ],
      [
        "pdf",
        "Multipage PDF export",
        "verified",
        "verified",
        "Each frame in the Fieldwork design became a separate page in a single PDF.",
        samples + "fieldwork-original.pdf",
        figma + "13402894554519-Export-formats-and-settings-for-static-designs",
      ],
      [
        "fig",
        "Edit and save .fig files",
        "partial",
        "verified",
        "FigCraft can open a local Figma file, but exporting back to .fig is experimental. Keep the original.",
        formats,
        figma + "360040028114-Export-static-designs-from-Figma",
      ],
      [
        "text-expansion",
        "Preview longer translations",
        "mod",
        "unknown",
        "Stress test text makes a temporary copy with longer labels so you can spot clipping before translation. We haven’t verified an equivalent Figma workflow.",
        "/apps/mods/figcraft-stress-test-text/",
        "",
        "Stress test text",
      ],
    ],
  },
};
export type FeatureGrid = {
  apps: string[];
  rows: {
    id: string;
    name: string;
    values: Status[];
    note: string;
    sources: string[];
    mod?: string;
    tested?: number[];
  }[];
};
export function featureReport(slug: string): FeatureGrid | undefined {
  const pair = reports[slug];
  if (!pair) return groupReport(slug);
  return {
    apps: [pair.app, pair.original],
    rows: pair.rows.map(([id, name, left, right, note, a, b, mod]) => ({
      id,
      name,
      values: [left, right],
      note,
      sources: [a, b],
      mod,
      tested: (slug === "figma" ? ["shapes", "pdf"] : ["open-psd"]).includes(id)
        ? [0]
        : [],
    })),
  };
}
export const evidenceUrl =
  "https://github.com/BuilderIO/agent-native/blob/49550efbe3459018a2ef32a9d33c5701c7f92f17/packages/docs/scripts/store-evidence/README.md";
export const photoTiming = `PhotoCraft took ${photoRun.medianMs.toFixed(1)} ms to select the first layer after we chose the five-layer Riviera PSD. That’s the median of seven runs in Chromium on an Apple M4 Max, with the file in memory. We haven’t timed Photoshop.`;
export const photoMethod = evidenceUrl.replace(
  "/README.md",
  "/photocraft/README.md",
);
export const evidenceNote =
  "Checks indicate support confirmed in testing or from project and extension sources. Expand a row for evidence and limitations.";
export function featureReportMarkdown(slug: string) {
  const report = featureReport(slug);
  if (!report) return [];
  return [
    "## " + reportCopy.heading,
    "",
    ...(featureIntros[slug] ? [featureIntros[slug], ""] : []),
    ...(slug === "photoshop"
      ? [photoTiming, "[Timing method](" + photoMethod + ")", ""]
      : []),
    evidenceNote,
    "",
    "[How we verify features](" + evidenceUrl + "#feature-checks)",
    "",
    ...report.rows.flatMap(({ name, values, note, sources, mod, tested }) => [
      "### " + name,
      "",
      ...report.apps.map((app, i) => {
        const status = values[i]!;
        const text =
          app +
          " · " +
          (status === "mod" ? mod : labels[status]) +
          (tested?.includes(i) ? " (hands-on)" : "");
        return (
          "- " + (sources[i] ? "[" + text + "](" + sources[i] + ")" : text)
        );
      }),
      "",
      note,
      "",
    ]),
    reportCopy.date,
    "",
  ];
}
