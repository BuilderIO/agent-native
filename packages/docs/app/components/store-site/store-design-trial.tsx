import { Highlights } from "./store-highlights";
import { evidenceUrl } from "./store-photo-report-data";

const exportsByApp = [
  [
    "Figma-figma",
    "Figma",
    "SVG export",
    "Uncheck Outline text. Figma kept the words but switched the typeface to Inter.",
  ],
  [
    "FigCraft-figma",
    "FigCraft",
    "Default SVG",
    "Turn off text outlines. The default export turned each letter into a shape.",
  ],
  [
    "OpenPencil-figma",
    "OpenPencil",
    "SVG export",
    "OpenPencil’s core exporter kept the text, but some spacing changed.",
  ],
] as const;
const directory = evidenceUrl.replace("/README.md", "/storefront/");
const image = "/store-preview/samples/storefront/";
export function DesignTrial() {
  return (
    <section
      id="design-test"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-7"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        {article.designHeading}
      </h2>
      <p className="my-4 text-[var(--b-text-secondary)] leading-relaxed lg:max-w-[75%]">
        <Highlights text="Ask for an **SVG with editable text** if you’ll need to change a price later. We asked Gemini Neon to design this headphone shop outside the editors. You can try the same file in any of them." />
      </p>
      <a href={directory + "neon.svg"}>
        <img
          className="block w-full rounded-xl"
          width={1440}
          height={900}
          loading="lazy"
          src={image + "neon.webp"}
          alt={article.designAlt}
        />
        <span className="mt-3 inline-block text-sm underline underline-offset-4">
          {article.viewSvg}
        </span>
      </a>
      <h3 className="mb-2 mt-7 text-xl font-medium">{article.priceHeading}</h3>
      <p className="mb-5 leading-relaxed text-[var(--b-text-secondary)] lg:max-w-[75%]">
        {article.exportIntro}{" "}
        <a
          className="underline underline-offset-4"
          href={directory + "figma.svg"}
        >
          one shared storefront
        </a>{" "}
        {article.exportResult}
      </p>
      <dl className="m-0">
        {exportsByApp.map(([file, label, download, caption]) => (
          <div
            key={file}
            className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-t border-[var(--b-border-subtle)] py-4 md:grid-cols-[8rem_1fr_auto]"
          >
            <dt>{label}</dt>
            <dd className="m-0 col-span-2 row-start-2 text-[var(--b-text-secondary)] leading-relaxed md:col-span-1 md:col-start-2 md:row-start-1">
              {caption}
            </dd>
            <dd className="m-0 col-start-2 row-start-1 md:col-start-3">
              <a
                className="text-sm underline underline-offset-4"
                href={directory + file + ".svg"}
              >
                {download}
              </a>
            </dd>
          </div>
        ))}
      </dl>
      <a
        className="mt-5 inline-block text-sm underline underline-offset-4"
        href={directory + "README.md"}
      >
        {article.designSources}
      </a>
    </section>
  );
}

// Editorial content for the English comparison edition.
const article = {
  designHeading: "Can you edit an AI-generated design?",
  viewSvg: "View SVG",
  priceHeading: "Which export settings keep prices editable?",
  exportIntro: "For a separate export test, we opened",
  exportResult:
    "in all three editors. We generated it once with Muse. All three could keep its 62 labels editable, but converting text to outlines locks in the price.",
  designSources: "Design brief, SVGs and export settings",
  designAlt: "Gemini Neon’s Aural headphone shop with an editable $1,850 price",
};
