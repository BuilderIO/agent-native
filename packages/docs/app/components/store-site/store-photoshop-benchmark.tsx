import { IconArrowLeft, IconArrowRight } from "@tabler/icons-react";
import { Link } from "react-router";

import large from "../../../scripts/store-evidence/psd-import/large.json";
import workflow from "../../../scripts/store-evidence/psd-import/workflow/summary.json";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { alternativesPath } from "./store-alternatives-data";
import { DataDate } from "./store-data-date";
import { comparedPsds, PsdFidelity } from "./store-file-fidelity";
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

          <PsdFidelity study />

          <section className={section}>
            <h2 className={heading}>{article.rankedHeading}</h2>
            <p className={prose}>
              {
                // i18n-ignore: English editorial edition only.
                `${ranked.length} of ${comparedPsds.length} exports changed at least one pixel. Only ${visible} had a color shift larger than 8 levels. The patterns file changed over the largest area, while the largest shift in a single channel appeared in the blend modes test.`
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

          <section className={section}>
            <h2 className={heading}>{article.speedHeading}</h2>
            <p className={prose}>
              {
                // i18n-ignore: English editorial edition only.
                `We opened the same ${large.width} × ${large.height} mountain PSD (${(large.bytes / 2 ** 20).toFixed(0)} MiB), inverted its top layer and exported a PNG. Each time covers one continuous workflow. We ran each five times after a warm-up. The automation and PNG encoders differ, so these times can’t isolate editor speed.`
              }
            </p>
            <dl className="mt-6 mb-0">
              {(
                [
                  ["Photoshop", workflow.photoshop, article.desktop],
                  ["PhotoCraft web", workflow.photocraft, article.web],
                ] as const
              ).map(([app, times, steps]) => (
                <div
                  key={app}
                  className="grid gap-x-5 gap-y-2 border-t border-[var(--b-border-subtle)] py-4 sm:grid-cols-[9rem_1fr]"
                >
                  <dt className="font-medium">{app}</dt>
                  <dd className="m-0">
                    <span className="tabular-nums">
                      {seconds(times.medianMs)} {article.median} (
                      {seconds(times.minMs)} – {seconds(times.maxMs)})
                    </span>
                    <p
                      className={"mt-1 mb-0 text-sm leading-relaxed " + subdued}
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
                `The two PNGs differed at ${fmt(workflow.export.different)} of ${fmt(workflow.export.pixels)} pixels. Even so, no color channel moved more than ${workflow.export.maxDelta} levels out of 255.`
              }
            </p>
            <p className={"text-sm " + prose}>{article.speedNote}</p>
            <DataDate section="performance" />
          </section>

          <section className={section}>
            <h2 className={heading}>{article.handoffHeading}</h2>
            <p className={prose}>{article.handoffLead}</p>
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-sm">
                <thead className={subdued}>
                  <tr>
                    <th className="w-[20%] pb-2 font-medium">Edit</th>
                    <th className="pb-2 font-medium">{article.reopened}</th>
                    <th className="pb-2 font-medium">{article.read}</th>
                    <th className="w-[22%] pb-2 font-medium">
                      {article.untested}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {article.edits.map(([edit, ...cells]) => (
                    <tr key={edit} className={row}>
                      <th scope="row" className="py-3 pr-3 font-medium">
                        {edit}
                      </th>
                      {cells.map((cell) => (
                        <td key={cell} className={"py-3 pr-4 " + subdued}>
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <DataDate section="features" />
          </section>

          <section className={section}>
            <h2 className={heading}>{article.methodHeading}</h2>
            <ul className={"mt-4 mb-0 max-w-[75ch] leading-relaxed " + subdued}>
              {article.method.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <ul className="mt-5 mb-0 flex flex-wrap gap-x-6 gap-y-2 pl-0 text-sm">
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
  untested: "Not tested",
  read: "Read in Photoshop",
  reopened: "Reopened in PhotoCraft",
  peak: "Peak gap",
  anyChange: "Any change",
  index: "Open source benchmarks",
  guide: "Read the Photoshop alternatives guide",
  title: "Photoshop vs. PhotoCraft on 26 PSDs", // i18n-ignore: English editorial edition only.
  lead: "PhotoCraft turned a purple square red in a PNG. After a blank-layer edit, Photoshop still drew it purple. If you deliver flattened artwork, compare an export before switching.",
  rankedHeading: "The biggest export differences",
  shareColumn: "Pixels over 8 levels",
  passColumn: "Passes at limit",
  rankedNote:
    "Each color channel runs from 0 to 255. The last column shows the smallest threshold that covers every pixel in the file. A tiny area can still change visibly.",
  speedHeading: "Open, invert a layer and export a PNG",
  median: "median",
  desktop:
    "The native timer started when the script opened the file and stopped when Photoshop’s PNG save command returned.",
  web: "The browser timer included checking for a changed pixel, running Quick Export from the command palette and saving the download.",
  speedNote:
    "In a separate test, Photoshop’s invert command took a median of 8.8 ms. Waiting for the screen to refresh brought the median to 1,062 ms.",
  handoffHeading: "Which edits did Photoshop recognize?",
  handoffLead:
    "We made four edits on separate copies of a five-layer poster in PhotoCraft web. Photoshop recognized all five original layers. We changed the text again in Photoshop after accepting a substitute font.",
  edits: [
    [
      "Mask and Exposure",
      "The mask stayed in place when we toggled the adjustment",
      "Linked, enabled white masks on both layers",
      "Painted mask edges",
    ],
    [
      "Curves",
      "The editor reopened with a straight line",
      "Curves layer identified",
      "A custom curve",
    ],
    [
      "Typed text",
      "HELLO reopened as editable text",
      "New wording read back with a substitute for Inter Regular",
      "Layout with the original font",
    ],
    [
      "Smart Object blur",
      "Saved 1 px Gaussian Blur radius came back",
      "Smart Object, enabled filter and 1 px radius recognized",
      "Changing the radius or matching pixels",
    ],
  ],
  method: [
    "We ran Photoshop 28.1.0 on an M4 Max and PhotoCraft 0.24.6 in Chromium. We used 26 small psd-tools documents at a pinned commit, plus one large generated mountain PSD. They cannot predict a success rate for client work.",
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
