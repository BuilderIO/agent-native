import { groupReport } from "./store-group-report-data";
// English editorial edition. Only repeatable hands-on evidence earns "verified".
// The reference product is assessed against its own documentation.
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
  documented: "Documented",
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
  right: "documented" | "partial" | "unknown" | "missing",
  note: string,
  leftSource: string,
  rightSource: string,
  modName?: string,
];
export type Report = {
  app: string;
  original: string;
  basis: string;
  rows: readonly Feature[];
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
    basis:
      "Checks mark hands-on results. The book marks published guidance, including what Adobe documents for Photoshop.",
    rows: [
      [
        "open-psd",
        "Open a layered PSD",
        "verified",
        "documented",
        "The Riviera poster opened with separate layers in a modified build of PhotoCraft 0.24.6. Its lettering is made of pixels, so you can’t retype it.",
        samples + "riviera.psd",
        psd,
      ],
      [
        "masks",
        "Layer masks",
        "documented",
        "documented",
        "Both editors let you hide part of a layer without erasing it.",
        photo + "#L119-L125",
        adobe + "create-masks/layer-masks/edit-and-refine-layer-masks.html",
      ],
      [
        "curves",
        "Curves adjustment layers",
        "documented",
        "documented",
        "Reopen the curve to change the contrast without altering the original pixels.",
        photo + "#L103-L105",
        adobe +
          "adjust-color/color-corrections/apply-color-adjustments-with-adjustments-panel.html",
      ],
      [
        "smart-filters",
        "Editable filters",
        "documented",
        "documented",
        "In both editors, filters applied to a Smart Object can be adjusted later.",
        photo,
        adjustments,
      ],
      [
        "history",
        "Compare edits",
        "documented",
        "documented",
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
        "documented",
        "Opening a PSD is only half the job. We haven’t confirmed that Photoshop can still edit both after PhotoCraft saves the file.",
        pinned + "/docs/file-format-parity.md",
        psd,
      ],
      [
        "actions",
        "Photoshop actions",
        "partial",
        "documented",
        "An action can load in PhotoCraft but stop at an unsupported step. The editor names the step so you can replace it.",
        pinned + "/docs/atn.md#L10-L14",
        adobe +
          "automate-tasks/process-a-batch-of-files/batch-process-files.html",
      ],
      [
        "plugins",
        "Photoshop UXP panels",
        "missing",
        "documented",
        "PhotoCraft has its own plug-in format. Photoshop panels won’t load there.",
        pinned + "/docs/gaps.md",
        adobe + "app-integrations/install-and-manage-marketplace-plugins.html",
      ],
    ],
  },
  figma: {
    app: "FigCraft",
    original: "Figma",
    basis:
      "Checks mark hands-on results. The book means we relied on the product’s documentation.",
    rows: [
      [
        "shapes",
        "Rectangles and ellipses",
        "verified",
        "documented",
        "We drew both shapes and could undo each one separately with Classic UI enabled.",
        fig,
        figma + "360040450133-Shape-tools",
      ],
      [
        "layout",
        "Auto layout",
        "documented",
        "documented",
        "Set spacing and padding once so a frame can adapt when its contents change.",
        fig,
        figma + "360040451373-Guide-to-auto-layout-in-Figma",
      ],
      [
        "components",
        "Reusable components",
        "documented",
        "documented",
        "Build a button once and reuse instances throughout your design.",
        fig,
        figma + "39723547036055-Components-collection-Library-fundamentals",
      ],
      [
        "libraries",
        "Shared libraries",
        "documented",
        "documented",
        "FigCraft can link a local library file or use your own server. Figma hosts shared libraries on eligible plans.",
        fc + "/docs/components-parity.md#libraries",
        libraries,
      ],
      [
        "prototypes",
        "Interactive prototypes",
        "documented",
        "documented",
        "FigCraft can export a standalone HTML prototype. Figma lets you share a link that follows your latest changes.",
        fig,
        sharing,
      ],
      [
        "collaboration",
        "Live collaboration",
        "partial",
        "documented",
        "FigCraft’s live sessions are in preview and need a local network or a server. Figma hosts the shared file.",
        fig,
        sharing,
      ],
      [
        "inspection",
        "Developer inspection",
        "documented",
        "documented",
        "Both expose spacing and component properties. Figma’s Dev Mode access depends on the seat and plan.",
        fig,
        figma + "15023124644247-Guide-to-Dev-Mode-in-Figma",
      ],
      [
        "pdf",
        "Multipage PDF export",
        "verified",
        "documented",
        "Each frame in the Fieldwork design became a separate page in a single PDF.",
        samples + "fieldwork-original.pdf",
        figma + "13402894554519-Export-formats-and-settings-for-static-designs",
      ],
      [
        "fig",
        "Edit and save .fig files",
        "partial",
        "documented",
        "FigCraft can open a local Figma file, but exporting back to .fig is experimental. Keep the original.",
        formats,
        figma + "360040028114-Export-static-designs-from-Figma",
      ],
      [
        "toolbar",
        "Top toolbar",
        "mod",
        "unknown",
        "Classic UI moves the FigCraft toolbar above the canvas on wide screens. Figma’s current toolbar sits at the bottom.",
        "/apps/mods/figcraft-classic-tools/",
        figma + "360041064174-Access-design-tools-from-the-toolbar",
        "Classic UI",
      ],
    ],
  },
};
export function featureReport(slug: string) {
  return reports[slug];
}
export function featureReportMarkdown(slug: string) {
  const report = featureReport(slug);
  const guide = groupReport(slug);
  if (guide)
    return [
      "## Where they differ",
      "",
      reportCopy.date,
      "",
      ...guide.rows.flatMap(({ name, values, note, sources }) => [
        "### " + name,
        "",
        ...guide.apps.map(
          (app, i) =>
            "- " +
            app +
            " · " +
            (sources[i]
              ? "[" + values[i] + "](" + sources[i] + ")"
              : values[i]),
        ),
        "",
        note,
        "",
      ]),
    ];
  if (!report) return [];
  return [
    "## " + reportCopy.heading,
    "",
    reportCopy.date,
    "",
    report.basis,
    "",
    ...report.rows.flatMap(
      ([, name, left, right, note, leftUrl, rightUrl, mod]) => [
        "### " + name,
        "",
        "[" +
          report.app +
          " · " +
          labels[left] +
          (mod ? " · " + mod : "") +
          "](" +
          leftUrl +
          ") · [" +
          report.original +
          " · " +
          labels[right] +
          "](" +
          rightUrl +
          ")",
        "",
        note,
        "",
      ],
    ),
  ];
}
