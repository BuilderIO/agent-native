import { guideData, sharedEntry } from "./guides/comparisons";
import { additionalFeatures } from "./store-additional-features-data";
import { dataDate } from "./store-data-date";
import { groupReport } from "./store-group-report-data";
import { relatedFeatures } from "./store-related-features";
// Support can be verified from first-party references. Hands-on checks are identified separately.
export const evidenceUrl =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/README.md";
const macPsdResults = evidenceUrl.replace(
  "/README.md",
  "/psd-import/mac-apps/README.md",
);
const posterType = evidenceUrl.replace(
  "/README.md",
  "/fieldwork/visual/template-edits.md#type-on-the-riviera-poster",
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
  mod: "With a mod",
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
    "**PhotoCraft can send editable text back to Photoshop.** Compositor turns it into pixels and leaves adjustment layers out of the PSD.\n\nAll four editors let you blend layers, paint masks and adjust contrast. GIMP kept our masks and filters editable in its own project format, but its PSD export turned text into pixels.\n\nIf you process a shoot with Photoshop actions and plug-ins, check those first. PhotoCraft can run some actions, but it can’t load your Photoshop plug-ins.",
  figma:
    "All three editors let you **reuse components**. For a clickable prototype you can send offline, choose FigCraft. For **live editing and a hosted team library**, choose Figma. The FigCraft and OpenPencil columns cover the Agent-Native versions.",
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
        "In PhotoCraft 0.24.6 installed here, we could still paint on the mask after saving and reopening the PSD. The Mac app also kept the mask editable.",
        evidenceUrl.replace(
          "/README.md",
          "/fieldwork/visual/README.md#painting-on-a-saved-photocraft-mask",
        ),
        adobe + "create-masks/layer-masks/edit-and-refine-layer-masks.html",
      ],
      [
        "curves",
        "Curves adjustment layers",
        "verified",
        "verified",
        "In PhotoCraft 0.24.6 installed here, the Curves layer and its middle point stayed editable after saving and reopening the PSD. In PhotoCraft’s Mac app, our Curves sample looked almost identical to Photoshop’s original. When Photoshop reopened the saved copy, the pictures matched pixel for pixel.",
        macPsdResults + "#results",
        adobe +
          "adjust-color/color-corrections/apply-color-adjustments-with-adjustments-panel.html",
      ],
      [
        "smart-filters",
        "Editable filters",
        "verified",
        "verified",
        "PhotoCraft’s guide says you can change, hide or reorder filters applied to a Smart Object.",
        photo + "#L151-L154",
        adjustments,
      ],
      [
        "cutout",
        "Cut out a subject",
        "partial",
        "verified",
        "On our owl photo, Photoshop kept the feathers in one click. PhotoCraft for Mac left much of the background; drawing a box helped but clipped some feathers.",
        evidenceUrl.replace(
          "/README.md",
          "/fieldwork/visual/cutouts-and-removal.md",
        ),
        evidenceUrl.replace(
          "/README.md",
          "/fieldwork/visual/cutouts-and-removal.md",
        ),
      ],
      [
        "object-removal",
        "Remove large objects",
        "partial",
        "verified",
        "On our bus photo, Photoshop’s result was mostly believable. PhotoCraft for Mac repeated rock patches and left an outline.",
        evidenceUrl.replace(
          "/README.md",
          "/fieldwork/visual/cutouts-and-removal.md",
        ),
        evidenceUrl.replace(
          "/README.md",
          "/fieldwork/visual/cutouts-and-removal.md",
        ),
      ],
      [
        "generative-fill",
        "Generative Fill",
        "partial",
        "verified",
        "PhotoCraft has no Generative Fill of its own. The free OpenFill beta plug-in can fill a selection from a prompt on a recent graphics card or an Apple silicon Mac.",
        "/apps/reviews/photocraft/",
        adobe +
          "create-open-import-images/create-images/edit-images-with-generative-fill.html",
      ],
      [
        "raw",
        "Open camera RAW photos",
        "verified",
        "verified",
        "PhotoCraft developed one RAW photo in the web edition and ten with the Mac app’s command-line tool.",
        "/apps/reviews/photocraft/",
        "https://helpx.adobe.com/camera-raw/desktop/get-started/overview-and-setup/navigate-open-save-images-camera.html",
      ],
      [
        "brushes",
        "Brush size and hardness",
        "partial",
        "verified",
        "In the PhotoCraft web edition you install here, changing the brush size or hardness didn’t change the line. In the Mac app, a big soft brush gave smooth curves.",
        "/apps/reviews/photocraft/",
        adobe +
          "apply-painting-techniques/brushes-presets/paint-with-brush-or-pencil-tool.html",
      ],
      [
        "layer-styles",
        "Layer styles",
        "verified",
        "verified",
        "PhotoCraft’s guide lists drop shadow, glow, bevel, stroke and overlay styles on any layer.",
        photo + "#L108-L113",
        adobe +
          "create-manage-layers/apply-layer-effects/add-layer-styles.html",
      ],
      [
        "psd-handoff",
        "Text and masks in saved PSDs",
        "partial",
        "verified",
        "In one poster saved by PhotoCraft for Mac, the edited text stayed editable in Photoshop. We haven’t checked whether Photoshop can still edit a mask painted in PhotoCraft.",
        posterType,
        posterType,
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
        "The Agent-Native version of FigCraft can’t link a local library or connect to a library server. Figma hosts team libraries on eligible plans.",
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
        "Figma lets teammates edit the same file together. The Agent-Native version of FigCraft can’t host or join a live session.",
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
    /** Said instead of “Unverified”, by column. */
    reasons?: string[];
    /** Columns whose reason is written in the cell, in place of the mark. */
    shown?: number[];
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
      ? ["masks", "curves"]
      : ["layout", "components", "inspection"];
  const pair = reports[slug];
  if (!pair) return groupReport(slug);
  return {
    apps: [
      pair.app,
      pair.original,
      slug === "figma" ? "OpenPencil" : "Compositor",
      ...(slug === "photoshop" ? ["GIMP"] : []),
    ],
    rows: pair.rows.map(([id, name, left, right, note, a, b, mod]) => {
      const related = relatedFeatures[slug]?.[id];
      if (!related) throw new Error(`Missing related feature: ${slug}/${id}`);
      const [support, extra, source] = related;
      const gimp =
        slug === "photoshop" ? relatedFeatures.gimp?.[id] : undefined;
      if (slug === "photoshop" && !gimp)
        throw new Error("Missing GIMP feature: " + id);
      const tested =
        id === "open-psd" || id === "fig"
          ? [0, 1, 2]
          : id === "psd-handoff"
            ? [0, 1]
            : id === "cutout" || id === "object-removal"
              ? [0, 1, 2]
              : editing.includes(id) ||
                  (slug === "figma" && ["shapes", "pdf"].includes(id)) ||
                  ["raw", "brushes"].includes(id)
                ? [0]
                : [];
      if (slug === "photoshop" && ["smart-filters", "raw"].includes(id))
        tested.push(2);
      if (
        gimp &&
        [
          "open-psd",
          "masks",
          "curves",
          "smart-filters",
          "cutout",
          "object-removal",
          "psd-handoff",
        ].includes(id)
      )
        tested.push(3);
      return {
        id,
        name,
        values: [left, right, support, ...(gimp ? [gimp[0]] : [])],
        note:
          editor === "photocraft"
            ? note
            : editor === "compositor"
              ? extra
              : [note, extra, gimp?.[1]].filter(Boolean).join(" "),
        sources: [
          ...(id === "open-psd"
            ? [macPsdResults, macPsdResults + "#how-we-ran-it", macPsdResults]
            : id === "fig"
              ? ["fig-files", "storefront/figma", "fig-files"].map((dir) =>
                  evidenceUrl.replace("/README.md", "/" + dir + "/README.md"),
                )
              : [
                  slug === "figma" && editing.includes(id)
                    ? evidenceUrl.replace(
                        "/README.md",
                        "/figcraft/editing/README.md",
                      )
                    : a,
                  b,
                  source,
                ]),
          ...(gimp ? [gimp[2]] : []),
        ],
        ...(mod ? { mod } : {}),
        tested,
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
const evidenceNotes = {
  page: "A check marked “Hands-on” is one we tested ourselves. The other checks come from documentation or source code. Expand a row for evidence and limitations.",
  markdown:
    "A result marked “(hands-on)” is one we tested ourselves. Other supported results come from documentation or source code.",
};
export function featuresNote(
  rows: FeatureGrid["rows"],
  format: keyof typeof evidenceNotes = "page",
) {
  const note = evidenceNotes[format];
  const row = rows.find((item) => !countsTowardFeatures(item));
  return row
    ? `${note} The ${sourceRows[row.id]} row isn’t counted here, because source access is part of Customization.`
    : note;
}
export function featureReportMarkdown(
  slug: string,
  report = featureReport(slug),
  localizedNames?: readonly string[],
) {
  if (!report) return [];
  const introduction = localizedNames ? undefined : featureIntro(slug);
  return [
    "## " + reportCopy.heading,
    "",
    ...(introduction ? [introduction, ""] : []),
    ...(localizedNames ? [] : [featuresNote(report.rows, "markdown"), ""]),
    "[How we check feature support](" + evidenceUrl + "#feature-checks)",
    "",
    ...report.rows.flatMap(
      (
        { name, values, note, sources, mod, tested, reasons, shown },
        rowIndex,
      ) => [
        "### " + (localizedNames?.[rowIndex] ?? name),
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
              : shown?.includes(i)
                ? reasons?.[i]
                : labels[status]) +
            (tested?.includes(i) ? " (hands-on)" : "");
          return (
            "- " + (sources[i] ? "[" + text + "](" + sources[i] + ")" : text)
          );
        }),
        "",
        ...(note && !localizedNames ? [note, ""] : []),
      ],
    ),
    reportCopy.date,
    "",
  ];
}

export type FeatureRowTranslation = { english: string; name: string };
export type FeatureRowRegistry = Partial<
  Record<string, Partial<Record<string, FeatureRowTranslation>>>
>;
type TrackerEntry = NonNullable<(typeof additionalFeatures)[string]>;
export type AssembledFeatureRows = {
  report: FeatureGrid;
  rows: (FeatureGrid["rows"][number] & { tracker?: boolean })[];
  combined: TrackerEntry | undefined;
  tracker: TrackerEntry | undefined;
  appendix: TrackerEntry | undefined;
};
export const statusTextKeys: Record<Status, string> = {
  verified: "features.supported",
  mod: "features.withMod",
  partial: "features.partial",
  missing: "features.unavailable",
  unknown: "features.unverified",
};
/** The one assembly every edition renders: grid rows, combined extras, tracker appendix. */
export function assembleFeatureRows(
  slug: string,
  grid?: FeatureGrid,
): AssembledFeatureRows | undefined {
  const report = grid ?? featureReport(slug);
  if (!report) return undefined;
  const tracker = sharedEntry(additionalFeatures, slug);
  // A two-column checklist is only comparable when both products line up.
  const combined =
    tracker &&
    report.apps.length === 2 &&
    report.apps.includes(tracker.app) &&
    report.apps.includes(tracker.reference)
      ? tracker
      : undefined;
  const rows = (
    combined
      ? report.rows.concat(
          combined.rows.map((row, i) => ({
            id: "extra-" + (i + 1),
            name: row.feature,
            note: row.note,
            sources: report.apps.map((name) =>
              name === combined.app ? row.url : row.originalUrl,
            ),
            values: report.apps.map(
              (name): Status =>
                name === combined.app
                  ? row.status
                  : row.originalUrl
                    ? "verified"
                    : "unknown",
            ),
            tracker: true,
          })),
        )
      : report.rows
  ) as AssembledFeatureRows["rows"];
  const appendix =
    !combined && tracker && report.apps.includes(tracker.app)
      ? tracker
      : undefined;
  return { report, rows, combined, tracker, appendix };
}
export function featureRowKey(row: {
  id: string;
  name: string;
  tracker?: boolean;
}) {
  return row.tracker ? "tracker:" + row.name : row.id;
}
/**
 * Localized row names, or undefined when any row lacks a valid translation.
 * A missing row never renders partially: the caller omits the whole table.
 */
export function resolveLocalizedFeatureRows(
  locale: string,
  slug: string,
  rows: readonly { id: string; name: string; tracker?: boolean }[],
  registry: FeatureRowRegistry,
): string[] | undefined {
  if (locale === "en-US") return rows.map((row) => row.name);
  const guide = registry[slug];
  if (!guide) return undefined;
  const names: string[] = [];
  for (const row of rows) {
    const entry = guide[featureRowKey(row)];
    if (!entry || entry.english !== row.name) return undefined;
    names.push(entry.name);
  }
  return names;
}
export function missingFeatureTranslations(
  locale: string,
  slug: string,
  rows: readonly { id: string; name: string; tracker?: boolean }[],
  registry: FeatureRowRegistry,
) {
  if (locale === "en-US") return [];
  const guide = registry[slug];
  return rows.flatMap((row) => {
    const entry = guide?.[featureRowKey(row)];
    return !entry || entry.english !== row.name
      ? [{ rowId: featureRowKey(row), english: row.name }]
      : [];
  });
}
const warnedMissing = new Set<string>();
/** Print what is missing; a missing translation must never block the English page from shipping. */
export function warnMissingFeatureTranslations(
  locale: string,
  slug: string,
  rows: readonly { id: string; name: string; tracker?: boolean }[],
  registry: FeatureRowRegistry,
) {
  for (const { rowId, english } of missingFeatureTranslations(
    locale,
    slug,
    rows,
    registry,
  )) {
    const key = locale + "|" + slug + "|" + rowId + "|" + english;
    if (warnedMissing.has(key)) continue;
    warnedMissing.add(key);
    console.warn(
      "MISSING_TRANSLATION locale=" +
        locale +
        " guide=" +
        slug +
        " row=" +
        rowId +
        " english=" +
        JSON.stringify(english),
    );
  }
}
