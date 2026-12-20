import { IconArrowLeft, IconArrowRight } from "@tabler/icons-react";
import { Link } from "react-router";

import large from "../../../scripts/store-evidence/psd-import/large.json";
import workflow from "../../../scripts/store-evidence/psd-import/workflow/summary.json";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { benchmarkMethodology } from "./benchmark-pages";
import { alternativesPath } from "./store-alternatives-data";
import { DataDate } from "./store-data-date";
import { Development } from "./store-development-chart";
import { EditorLabel } from "./store-editor-label";
import { comparedPsds, PsdFidelity } from "./store-file-fidelity";
import { PhotoBenchmarkDetails } from "./store-photo-benchmark-details";
import { evidenceUrl } from "./store-photo-report-data";
import { useStorePath } from "./store-site-flag";

const evidence = evidenceUrl.replace("/README.md", "");
const subdued = "text-[var(--b-text-secondary)]";
const prose = "mt-3 mb-0 max-w-[75ch] leading-relaxed " + subdued;
const section = "min-w-0 border-t border-[var(--b-border-subtle)] pt-8";
const heading = "m-0 text-2xl font-medium tracking-tight";
const link = "underline! underline-offset-4";
const row = "border-t border-[var(--b-border-subtle)] align-top";
const fmt = (n: number) => n.toLocaleString("en-US");
const seconds = (ms: number) => `${(ms / 1000).toFixed(2)} s`;

const ranked = comparedPsds
  .filter((file) => file.maxDelta > 0)
  .sort((a, b) => b.over8Percent - a.over8Percent || b.maxDelta - a.maxDelta);
const visible = ranked.filter((file) => file.over8 > 0).length;
const limits = [0, 1, 8, 16, 64];

