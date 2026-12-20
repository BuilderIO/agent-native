import designs from "../../../scripts/store-evidence/fig-files/summary.json";
import { benchmarkMethodology } from "./benchmark-pages";
import { BenchmarkEditorDetails } from "./store-benchmark-editor-details";
import { creativeChoices } from "./store-creative-choices";
import { designComparison } from "./store-design-comparisons";
import { EditorLabel } from "./store-editor-label";
import { designMatch, FileGallery, type FileView } from "./store-file-fidelity";
import { evidenceUrl } from "./store-photo-report-data";
import { useStorePath } from "./store-site-flag";

// English benchmark edition. The cutoff is the middle band in the directory chart.
const copy = {
  grade: "Figma import grade", // i18n-ignore: English benchmark edition.
  rule: "The grade is the percentage of files that passed. We allowed up to 5% of pixels to differ from the saved preview, counting shifts above 16 out of 255 in any RGB channel.",
  files: "files passed",
  caveat:
    "We compared command-line renders to embedded previews, which can be out of date. Three files lacked previews and one other was blank. Fonts and smoothing can change the result.",
  preview: "Saved preview",
  limit: "of pixels differed",
  handoff: "What the preview can miss",
  buttons:
    "In Figma, moving a label in a FigCraft component moved it in both copies. The red Cancel button kept its color and wording. We tested one button set.",
  handoffLink: "See the edit in Figma",
  sentimentLimit:
    "Figma’s sample includes billing complaints. FigCraft and OpenPencil have too few reports per source for a benchmark score.",
  player:
    "The same Night Drive music player at different zoom levels. Look for the Hero frame in the layer list on the left.",
  method: "How we grade imports",
  code: "Pixel comparison code",
  guide: "Full Figma comparison",
};

const examples = [
  [
    "open-pencil-circle-text",
    "Curved logo",
    "FigCraft drew the lettering across the face. OpenPencil followed the curve.",
  ],
  [
    "openfig-cli-medium-complex",
    "Shield",
    "The crossed utensils inside the shield disappeared in OpenPencil.",
  ],
  [
    "open-pencil-checkout",
    "Checkout",
    "Both readers passed this file. Compare the two small buttons at the upper right.",
  ],
  [
    "open-pencil-slots",
    "Components",
    "Both readers passed. The pixel check leaves the behavior of component overrides untested.",
  ],
  [
    "open-pencil-demo",
    "Product tour",
    "No pixel in the OpenPencil version exceeded the cutoff. Open the image to inspect all eight frames.",
  ],
  [
    "open-pencil-gold-preview",
    "Design system",
    "More than 8% of pixels differed in each render, enough for both to miss the cutoff.",
  ],
] as const;

const editors = [
  ["FigCraft", "figcraft"],
  ["OpenPencil", "pencil"],
] as const;

const samples: FileView[] = examples.map(([id, name, observation]) => {
  const file = designs.find((entry) => entry.id === id);
  if (!file) throw new Error("Missing .fig example " + id);
  const base = "/store-preview/samples/fig-files/" + id;
  return {
    name,
    anchor: "fig-" + id,
    source: file.url,
    result: observation,
    images: [
      { src: base + ".png", label: copy.preview },
      ...editors.map(([app, key]) => {
        const delta = file[key];
        if (delta === null)
          throw new Error("Missing preview measurement for " + id);
        return {
          src: base + "-" + app + "-matched.png",
          editor: app,
          label: app + " · " + delta.toFixed(2) + "% " + copy.limit,
        };
      }),
    ],
  };
});

const grades = editors.map(([app, key]) => {
  const { values } = designMatch(key);
  const passed = values.filter((delta) => delta <= 5).length;
  return {
    app,
    passed,
    total: values.length,
    grade: Math.round((100 * passed) / values.length),
  };
});

const heading = "m-0 text-base font-medium tracking-tight";
const note =
  "m-0 max-w-[78ch] text-sm leading-relaxed text-[var(--b-text-secondary)]";
const link = "underline! underline-offset-4";
const rule = "border-t border-[var(--b-border-subtle)]";
const evidence = evidenceUrl.replace("/README.md", "");

export function DesignBenchmark() {
  const path = useStorePath();
  const screens = designComparison("figma");
  if (!screens) throw new Error("Missing Figma comparison data");
  const interfaces = [
    { app: "Figma", ...screens.editor },
    { app: "FigCraft", ...creativeChoices.figma.artwork, alt: screens.alt },
  ];
  return (
    <div className="min-w-0 space-y-6 lg:col-span-2">
      <div
        className={
          "grid gap-4 pt-5 grid-cols-2 lg:grid-cols-[2fr_1fr_1fr] " + rule
        }
      >
        <div className="space-y-2 col-span-2 lg:col-span-1">
          <h4 className={heading}>{copy.grade}</h4>
          <p className={note}>{copy.rule}</p>
        </div>
        {grades.map(({ app, passed, total, grade }) => (
          <div key={app} className="text-sm tabular-nums">
            <div className="font-medium">
              <EditorLabel name={app} />
            </div>
            <strong className="block text-2xl font-medium tracking-tight">
              {grade}
              <span className="text-sm text-[var(--b-text-secondary)]">
                /100
              </span>
            </strong>
            <span className="text-[var(--b-text-secondary)]">
              {passed}/{total} {copy.files}
            </span>
          </div>
        ))}
      </div>
      <FileGallery files={samples} />
      <p className={note}>
        {copy.caveat}{" "}
        <a
          className={link}
          href={path(benchmarkMethodology.path) + "#evidence"}
        >
          {copy.method}
        </a>
        {" · "}
        <a className={link} href={evidence + "/fig-files/compare.py"}>
          {copy.code}
        </a>
      </p>
      <BenchmarkEditorDetails
        slug="figma"
        images={interfaces}
        caption={copy.player}
        guideLabel={copy.guide}
      >
        <h4 className={heading}>{copy.handoff}</h4>
        <p className={note}>
          {copy.buttons}{" "}
          <a
            className={link}
            href={
              evidence +
              "/storefront/figma/README.md#a-component-handoff-from-figcraft"
            }
          >
            {copy.handoffLink}
          </a>
        </p>

        <p className={note}>{copy.sentimentLimit}</p>
      </BenchmarkEditorDetails>
    </div>
  );
}
