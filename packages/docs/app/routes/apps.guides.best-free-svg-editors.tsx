// i18n-copy-ignore: i18n-raw-literal-disable-file English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import { Quote } from "../components/store-site/store-app-review";
import { GuideMods } from "../components/store-site/store-guide-mods";
import { Highlights } from "../components/store-site/store-highlights";
import { hostApp } from "../components/store-site/store-mod-hosts";
import { modsForApp } from "../components/store-site/store-mods-data";
import {
  FurtherReading,
  TaskGet,
  TaskGuide,
  TaskHero,
  TaskStep,
  TaskStill,
} from "../components/store-site/task-guide";
import { freeSvgEditorsGuide } from "../components/store-site/task-pages";

export { storePageLoader as loader } from "../components/store-site/store-site-flag";

export const meta = () => [
  { title: freeSvgEditorsGuide.title + " | Agent-Native" },
  { name: "description", content: freeSvgEditorsGuide.description },
];

const media = "/store-preview/guides/best-free-svg-editors";

const picks = [
  {
    job: "Drawing logos and illustrations",
    editor: "Inkscape",
    href: "#inkscape",
    runs: "Mac, Windows, Linux · Free (GPL)",
  },
  {
    job: "Designing icons with a team",
    editor: "Figma",
    href: "#figma",
    runs: "Browser, desktop · Free Starter (account)",
  },
  {
    job: "Illustrator-style tools in your browser",
    editor: "Vectorpea",
    href: "#vectorpea",
    runs: "Browser (no account) · Free (ads)",
  },
  {
    job: "Illustrator-style tools on your desktop (early alpha)",
    editor: "VectorCraft",
    href: "#vectorcraft",
    runs: "Mac, Windows, Linux, web · Free (open source)",
  },
  {
    job: "Changing one color or shape",
    editor: "SVG-Edit",
    href: "#svgedit",
    runs: "Browser (no account) · Free (MIT)",
  },
] as const;

const watchRows = [
  {
    editor: "Inkscape",
    note: "Keeps your SVG structure intact. Save as Plain SVG before shipping to strip extra editor metadata.",
  },
  {
    editor: "Figma Starter",
    note: 'Exports clean, scalable markup. Turn on Include "id" attribute in SVG export settings if your code targets named layers.',
  },
  {
    editor: "Vectorpea",
    note: "Ignored stroke-opacity on our dial ticks as soon as we opened the file, making subtle strokes look brighter.",
  },
  {
    editor: "VectorCraft",
    note: "Keeps classes, shapes, and scaling intact; renames gradients automatically on save.",
  },
  {
    editor: "SVG-Edit",
    note: "Saves fixed pixel dimensions by default, clipping small boxes. Add ?dynamicOutput=true to the URL or check Toggle dynamic size in SVG Source to keep viewBox.",
  },
] as const;

const modHosts = ["vectorcraft", "svgedit"].flatMap((id) => {
  const host = hostApp(id);
  return host ? [host] : [];
});

const svgMods = [...modsForApp("vectorcraft"), ...modsForApp("svgedit")];

