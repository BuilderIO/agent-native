import { BenchmarkEditorDetails } from "./store-benchmark-editor-details";
import { designComparison } from "./store-design-comparisons";

const copy = {
  heading: "Will a client be able to edit the file?", // i18n-ignore: English research edition.
  decision:
    "Compositor turns text into pixels on PSD export. Photoshop could edit our new PhotoCraft text layer after a font substitution. Keep Photoshop if your workflow depends on UXP panels.",
  sentiment:
    "PhotoCraft users liked the familiar controls but reported brush lag. All eight Compositor reports came from GitHub issues.",
  guide: "Full Photoshop comparison",
  caption: // i18n-ignore: English research edition.
    "Both editors put Curves above the layer list. Photoshop shows the color channels as buttons. PhotoCraft puts them in a menu.",
};

export function PhotoBenchmarkDetails() {
  const screens = designComparison("photoshop")?.galleryPair;
  if (!screens) throw new Error("Missing Photoshop interface examples");
  const images = [
    { app: "Photoshop", ...screens.original, hideHeader: true },
    { app: "PhotoCraft", ...screens.app },
  ];
  const note = "m-0 text-sm leading-relaxed text-[var(--b-text-secondary)]";
  return (
    <div className="min-w-0 space-y-6 lg:col-span-2">
      <BenchmarkEditorDetails
        slug="photoshop"
        images={images}
        caption={copy.caption}
        guideLabel={copy.guide}
      >
        <h4 className="m-0 text-base font-medium tracking-tight">
          {copy.heading}
        </h4>
        <p className={note}>{copy.decision}</p>
        <p className={note}>{copy.sentiment}</p>
      </BenchmarkEditorDetails>
    </div>
  );
}
