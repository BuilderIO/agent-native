import { guideData, sharedEntry } from "./guides/comparisons";
import { dataDate } from "./store-data-date";
import { groupReport } from "./store-group-report-data";
import { relatedFeatures } from "./store-related-features";
// Support can be verified from first-party references. Hands-on checks are identified separately.
export const evidenceUrl =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/README.md";
const photoEditing = evidenceUrl.replace(
  "/README.md",
  "/photocraft/editing/README.md",
);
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
const storeEditions = evidenceUrl.replace(
  "/README.md",
  "/figcraft/editing/README.md#store-editions",
);
const fig = fc + "/README.md";
const figma = "https://help.figma.com/hc/en-us/articles/";
const sharing = figma + "360040531773-Share-files-and-prototypes";
const libraries = figma + "360025508373-Publish-a-library";
const formats = fc + "/docs/file-format-parity.md";
const samples = "/store-preview/samples/";
export const labels = {
  verified: "Supported",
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
const featureIntros: Partial<Record<string, string>> = {
  photoshop:
    "All three editors let you **blend layers, paint masks and adjust contrast**. The bigger differences show up on the next revision. PhotoCraft can send editable text back to Photoshop, while Compositor turns it into pixels and leaves adjustment layers out of the PSD. If you process a shoot with **Photoshop actions and plug-ins**, check those first. PhotoCraft can run some actions, but it can’t load your Photoshop plug-ins.",
  figma:
    "All three editors let you **reuse components**. For a clickable prototype you can send offline, choose FigCraft. For **live editing and a hosted team library**, choose Figma. The FigCraft and OpenPencil columns cover the Store editions.",
  miro: "For **live workshops**, Miro has the widest range of tools. Excalidraw is a good fit for **sketching together**, while Mermaid keeps **diagrams editable as text**.",
  "vs-code":
    "Every editor here has **Git tools and a terminal**. The bigger differences are in **extensions, debugging and remote work**. Check the tools you rely on before moving a project.",
};
export const reportCopy = {
  heading: "Feature comparison", // i18n-ignore: English editorial edition only.
  date: dataDate("features"),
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
        "Layers can remain editable even when effects look different, especially patterns and color adjustments.",
        samples + "riviera.psd",
        psd,
      ],
      [
        "masks",
        "Layer masks",
        "verified",
        "verified",
        "Masks let you hide part of a layer without erasing it. In a saved PhotoCraft project you can keep refining the mask while the original image stays intact.",
        photo + "#L119-L125",
        adobe + "create-masks/layer-masks/edit-and-refine-layer-masks.html",
      ],
      [
        "curves",
        "Curves adjustment layers",
        "verified",
        "verified",
        "A Curves adjustment we added in PhotoCraft’s web version stayed separate from the image in both editors. We haven’t checked how precisely a custom curve carries over.",
        photo + "#L103-L105",
        adobe +
          "adjust-color/color-corrections/apply-color-adjustments-with-adjustments-panel.html",
      ],
      [
        "smart-filters",
        "Editable filters",
        "verified",
        "verified",
        "Gaussian Blur stayed adjustable in PhotoCraft. Photoshop recognized the Smart Filter with the same radius.",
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
        "verified",
        "In Photoshop, choose View > Quick Compare and drag the divider to see what changed since you opened the image. PhotoCraft’s History wipe mod lets you pick an earlier edit.",
        "/apps/?tab=mods&mod=photocraft-history-wipe",
        adobe +
          "get-started/learn-the-basics/compare-edits-with-quick-compare.html",
        "History wipe",
      ],
      [
        "psd-handoff",
        "Text and masks in saved PSDs",
        "partial",
        "verified",
        "Text we added in PhotoCraft’s web version stayed editable in Photoshop, even after replacing a missing font. Blank masks stayed linked and enabled. We haven’t checked whether fine painted edges survive a PSD handoff.",
        photoEditing,
        photoEditing + "#photoshop-handoff",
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
        "In FigCraft, widening a button moved its neighbor and grew the frame, even after we reopened the file.",
        fig,
        figma + "360040451373-Guide-to-auto-layout-in-Figma",
      ],
      [
        "components",
        "Reusable components",
        "verified",
        "verified",
        "When we changed a button in FigCraft, copies followed the new style. A copy with custom text and color kept both changes after reopening.",
        fig,
        figma + "39723547036055-Components-collection-Library-fundamentals",
      ],
      [
        "libraries",
        "Shared libraries",
        "missing",
        "verified",
        "Store FigCraft can’t link a local library or connect to a library server. Figma hosts team libraries on eligible plans.",
        storeEditions,
        libraries,
      ],
      [
        "prototypes",
        "Interactive prototypes",
        "verified",
        "verified",
        "FigCraft’s offline HTML export keeps links between screens but drops overlays and transitions. Figma’s prototype link follows your latest changes.",
        fc + "/docs/prototyping-parity.md?plain=1#L108",
        sharing,
      ],
      [
        "collaboration",
        "Live collaboration",
        "missing",
        "verified",
        "Figma lets teammates edit the same file together. Store FigCraft can’t host or join a live session.",
        storeEditions,
        sharing,
      ],
      [
        "inspection",
        "Developer inspection",
        "verified",
        "verified",
        "FigCraft showed layout and fill properties for a button instance. Figma’s Dev Mode access depends on the seat and plan.",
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
        "Figma opened a button set saved by FigCraft in its web version. Moving the label in the main component moved it in both instances, and the red Cancel button kept its override. We haven’t tried a whole design system.",
        formats,
        figma + "360040028114-Export-static-designs-from-Figma",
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
    /** Left out when the marks say it all. */
    note?: string | undefined;
    sources: string[];
    mod?: string;
    tested?: number[];
  }[];
};
export function featureIntro(slug: string) {
  return guideData(slug)?.gridIntro ?? sharedEntry(featureIntros, slug);
}