export default function BestFreeSvgEditors() {
  if (!useLoaderData()) return <h1>404</h1>;

  return (
    <TaskGuide>
      <TaskHero app="vectorcraft" title={freeSvgEditorsGuide.title}>
        <p className="text-[var(--b-text-secondary)]">
          <Highlights text="An icon can look right in the editor and still **break on your site**. These five free SVG editors handle quick fixes, logos, and full icon sets with no export paywall." />
        </p>
      </TaskHero>

      <section aria-label="Best free SVG editors by job" className="pb-8">
        <div className="overflow-x-auto rounded-lg border border-[var(--b-border-subtle)]">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)]">
                <th className="px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                  Best for
                </th>
                <th className="px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                  Editor
                </th>
                <th className="px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                  Platform &amp; free tier
                </th>
              </tr>
            </thead>
            <tbody>
              {picks.map((row) => (
                <tr
                  key={row.href}
                  className="border-b border-[var(--b-border-subtle)] last:border-b-0"
                >
                  <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">{row.job}</td>
                  <td className="px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                    <a className="underline" href={row.href}>
                      {row.editor}
                    </a>
                  </td>
                  <td className="px-2.5 py-2.5 text-[var(--b-text-secondary)] sm:px-4 sm:py-3">
                    {row.runs}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div id="inkscape" className="scroll-mt-24">
        <TaskStep
          title="1. Inkscape: best for logos, illustrations, and clean SVG code"
          src={`${media}/inkscape-edit`}
          width={1280}
          height={800}
          caption="Recolor a shape in Fill and Stroke and drag a single point to reshape an icon."
        >
          <p>
            Inkscape is the most capable free desktop vector editor, with full
            Boolean path tools, node editing, bitmap tracing, and multipage
            layouts. Because SVG is its native format, editing an icon leaves
            your layers, classes, and gradients where you put them.
          </p>
          <p className="text-[var(--b-text-secondary)]">
            <Highlights text="The interface feels denser than newer tools, and default saves add Inkscape metadata until you choose **Plain SVG** or run SVGO." />
          </p>
          <Quote
            quote={{
              text: "If you want an illustration tool, Inkscape is definitely the best non-Adobe option I've used (and as someone with a monthly subscription to all of the Adobe tools, probably the best option overall).",
              emphasis: "best non-Adobe option I've used",
              source: "Hacker News, 2023",
              url: "https://news.ycombinator.com/item?id=36486843",
            }}
          />
          <p className="text-sm">
            <a
              className="underline"
              href="https://inkscape.org/release/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Download Inkscape
            </a>{" "}
            <span className="text-[var(--b-text-secondary)]">
              (Mac, Windows, Linux; free and open source)
            </span>
          </p>
        </TaskStep>
      </div>

      <div id="figma" className="scroll-mt-24">
        <TaskStep
          title="2. Figma Starter: best for UI icon sets and team handoff"
          src={`${media}/figma-export.webp`}
          alt="Side-by-side render of the original compass icon and Figma's default SVG export showing the recolored needle with viewBox kept and layer IDs omitted by default"
          width={1280}
          height={800}
          caption="Recolor an imported icon on Figma's canvas and export a clean SVG."
        >
          <p>
            Figma&apos;s free Starter plan gives you a fast, collaborative
            canvas for UI icons, components, and copy-as-SVG handoff without
            locking SVG export behind a paid tier. Gradients and subtle stroke
            opacities survive export cleanly.
          </p>
          <p className="text-[var(--b-text-secondary)]">
            <Highlights text='It requires an account, caps shared team files on the free tier, and drops element IDs unless you enable **Include "id" attribute** in SVG export settings.' />
          </p>
          <Quote
            quote={{
              text: "Use figma and export to svg. The UX is better than anything else I've tried.",
              emphasis: "UX is better than anything else I've tried",
              source: "Hacker News, 2024",
              url: "https://news.ycombinator.com/item?id=39000795",
            }}
          />
          <p className="text-sm">
            <a
              className="underline"
              href="https://www.figma.com/pricing/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Get Figma Starter
            </a>{" "}
            <span className="text-[var(--b-text-secondary)]">
              (Browser and desktop; free account required)
            </span>
          </p>
        </TaskStep>
      </div>

      <div id="vectorpea" className="scroll-mt-24">
        <TaskStep
          title="3. Vectorpea: Illustrator-style editing in your browser"
          src={`${media}/vectorpea-edit`}
          width={1280}
          height={800}
          caption="Pick a named layer, change its fill, and pull a single anchor point in your browser."
        >
          <p>
            Built by the creator of Photopea, Vectorpea opens SVG, AI, and PDF
            files directly in a browser tab with no sign-up and no export limit.
            Named shapes land right in the Layers panel, and Direct Selection
            lets you reshape individual points without installing anything.
          </p>
          <p className="text-[var(--b-text-secondary)]">
            <Highlights text="The workspace is ad-supported and still labeled Beta. On our compass icon, Vectorpea **dropped tick stroke-opacity on opening**, making subtle dial marks brighter before we touched anything." />
          </p>
          <Quote
            quote={{
              text: "https://www.vectorpea.com/ and https://www.photopea.com/ are the lowest barrier to useable alternatives. You can even save them offline and convert to PWA, with very little friction.",
              emphasis: "lowest barrier to useable alternatives",
              source: "Hacker News, 2026",
              url: "https://news.ycombinator.com/item?id=47314727",
            }}
          />
          <p className="text-sm">
            <a
              className="underline"
              href="https://www.vectorpea.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open Vectorpea
            </a>{" "}
            <span className="text-[var(--b-text-secondary)]">
              (Browser; no account needed)
            </span>
          </p>
        </TaskStep>
      </div>

      <div id="vectorcraft" className="scroll-mt-24">
        <TaskStep
          title="4. VectorCraft: familiar desktop workspace for Illustrator users"
          src={`${media}/vectorcraft-edit`}
          width={1280}
          height={800}
          caption="Recolor a shape from Properties and pull a single point with Direct Selection."
        >
          <p>
            VectorCraft puts selection tools, Pathfinder, artboards, and swatch
            popovers where Adobe Illustrator users already look for them,
            running offline with no account. It rendered our icon&apos;s
            gradients and subtle dial ticks accurately on both open and export.
          </p>
          <p className="text-[var(--b-text-secondary)]">
            <Highlights text="It is still an **early alpha** (first released October 2026) with reported crashes and text bugs on complex files, and it renames gradients automatically on save." />
          </p>
          <Quote
            quote={{
              text: "I spent over a decade looking for an Illustrator alternative. Muscle memory and specific workflows won out. VectorCraft is extremely close.",
              emphasis: "VectorCraft is extremely close",
              source: "Hacker News, 2026",
              url: "https://news.ycombinator.com/item?id=50570957",
            }}
          />
          <TaskGet app="vectorcraft" />
        </TaskStep>
      </div>

      <div id="svgedit" className="scroll-mt-24">
        <TaskStep
          title="5. SVG-Edit: quickest browser fix and raw markup editor"
          src={`${media}/svgedit-edit`}
          width={1280}
          height={800}
          caption="Double-click a path to drag one point, or open SVG Source to edit markup directly."
        >
          <p>
            SVG-Edit opens instantly in a browser with no account and includes a
            built-in SVG Source dialog when you want to paste an exact hex value
            or tweak attributes by hand. It works well for one-off logo or icon
            repairs.
          </p>
          <p className="text-[var(--b-text-secondary)]">
            <Highlights text="Default saves write fixed pixel dimensions instead of a viewBox, which clips icons inside smaller boxes. Add **?dynamicOutput=true** to the URL (or check **Toggle dynamic size** in SVG Source) to keep your icon scalable. Its maintainer is also seeking a successor." />
          </p>
          <Quote
            quote={{
              text: "It is an older project but it works quite well for me when I need to draw some SVG (not very often).",
              emphasis: "when I need to draw some SVG (not very often)",
              source: "Hacker News, 2015",
              url: "https://news.ycombinator.com/item?id=10456913",
            }}
          />
          <TaskGet app="svgedit" />
        </TaskStep>
      </div>

      <section
        id="export-check"
        aria-labelledby="export-check-heading"
        className="grid min-w-0 gap-5 border-t border-[var(--b-border-subtle)] py-8"
      >
        <div className="grid max-w-[78ch] gap-2">
          <h2
            id="export-check-heading"
            className="m-0 text-2xl font-semibold tracking-tight"
          >
            Will it still look right on your site?
          </h2>
          <p className="m-0 text-[var(--b-text-secondary)]">
            <Highlights text="Every editor displayed the recolored compass cleanly at full size. Dropping each default export inline into a 96 x 96 px web container revealed **the few quirks worth watching**." />
          </p>
        </div>

        <TaskStill
          src={`${media}/inline-export-comparison.webp`}
          alt="Six cards showing the original compass icon and default SVG exports from Inkscape, Figma Starter, Vectorpea, VectorCraft, and SVG-Edit placed inline in 96 by 96 pixel dashed containers, with SVG-Edit visibly clipped because viewBox is off by default"
          width={1280}
          height={640}
          caption="Each default export placed inline inside a 96 x 96 px box. SVG-Edit clips until you turn on dynamic output, and Vectorpea brightens subtle dial ticks on open."
        />

        <div className="overflow-x-auto rounded-lg border border-[var(--b-border-subtle)]">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)]">
                <th className="whitespace-nowrap px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                  Editor
                </th>
                <th className="px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                  What to watch for
                </th>
              </tr>
            </thead>
            <tbody>
              {watchRows.map((row) => (
                <tr
                  key={row.editor}
                  className="border-b border-[var(--b-border-subtle)] last:border-b-0"
                >
                  <td className="whitespace-nowrap px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                    {row.editor}
                  </td>
                  <td className="px-2.5 py-2.5 text-[var(--b-text-secondary)] sm:px-4 sm:py-3">
                    {row.note}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section
        id="not-free"
        aria-labelledby="not-free-heading"
        className="grid max-w-[78ch] gap-3 border-t border-[var(--b-border-subtle)] py-8"
      >
        <h2
          id="not-free-heading"
          className="m-0 text-2xl font-semibold tracking-tight"
        >
          Popular SVG editors left off the free list
        </h2>
        <p className="m-0 text-[var(--b-text-secondary)]">
          Two widely recommended vector tools were kept out of the free ranking
          because they gate unrestricted SVG editing or export:
        </p>
        <ul className="m-0 grid list-disc gap-2.5 ps-5 text-[var(--b-text-secondary)]">
          <li>
            <a
              className="font-medium text-[var(--b-text-primary)] underline"
              href="https://boxy-svg.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Boxy SVG
            </a>
            : Strong SVG-native inspector, but the web app uses a 15-day free
            trial followed by $9.99/year Standard ($9.99/month Premium for cloud
            storage and PDF export) and the macOS app is paid; only Linux is
            pay-what-you-want.
          </li>
          <li>
            <span className="font-medium text-[var(--b-text-primary)]">
              Canva
            </span>
            : Free accounts can upload and arrange SVGs, but downloading as SVG
            requires Canva Pro (free exports are limited to PNG, JPG, and PDF).
          </li>
        </ul>
      </section>

      <GuideMods
        hosts={modHosts}
        list={svgMods}
        primaryId="vectorcraft"
        prompt="Normalize icon stroke weights to 1.5 px, convert strokes to outlines, and strip unused defs before SVG export."
      />

      <section className="max-w-3xl space-y-5 border-t border-[var(--b-border-subtle)] py-8">
        <details className="space-y-3">
          <summary className="cursor-pointer font-medium text-[var(--b-text-primary)]">
            How we tested
          </summary>
          <p className="text-sm text-[var(--b-text-secondary)]">
            On December 29, 2026 we opened the same 128 x 128 compass product
            icon (<code>viewBox=&quot;0 0 128 128&quot;</code>, 16 semantic
            element IDs, 3 named gradients, and 2 CSS classes) in Inkscape
            1.4.4, Figma Desktop 126.13.7, Vectorpea (web), VectorCraft 0.27.0,
            and SVG-Edit 7.5.0.
          </p>
          <p className="text-sm text-[var(--b-text-secondary)]">
            In each app we recolored the cyan north needle to amber-orange (and
            dragged its top-right anchor point in Inkscape, Vectorpea,
            VectorCraft, and SVG-Edit), saved with default SVG settings,
            inspected the output DOM, and placed all six files inline inside 96
            x 96 px containers in Chrome. Default exports kept 16/16 IDs in
            Inkscape and SVG-Edit, 13/16 shape IDs in Vectorpea and VectorCraft,
            and 0/16 IDs in Figma unless &quot;Include id attribute&quot; was
            checked. We verified SVG-Edit&apos;s{" "}
            <code>?dynamicOutput=true</code> URL parameter and{" "}
            <code>Toggle dynamic size</code> option live in SVG-Edit 7.5.0,
            re-tested Vectorpea in a fresh browser profile to confirm it drops{" "}
            <code>stroke-opacity</code> on opening, and checked Boxy SVG&apos;s
            live homepage pricing ($9.99/year Standard after 15-day trial) and
            Canva&apos;s Pro-only SVG export limit.
          </p>
        </details>
      </section>

      <FurtherReading
        links={[
          ["VectorCraft review", "/apps/reviews/vectorcraft/"],
          ["SVG-Edit review", "/apps/reviews/svgedit/"],
          ["Trace a PNG logo into an SVG", "/apps/guides/trace-a-png-logo/"],
        ]}
      />
    </TaskGuide>
  );
}
