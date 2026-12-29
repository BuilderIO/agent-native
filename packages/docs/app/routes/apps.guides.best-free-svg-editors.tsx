// i18n-copy-ignore: i18n-raw-literal-disable-file English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import { Quote } from "../components/store-site/store-app-review";
import { GuideMods } from "../components/store-site/store-guide-mods";
import { hostApp } from "../components/store-site/store-mod-hosts";
import { modsForApp } from "../components/store-site/store-mods-data";
import { useStorePath } from "../components/store-site/store-site-flag";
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
    job: "Keep SVG code and IDs intact",
    editor: "Inkscape",
    href: "#inkscape",
    runs: "Mac, Windows, Linux · Free (GPL)",
  },
  {
    job: "UI icon sets and developer handoff",
    editor: "Figma",
    href: "#figma",
    runs: "Browser, desktop · Free Starter (account)",
  },
  {
    job: "Full browser editor with no sign-up",
    editor: "Vectorpea",
    href: "#vectorpea",
    runs: "Browser (no account) · Free (ads)",
  },
  {
    job: "Adobe Illustrator layout on desktop",
    editor: "VectorCraft",
    href: "#vectorcraft",
    runs: "Mac, Windows, Linux, web · Free (open source)",
  },
  {
    job: "Fast shape or raw markup tweaks",
    editor: "SVG-Edit",
    href: "#svgedit",
    runs: "Browser (no account) · Free (MIT)",
  },
] as const;

const exportRows = [
  {
    editor: "Original icon",
    bytes: "2,061 B",
    viewBox: "Kept",
    ids: "16 / 16",
    styles: "Original classes and gradient names",
  },
  {
    editor: "Inkscape",
    bytes: "3,833 B",
    viewBox: "Kept",
    ids: "16 / 16",
    styles: "All kept; adds editor metadata until saved as Plain SVG",
  },
  {
    editor: "Figma",
    bytes: "2,444 B",
    viewBox: "Kept",
    ids: "0 / 16",
    styles: "Drops IDs by default; renames gradients to paint0_linear_1_2",
  },
  {
    editor: "Vectorpea",
    bytes: "2,587 B",
    viewBox: "Kept",
    ids: "13 / 16",
    styles: "Replaces classes with .s0-.s9; drops tick stroke-opacity",
  },
  {
    editor: "VectorCraft",
    bytes: "2,798 B",
    viewBox: "Kept",
    ids: "13 / 16",
    styles:
      "Keeps classes and shape IDs; renames gradients to linear-gradient-1",
  },
  {
    editor: "SVG-Edit",
    bytes: "2,111 B",
    viewBox: "Stripped",
    ids: "16 / 16",
    styles: "Writes fixed 128 x 128 size with no viewBox",
  },
] as const;

const modHosts = ["vectorcraft", "svgedit"].flatMap((id) => {
  const host = hostApp(id);
  return host ? [host] : [];
});

const svgMods = [...modsForApp("vectorcraft"), ...modsForApp("svgedit")];