export function StorePhotoshopBenchmark() {
  const path = useStorePath();
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges" className="overflow-clip!">
        <GridInner className="flex flex-col gap-10 px-[var(--b-hero-px)] py-10">
          <header>
            <Link
              to={path("/oss-benchmarks/")}
              className="inline-flex items-center gap-2 text-sm"
            >
              <IconArrowLeft size={16} />
              {article.index}
            </Link>
            <h1 className="mt-8 mb-0 max-w-[18ch] text-balance text-[clamp(2.5rem,4.6vw,4.25rem)] font-medium leading-[1.05] tracking-[-0.045em]">
              {article.title}
            </h1>
            <p className={"text-lg " + prose}>{article.lead}</p>
            <Link
              to={path(alternativesPath + "photoshop/")}
              className="mt-5 inline-flex items-center gap-2 text-sm"
            >
              {article.guide}
              <IconArrowRight size={16} />
            </Link>
          </header>

          <PsdFidelity study>
            <section
              id="psd-handoff"
              className={"mt-10 scroll-mt-36 " + section}
            >
              <h2 className={heading}>{article.handoffHeading}</h2>
              <p className={prose}>{article.handoffLead}</p>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {article.poster.map(([app, file]) => (
                  <figure key={file} className="m-0">
                    <a href={file} className="block">
                      <img
                        src={file}
                        loading="lazy"
                        decoding="async"
                        alt={article.posterAlt + article.editions[app]}
                        className="aspect-[5/4] w-full object-contain"
                      />
                    </a>
                    <figcaption className="mt-2 text-center text-sm">
                      <EditorLabel name={app} label={article.editions[app]} />
                    </figcaption>
                  </figure>
                ))}
              </div>
              <p className={"text-sm " + prose}>
                <a
                  className={link}
                  href="/store-preview/samples/riviera.psd"
                  download
                >
                  {article.download}
                </a>{" "}
                {article.posterNote}
              </p>
              <dl className="mt-5 mb-0">
                {article.edits.map(([edit, result]) => (
                  <div
                    key={edit}
                    className={
                      "grid gap-x-5 gap-y-1 py-3 sm:grid-cols-[11rem_1fr] " +
                      row
                    }
                  >
                    <dt className="font-medium">{edit}</dt>
                    <dd
                      className={"m-0 max-w-[70ch] leading-relaxed " + subdued}
                    >
                      {result}
                    </dd>
                  </div>
                ))}
              </dl>
              <DataDate section="features" />
            </section>

            <section
              id="psd-workflow"
              className={"mt-10 scroll-mt-36 " + section}
            >
              <h2 className={heading}>{article.speedHeading}</h2>
              <p className={prose}>
                {
                  // i18n-ignore: English editorial edition only.
                  `We built the ${large.width} × ${large.height} mountain PSD (${(large.bytes / 2 ** 20).toFixed(0)} MiB) by duplicating one photo and applying blur, sharpening and blend modes. For each timed run, we opened it, inverted the Details layer and exported the result as a PNG. We timed five runs per editor after a warm-up.`
                }
              </p>
              <dl className="mt-6 mb-0">
                {(
                  [
                    ["Photoshop", workflow.photoshop, article.desktop],
                    ["PhotoCraft", workflow.photocraft, article.web],
                  ] as const
                ).map(([app, times, steps]) => (
                  <div
                    key={app}
                    className="grid gap-x-5 gap-y-2 border-t border-[var(--b-border-subtle)] py-4 sm:grid-cols-[9rem_1fr]"
                  >
                    <dt className="font-medium">
                      <EditorLabel name={app} label={article.editions[app]} />
                    </dt>
                    <dd className="m-0">
                      <span className="tabular-nums">
                        {seconds(times.medianMs)} {article.median} (
                        {seconds(times.minMs)} – {seconds(times.maxMs)})
                      </span>
                      <p
                        className={
                          "mt-1 mb-0 text-sm leading-relaxed " + subdued
                        }
                      >
                        {steps}
                      </p>
                    </dd>
                  </div>
                ))}
              </dl>
              <p className={prose}>
                {
                  // i18n-ignore: English editorial edition only.
                  `With the edit still applied, ${fmt(workflow.export.different)} of ${fmt(workflow.export.pixels)} pixels differed. The largest change in any color channel was ${workflow.export.maxDelta} levels out of 255.`
                }
              </p>
              <p className={"text-sm " + prose}>{article.speedNote}</p>
              <DataDate section="performance" />
            </section>
          </PsdFidelity>

          <section className={section}>
            <h2 className={heading}>{article.rankedHeading}</h2>
            <p className={prose}>
              {
                // i18n-ignore: English editorial edition only.
                `${ranked.length} of ${comparedPsds.length} PNG pairs differed at one or more pixels. In ${visible} pairs the gap exceeded 8 levels in at least one color channel. Patterns and hue adjustments affected the largest areas. The blend mode test had the largest shift at a single pixel.`
              }
            </p>
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-sm">
                <thead className={subdued}>
                  <tr>
                    <th className="w-[30%] pb-2 font-medium">File</th>
                    <th className="w-[34%] pb-2 font-medium">
                      {article.shareColumn}
                    </th>
                    <th className="pb-2 text-right font-medium">
                      {article.anyChange}
                    </th>
                    <th className="pb-2 text-right font-medium">
                      {article.peak}
                    </th>
                    <th className="pb-2 pl-4 text-right font-medium">
                      {article.passColumn}
                    </th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {ranked.map((file) => (
                    <tr key={file.id} className={row}>
                      <td className="py-2 pr-3 [overflow-wrap:anywhere]">
                        <a
                          href={file.source.replace(
                            "raw.githubusercontent.com/psd-tools/psd-tools/",
                            "github.com/psd-tools/psd-tools/blob/",
                          )}
                          className={link}
                        >
                          {file.id}
                        </a>
                      </td>
                      <td className="py-2 pr-4">
                        <span className="flex items-center gap-3">
                          <span
                            className="h-2 flex-1 bg-[var(--b-border-subtle)]"
                            aria-hidden="true"
                          >
                            <span
                              className="block h-full bg-[var(--b-text-primary)]"
                              style={{
                                width: `${(file.over8Percent / (ranked.at(0)?.over8Percent || 1)) * 100}%`,
                              }}
                            />
                          </span>
                          <span className="w-14 text-right">
                            {file.over8Percent.toFixed(2)}%
                          </span>
                        </span>
                      </td>
                      <td className="py-2 text-right">
                        {((file.changedPixels / file.pixelCount) * 100).toFixed(
                          2,
                        )}
                        %
                      </td>
                      <td className="py-2 text-right">{file.maxDelta}</td>
                      <td className="py-2 text-right">
                        {limits.find((limit) => file.maxDelta <= limit) ??
                          "Over 64"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className={"text-sm " + prose}>{article.rankedNote}</p>
          </section>

          <PhotoBenchmarkDetails />
          <Development names={["PhotoCraft", "Compositor"]} />
          <section className={section}>
            <h2 className={heading}>{article.methodHeading}</h2>
            <ul className={"mt-4 mb-0 max-w-[75ch] leading-relaxed " + subdued}>
              {article.method.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <ul className="mt-5 mb-0 flex flex-wrap gap-x-6 gap-y-2 pl-0 text-sm">
              <li className="list-none">
                <Link to={path(benchmarkMethodology.path)} className={link}>
                  {benchmarkMethodology.title}
                </Link>
              </li>
              {article.sources.map(([label, file]) => (
                <li key={file} className="list-none">
                  <a href={`${evidence}/${file}`} className={link}>
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </GridInner>
      </PageSection>
    </div>
  );
}

// Editorial content for the English comparison edition.
const article = {
  methodHeading: "Methodology and limits",
  peak: "Peak gap",
  anyChange: "Any change",
  index: "Open source benchmarks",
  guide: "Read the Photoshop alternatives guide",
  title: "Can you edit a PhotoCraft PSD in Photoshop?", // i18n-ignore: English editorial edition only.
  lead: "On our 11-layer mountain photo, PhotoCraft’s PNG came within two color levels of Photoshop’s. For an editable PSD, keep the original until the recipient can revise a copy. On our poster, Photoshop needed a substitute font before we could edit the new text layer.",
  rankedHeading: "The biggest export differences",
  shareColumn: "Pixels over 8 levels",
  passColumn: "Passes at limit",
  rankedNote:
    "Each color channel runs from 0 to 255. The last column shows the smallest threshold that covers every pixel in the file. A tiny area can still change visibly.",
  speedHeading: "Opening, editing and exporting a 145 MiB photo",
  median: "median",
  desktop:
    "The script timed opening the PSD through completion of Photoshop’s PNG save command.",
  web: "The browser waited for a pixel to change, ran Quick Export from the command palette and saved the download.",
  speedNote:
    "The two paths use different automation and PNG encoders. Even in Photoshop alone, the median for inverting a layer went from 8.8 ms to 1,062 ms when the script forced a screen refresh.",
  handoffHeading: "Could a designer revise the poster in Photoshop?",
  handoffLead:
    "The Riviera poster opens with five separate layers. The original lettering is pixels, so we added a new text layer in PhotoCraft web. We also tested which adjustments Photoshop could recognize.",
  editions: { Photoshop: "Photoshop for Mac", PhotoCraft: "PhotoCraft web" },
  poster: [
    ["Photoshop", "/store-preview/samples/riviera-photoshop.webp"],
    ["PhotoCraft", "/store-preview/samples/riviera-editor.webp"],
  ] as const,
  posterAlt: "Original Riviera poster with its Layers panel open in ",
  download: "Download the original Riviera PSD",
  posterNote:
    "The screenshots show the original. We saved a separate copy for each edit below.",
  edits: [
    [
      "Headline",
      "HELLO reopened as editable text in both apps. We changed it in Photoshop after replacing the missing Inter Regular font. Check line breaks and spacing after a substitution.",
    ],
    [
      "Mask and Exposure",
      "Photoshop showed linked, enabled masks on the title and Exposure layers. Both were blank, so painted edges and feathering remain untested.",
    ],
    [
      "Curves",
      "PhotoCraft reopened the straight line and Photoshop recognized the adjustment layer. We didn’t move a point to test a custom curve.",
    ],
    [
      "Smart Object blur",
      "Both apps read the 1 px Gaussian Blur on the Smart Object. We didn’t change the radius in Photoshop or compare the blurred pixels.",
    ],
  ],
  method: [
    "We used Photoshop 28.1.0 for Mac and PhotoCraft 0.24.6 in Chromium on an M4 Max. The layered photo and poster are separate from the 26 small psd-tools files. Those files isolate specific features and cannot predict how often client projects will survive a handoff.",
    "Embedded color profiles were left unchanged. Fonts and color handling can change results.",
  ],
  sources: [
    ["Test notes and scripts", "psd-import/README.md"],
    ["Per-file metrics", "psd-import/metrics.json"],
    ["Edit and export timing", "psd-import/workflow/README.md"],
    ["Round trip", "psd-import/handoff/README.md"],
    ["Editing checks", "photocraft/editing/README.md"],
    ["Compositor decoder", "psd-import/compositor/README.md"],
  ],
};