export function featureReport(
  slug: string,
  editor?: string,
): FeatureGrid | undefined {
  const own = guideData(slug);
  if (own) return own.grid;
  const editing =
    slug === "photoshop"
      ? ["masks", "curves", "smart-filters", "history"]
      : ["layout", "components", "inspection"];
  const pair = reports[slug];
  if (!pair) return groupReport(slug);
  return {
    apps: [
      pair.app,
      pair.original,
      slug === "figma" ? "OpenPencil" : "Compositor",
    ],
    rows: pair.rows.map(([id, name, left, right, note, a, b, mod]) => {
      const related = relatedFeatures[slug]?.[id];
      if (!related) throw new Error(`Missing related feature: ${slug}/${id}`);
      const [support, extra, source] = related;
      return {
        id,
        name,
        values: [left, right, support],
        note:
          editor === "photocraft"
            ? note
            : editor === "compositor"
              ? extra
              : note + " " + extra,
        sources:
          id === "open-psd"
            ? ["psd-import", "psd-import", "psd-import/compositor"].map((dir) =>
                evidenceUrl.replace("/README.md", "/" + dir + "/README.md"),
              )
            : id === "fig"
              ? ["fig-files", "storefront/figma", "fig-files"].map((dir) =>
                  evidenceUrl.replace("/README.md", "/" + dir + "/README.md"),
                )
              : [
                  ...(editing.includes(id)
                    ? [
                        slug === "photoshop"
                          ? photoEditing
                          : evidenceUrl.replace(
                              "/README.md",
                              "/figcraft/editing/README.md",
                            ),
                        b,
                      ]
                    : [a, b]),
                  source,
                ],
        ...(mod ? { mod } : {}),
        tested:
          id === "open-psd" || id === "fig"
            ? [0, 1, 2]
            : id === "psd-handoff"
              ? [0, 1]
              : editing.includes(id) ||
                  (slug === "figma" && ["shapes", "pdf"].includes(id))
                ? [0]
                : [],
      };
    }),
  };
}
// Source access is graded under Customization, so these rows aren’t counted.
const sourceRows: Record<string, string> = {
  "open-source": "open source",
  "source-code": "source code",
};
export const countsTowardFeatures = ({ id = "" }: { id?: string }) =>
  !(id in sourceRows);
const evidenceNote =
  "Checks indicate support confirmed in testing or from project and extension sources. Expand a row for evidence and limitations.";
export function featuresNote(rows: FeatureGrid["rows"]) {
  const row = rows.find((item) => !countsTowardFeatures(item));
  return row
    ? `${evidenceNote} The ${sourceRows[row.id]} row isn’t counted here, because source access is part of Customization.`
    : evidenceNote;
}
export function featureReportMarkdown(
  slug: string,
  report = featureReport(slug),
) {
  if (!report) return [];
  const introduction = featureIntro(slug);
  return [
    "## " + reportCopy.heading,
    "",
    ...(introduction ? [introduction, ""] : []),
    featuresNote(report.rows),
    "",
    "[How we verify features](" + evidenceUrl + "#feature-checks)",
    "",
    ...report.rows.flatMap(
      ({ id, name, values, note, sources, mod, tested }) => [
        "### " + name,
        "",
        ...report.apps.map((app, i) => {
          const status = values.at(i);
          if (!status)
            throw new Error(`Missing feature status: ${app}/${name}`);
          const text =
            app +
            " · " +
            (status === "mod"
              ? app === "Compositor"
                ? "Compare edits"
                : mod
              : labels[status]) +
            (id === "open-psd" && app === "Compositor"
              ? " (decoder test)"
              : tested?.includes(i)
                ? " (hands-on)"
                : "");
          return (
            "- " + (sources[i] ? "[" + text + "](" + sources[i] + ")" : text)
          );
        }),
        "",
        ...(note ? [note, ""] : []),
      ],
    ),
    reportCopy.date,
    "",
  ];
}