export default function BestFreeSvgEditors() {
  const storePath = useStorePath();
  if (!useLoaderData()) return <h1>404</h1>;

  return (
    <TaskGuide>
      <TaskHero app="vectorcraft" title={freeSvgEditorsGuide.title}>
        <p>
          Pick a genuinely free SVG editor that lets you edit paths and export
          an SVG without a trial wall.{" "}
          <strong>Inkscape preserves every ID and gradient name</strong>,{" "}
          <strong>Figma</strong> fits UI icon handoff,{" "}
          <strong>Vectorpea</strong> opens Illustrator-style tools in a browser
          with no sign-up,{" "}
          <a href={storePath("/apps/reviews/vectorcraft/")}>VectorCraft</a>{" "}
          brings Illustrator shortcuts to desktop, and{" "}
          <a href={storePath("/apps/reviews/svgedit/")}>SVG-Edit</a> handles
          fast browser edits.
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
          title="1. Inkscape: best for keeping your SVG structure intact"
          src={`${media}/inkscape-edit`}
          width={1280}
          height={800}
          caption="Recoloring the compass needle in Fill and Stroke and dragging its top-right vertex in Inkscape keeps the viewBox, all 16 IDs, and every gradient name intact."
        >
          <p>
            <strong>Why it stands out:</strong> Inkscape treats SVG as its
            native file format. On our compass icon, it was the only full editor
            that preserved the <code>viewBox</code>, all 16 element IDs, both
            CSS classes, and all three gradient names while rewriting only the
            single path we edited.
          </p>
          <p className="text-[var(--b-text-secondary)]">
            <strong>Drawback:</strong> Default saves add Inkscape editor
            metadata and namespaces, growing our 2,061-byte icon to 3,833 bytes
            and leaving the old <code>fill</code> attribute alongside an inline{" "}
            <code>style</code> override. Choose <strong>Plain SVG</strong> or
            run SVGO before shipping web icons.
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
          title="2. Figma Starter: best for UI icon sets and developer handoff"
          src={`${media}/figma-export.webp`}
          alt="Side-by-side render of the original compass icon and Figma's default 2,444-byte SVG export showing viewBox preserved and layer IDs omitted by default"
          width={1280}
          height={800}
          caption="Figma's default SVG export keeps viewBox and produces compact 2,444-byte markup, but omits all 16 layer IDs unless you enable Include id attribute in export settings."
        >
          <p>
            <strong>Why it stands out:</strong> Figma&apos;s free Starter plan
            lets you paste or import SVGs, edit fills and vector points on a
            responsive canvas, and export clean SVGs (or copy raw SVG code) with
            no export paywall. Its default export stayed compact at 2,444 bytes
            and rendered every gradient and tick opacity accurately.
          </p>
          <p className="text-[var(--b-text-secondary)]">
            <strong>Drawback:</strong> Requires a Figma account, caps shared
            team files on the free plan, and strips every element{" "}
            <code>id</code> plus CSS classes on default export. Turn on{" "}
            <strong>Include &quot;id&quot; attribute</strong> in SVG export
            settings if your code targets named shapes.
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
          title="3. Vectorpea: best browser editor with no sign-up"
          src={`${media}/vectorpea-edit`}
          width={1280}
          height={800}
          caption="Vectorpea imports named SVG layers straight into the Layers panel, recolors and stretches the needle in the browser, and exports a 2,587-byte SVG via File -> Export as -> SVG."
        >
          <p>
            <strong>Why it stands out:</strong> Built by the creator of
            Photopea, Vectorpea opens SVG, AI, and PDF files straight in your
            browser with zero account wall and unrestricted free SVG export. It
            kept our <code>viewBox</code> and all 13 shape IDs visible in its
            Layers panel right after opening the icon.
          </p>
          <p className="text-[var(--b-text-secondary)]">
            <strong>Drawback:</strong> Ad-supported on wider screens and still
            marked Beta. Its SVG exporter converts primitives into{" "}
            <code>&lt;path&gt;</code> elements, replaces CSS classes with{" "}
            <code>.s0</code>-<code>.s9</code>, renames gradients to{" "}
            <code>g1</code>-<code>g3</code>, and dropped our dial ticks&apos;{" "}
            <code>stroke-opacity</code>, making the four tick marks noticeably
            brighter.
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
          caption="VectorCraft opens the icon with Illustrator-style Properties, Fill swatches, and selection handles, saving a 2,798-byte SVG with viewBox and all 13 shape IDs preserved."
        >
          <p>
            <strong>Why it stands out:</strong> VectorCraft puts selection
            tools, Pathfinder, artboards, and swatch popovers right where Adobe
            Illustrator users expect them, running offline with no account. On
            our compass icon, it kept <code>viewBox</code>, all 13 shape IDs,
            and both CSS class names while rendering every gradient and tick
            opacity faithfully.
          </p>
          <p className="text-[var(--b-text-secondary)]">
            <strong>Drawback:</strong> Still in alpha (first released October
            2026), with user reports of crashes and text bugs on complex files.
            On default SVG export, it renamed all three gradients to{" "}
            <code>linear-gradient-1</code>, <code>linear-gradient-2</code>, and{" "}
            <code>radial-gradient-1</code>, and converted rounded rectangles to{" "}
            <code>&lt;path&gt;</code> elements.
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
          title="5. SVG-Edit: quickest browser fix and direct markup editing"
          src={`${media}/svgedit-edit`}
          width={1280}
          height={800}
          caption="Double-clicking the compass needle in SVG-Edit enters node mode to pull the tip outward, producing the smallest export (2,111 bytes) while keeping all 16 IDs."
        >
          <p>
            <strong>Why it stands out:</strong> Opens immediately in a browser
            with no account, includes a built-in raw SVG source editor for exact
            hex or path tweaks, and exported our smallest file at 2,111 bytes
            while keeping all 16 IDs and original gradient names.
          </p>
          <p className="text-[var(--b-text-secondary)]">
            <strong>Drawback:</strong>{" "}
            <strong>
              SVG-Edit removed <code>viewBox=&quot;0 0 128 128&quot;</code> on
              save
            </strong>{" "}
            and wrote fixed{" "}
            <code>width=&quot;128&quot; height=&quot;128&quot;</code>{" "}
            attributes, so the icon clipped when placed inline in a 96 px web
            box until we restored <code>viewBox</code>. Its maintainer is also
            seeking a successor, so avoid building a long-term workflow on it.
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
            What happened when we exported the same icon
          </h2>
          <p className="m-0 text-[var(--b-text-secondary)]">
            Every editor rendered the amber recolor and reshaped needle cleanly
            at full size. Placing each default export inline inside a 96 x 96 px
            CSS box exposed the real differences:{" "}
            <strong>
              SVG-Edit clipped because it stripped <code>viewBox</code>
            </strong>
            , Vectorpea brightened the dial ticks by dropping{" "}
            <code>stroke-opacity</code>, and Figma omitted all 16 element IDs by
            default.
          </p>
        </div>

        <TaskStill
          src={`${media}/inline-export-comparison.webp`}
          alt="Six cards showing the original compass icon and default SVG exports from Inkscape, Figma, Vectorpea, VectorCraft, and SVG-Edit placed inline in 96 by 96 pixel dashed containers, with SVG-Edit visibly clipped because viewBox was removed"
          width={1280}
          height={640}
          caption="Same exported SVG files placed inline inside a 96 x 96 px web container. Only SVG-Edit fails to scale because its default save drops viewBox."
        />

        <div className="overflow-x-auto rounded-lg border border-[var(--b-border-subtle)]">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)]">
                <th className="px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                  File
                </th>
                <th className="whitespace-nowrap px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                  Size
                </th>
                <th className="whitespace-nowrap px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                  viewBox
                </th>
                <th className="whitespace-nowrap px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                  IDs kept
                </th>
                <th className="px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                  Markup changes
                </th>
              </tr>
            </thead>
            <tbody>
              {exportRows.map((row) => (
                <tr
                  key={row.editor}
                  className="border-b border-[var(--b-border-subtle)] last:border-b-0"
                >
                  <td className="px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                    {row.editor}
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-2.5 text-[var(--b-text-secondary)] sm:px-4 sm:py-3">
                    {row.bytes}
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-2.5 sm:px-4 sm:py-3">
                    {row.viewBox === "Stripped" ? (
                      <strong>{row.viewBox}</strong>
                    ) : (
                      row.viewBox
                    )}
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-2.5 text-[var(--b-text-secondary)] sm:px-4 sm:py-3">
                    {row.ids}
                  </td>
                  <td className="px-2.5 py-2.5 text-[var(--b-text-secondary)] sm:px-4 sm:py-3">
                    {row.styles}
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
          Several well-known vector editors appear in free-tool roundups, but
          block unrestricted free SVG editing and export:
        </p>
        <ul className="m-0 grid list-disc gap-2.5 ps-5 text-[var(--b-text-secondary)]">
          <li>
            <strong>
              <a
                className="underline"
                href="https://boxy-svg.com/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Boxy SVG
              </a>
              :
            </strong>{" "}
            Great SVG-native code inspector, but the web app only offers a
            15-day free trial ($9.99/year Standard after) and the macOS edition
            is paid; only the Linux package uses pay-what-you-want pricing.
          </li>
          <li>
            <strong>Canva:</strong> Free accounts can upload and arrange SVGs,
            but exporting as SVG is locked behind Canva Pro (free downloads only
            offer PNG, JPG and PDF).
          </li>
        </ul>
      </section>

      <GuideMods
        hosts={modHosts}
        list={svgMods}
        primaryId="vectorcraft"
        prompt="Flag any icon path landing on fractional pixels before export and warn if saving drops the SVG viewBox."
      />

      <section className="max-w-3xl space-y-5 border-t border-[var(--b-border-subtle)] py-8">
        <details className="space-y-3">
          <summary className="cursor-pointer font-medium text-[var(--b-text-primary)]">
            How we tested
          </summary>
          <p className="text-sm text-[var(--b-text-secondary)]">
            On December 29, 2026 on Apple silicon Macs running macOS 26.6.2, we
            opened the same 2,061-byte compass product icon (
            <code>viewBox=&quot;0 0 128 128&quot;</code>, 16 semantic element
            IDs, 3 named gradients, and 2 CSS classes) in Inkscape 1.4.4, Figma
            Desktop 126.13.7, Vectorpea (web), VectorCraft 0.27.0, and SVG-Edit
            7.5.0.
          </p>
          <p className="text-sm text-[var(--b-text-secondary)]">
            In each editor we recolored the cyan north needle to amber-orange,
            adjusted its tip geometry (or frame proportions in Figma), saved
            with default SVG settings, inspected the XML DOM programmatically
            for byte size, <code>viewBox</code>, IDs, CSS classes, gradients,
            and embedded rasters, and rendered all six files inline inside 96 x
            96 px containers in Chrome. We verified Boxy SVG&apos;s trial/paid
            tiers on boxy-svg.com and Canva&apos;s Pro-only SVG export limit
            before excluding both from the free ranking.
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
