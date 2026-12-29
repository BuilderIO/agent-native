// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { IconChevronDown } from "@tabler/icons-react";
import { useLoaderData } from "react-router";

import { ClaudeDesignSkillsExplorer } from "../components/store-site/claude-design-skills-explorer";
import { Quote } from "../components/store-site/store-app-review";
import { GuideMods } from "../components/store-site/store-guide-mods";
import { hostApp } from "../components/store-site/store-mod-hosts";
import { modsForApp } from "../components/store-site/store-mods-data";
import {
  FurtherReading,
  TaskClip,
  TaskCode,
  TaskGuide,
  TaskHero,
  TaskStep,
} from "../components/store-site/task-guide";
import { claudeCodeDesignSkillsGuide } from "../components/store-site/task-pages";

export { storePageLoader as loader } from "../components/store-site/store-site-flag";

export const meta = () => [
  { title: claudeCodeDesignSkillsGuide.title + " | Agent-Native" },
  { name: "description", content: claudeCodeDesignSkillsGuide.description },
];

const MEDIA = "/store-preview/guides/claude-code-design-skills";
const OFFICIAL_PLUGIN_URL =
  "https://github.com/anthropics/claude-plugins-official/tree/main/plugins/frontend-design";

const picks = [
  {
    name: "frontend-design (Anthropic official)",
    href: "#frontend-design",
    bestFor:
      "Fastest visual jump on a new screen with custom typography and zero helper scripts",
    stars: "50.9k (shared plugin repo)",
  },
  {
    name: "Impeccable",
    href: "#impeccable",
    bestFor:
      "Clear enterprise status hierarchy and targeted polish verbs for existing screens",
    stars: "132.7k",
  },
  {
    name: "UI UX Pro Max",
    href: "#ui-ux-pro-max",
    bestFor:
      "Dense multi-stack layouts backed by a local palette, font, and UX catalog",
    stars: "175.6k",
  },
] as const;

const designHosts = [
  hostApp("opendesign"),
  hostApp("figcraft"),
  hostApp("t3"),
].filter((host): host is NonNullable<typeof host> => Boolean(host));

const designHostMods = [
  ...modsForApp("opendesign"),
  ...modsForApp("figcraft"),
  ...modsForApp("t3"),
];

export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="claude" title={claudeCodeDesignSkillsGuide.title}>
        <p>
          One billing screen, three design skills. On the same Harbor Cloud
          brief, <strong>Anthropic’s official</strong>{" "}
          <a href="#frontend-design">
            <code>frontend-design</code>
          </a>{" "}
          plugin made the boldest visual leap,{" "}
          <a href="#impeccable">
            <strong>Impeccable</strong>
          </a>{" "}
          produced the sharpest status hierarchy and polish workflow, and{" "}
          <a href="#ui-ux-pro-max">
            <strong>UI UX Pro Max</strong>
          </a>{" "}
          packed the tightest desktop density.
        </p>
        <p className="text-base text-[var(--b-text-secondary)]">
          Compare the live desktop and phone examples below, or jump straight to{" "}
          <a href="#frontend-design">Anthropic’s official install command</a>.
        </p>
      </TaskHero>

      <section
        aria-label="Same-prompt bakeoff walkthrough"
        className="mt-2 grid min-w-0 gap-4 border-t border-[var(--b-border-subtle)] pt-6"
      >
        <TaskClip
          title="Four Claude Code billing dashboard examples from one brief"
          src={`${MEDIA}/hero-bakeoff`}
          width={1280}
          height={800}
          caption="One full screen at a time on the same Harbor Cloud brief (declined Visa 4242, Retry payment, usage meters, and long enterprise invoice IDs): No skill, Anthropic frontend-design with live Retry payment, Impeccable, and UI UX Pro Max."
        />
      </section>

      <ClaudeDesignSkillsExplorer />

      <section
        id="summary"
        aria-labelledby="summary-heading"
        className="mt-10 grid min-w-0 gap-4 border-t border-[var(--b-border-subtle)] pt-7"
      >
        <h2
          id="summary-heading"
          className="m-0 text-2xl font-semibold tracking-tight"
        >
          Which design skill fits your job
        </h2>
        <div className="overflow-x-auto rounded-lg border border-[var(--b-border-subtle)]">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)]">
                <th className="px-3 py-2.5 font-medium sm:px-4 sm:py-3">
                  Skill
                </th>
                <th className="px-3 py-2.5 font-medium sm:px-4 sm:py-3">
                  Best for
                </th>
                <th className="px-3 py-2.5 font-medium sm:px-4 sm:py-3">
                  GitHub stars
                </th>
              </tr>
            </thead>
            <tbody>
              {picks.map((pick) => (
                <tr
                  key={pick.name}
                  className="border-b border-[var(--b-border-subtle)] last:border-b-0"
                >
                  <td className="px-3 py-3 font-medium sm:px-4">
                    <a href={pick.href}>{pick.name}</a>
                  </td>
                  <td className="px-3 py-3 text-[var(--b-text-secondary)] sm:px-4">
                    {pick.bestFor}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap text-[var(--b-text-secondary)] sm:px-4">
                    {pick.stars}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div id="frontend-design" className="scroll-mt-24">
        <TaskStep
          title="Anthropic frontend-design: boldest visual jump with zero setup"
          src={`${MEDIA}/frontend-design-flow`}
          width={1280}
          height={800}
          caption="Live interactions on Anthropic frontend-design: scrolling to long enterprise invoices, filtering to Failed, and running the Retry payment check."
        >
          <p>
            <strong>Good:</strong>{" "}
            <a
              href={OFFICIAL_PLUGIN_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              Anthropic’s official <code>frontend-design</code> plugin
            </a>{" "}
            is a single Markdown skill with no helper scripts or hooks. In this
            example run it moved farthest from generic SaaS defaults: condensed
            headings, a four-stop grace-period timeline that rotates vertically
            on phones, fifteen individual seat blocks, a hatched API usage
            projection bar, and a dark Visa card graphic.
          </p>
          <p className="text-[var(--b-text-secondary)]">
            <strong>Bad:</strong> On this build it skipped a page heading above
            the failed-payment alert and pushed Invoice history off the opening
            desktop screen. Because so many teams ship its defaults unchanged,
            its visual signature can feel recognizable unless you supply brand
            constraints.
          </p>
          <Quote
            quote={{
              text: "The Claude frontend-design skill seems pretty good too for getting better HTML+CSS.",
              emphasis: "getting better HTML+CSS",
              source: "Hacker News",
              url: "https://news.ycombinator.com/item?id=46254183",
            }}
          />
          <Quote
            quote={{
              text: 'it’s remarkable how easy it is to identify websites built with the "frontend-design" skill in Claude',
              emphasis: "easy to identify websites",
              source: "Hacker News",
              url: "https://news.ycombinator.com/item?id=48497957",
            }}
          />
          <TaskCode name="claudeDesignOfficialPlugin" label="Claude Code" />
          <TaskCode name="claudeDesignOfficialCli" label="Terminal" />
        </TaskStep>
      </div>

      <div id="impeccable" className="scroll-mt-24">
        <TaskStep
          title="Impeccable: sharpest status hierarchy and targeted UI polish"
          src={`${MEDIA}/impeccable-refine`}
          width={1280}
          height={800}
          caption="Wiping from the no-skill baseline to Impeccable (seven-day grace countdown, navy Past due plan header, blue Retry payment action), then filtering Failed invoices."
        >
          <p>
            <strong>Good:</strong>{" "}
            <a
              href="https://github.com/pbakaus/impeccable"
              target="_blank"
              rel="noopener noreferrer"
            >
              Impeccable
            </a>{" "}
            separates greenfield builds from focused refinement commands like{" "}
            <code>/impeccable polish</code>, <code>critique</code>,{" "}
            <code>audit</code>, and <code>harden</code>. In our greenfield
            example it paired a seven-day grace countdown with an explicit{" "}
            <strong>Past due</strong> header on the plan card, icon-coded
            invoice statuses, and a blue primary Retry button separated from the
            red alert. Running <code>/impeccable polish</code> on the existing
            no-skill screen kept its layout intact while softening the heavy
            alert stripe and making the mobile Retry button taller for a thumb.
          </p>
          <p className="text-[var(--b-text-secondary)]">
            <strong>Bad:</strong> In this build it stayed on system sans-serif
            rather than choosing a distinctive typeface, pushed Invoice history
            below the opening desktop screen, and ran more self-check turns than{" "}
            <code>frontend-design</code>.
          </p>
          <Quote
            quote={{
              text: "...a CLI that scans HTML/CSS/JSX for 59 deterministic anti-pattern rules. It catches the actual visual tells.",
              emphasis: "catches the actual visual tells",
              source: "Hacker News",
              url: "https://news.ycombinator.com/item?id=49294522",
            }}
          />
          <Quote
            quote={{
              text: "Even comprehensive design skills like impeccable miss filtering them out (it only detects “eyebrow chips” and not the prolific barrage of basic eyebrows.)",
              emphasis: "miss filtering them out",
              source: "Hacker News",
              url: "https://news.ycombinator.com/item?id=49533455",
            }}
          />
          <TaskCode name="claudeDesignImpeccable" label="Terminal" />
        </TaskStep>
      </div>

      <div id="ui-ux-pro-max" className="scroll-mt-24">
        <TaskStep
          title="UI UX Pro Max: compact density from a local design catalog"
          src={`${MEDIA}/ui-ux-pro-max-flow`}
          width={1280}
          height={800}
          caption="Live interactions on UI UX Pro Max: copying the Tax ID, running Retry payment, and scrolling cleanly through long enterprise invoices."
        >
          <p>
            <strong>Good:</strong>{" "}
            <a
              href="https://github.com/nextlevelbuilder/ui-ux-pro-max-skill"
              target="_blank"
              rel="noopener noreferrer"
            >
              UI UX Pro Max
            </a>{" "}
            searches local CSV catalogs (palettes, font pairings, UX rules, and
            stack guides) with zero external API calls. In this example it kept
            the tightest vertical density so Invoice history stayed visible on
            the opening desktop screen, paired a compact four-milestone deadline
            strip with a <strong>Past due</strong> badge, and added a working{" "}
            <strong>Copy</strong> button beside the Tax ID.
          </p>
          <p className="text-[var(--b-text-secondary)]">
            <strong>Bad:</strong> Took the longest to complete of the four
            example runs, requires local Python 3 for its catalog lookup, and
            looked closer to the no-skill baseline than{" "}
            <code>frontend-design</code> or Impeccable. Users have also reported
            npm CLI installs lagging behind newer repo catalog updates.
          </p>
          <Quote
            quote={{
              text: "When running the 'uipro init --ai codex' or even 'uipro update' the previous version skills are installed and not the new version.",
              emphasis: "previous version skills are installed",
              source: "GitHub",
              url: "https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/issues/353",
            }}
          />
          <TaskCode name="claudeDesignUiUxProMax" label="Claude Code" />
        </TaskStep>
      </div>

      <section
        id="designer-workflows"
        aria-labelledby="designer-workflows-heading"
        className="mt-10 grid min-w-0 gap-5 border-t border-[var(--b-border-subtle)] pt-8"
      >
        <div className="grid max-w-[74ch] gap-2">
          <h2
            id="designer-workflows-heading"
            className="m-0 text-2xl font-semibold tracking-tight"
          >
            Catch layout bugs and customize your design tools with Claude
          </h2>
          <p className="m-0 text-[var(--b-text-secondary)]">
            Skills improve the first build, but real UI bugs still show up when
            you inspect a live screen or translate button labels. Two separate
            open-source design tools let you review screens with Claude directly
            and reshape the editor itself with mods.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <article className="grid content-start gap-2 rounded-xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)] p-5">
            <h3 className="m-0 text-lg font-semibold tracking-tight">
              Tag <code>@Claude</code> on a live screen in OpenDesign
            </h3>
            <p className="m-0 text-sm leading-relaxed text-[var(--b-text-secondary)]">
              In <a href="/apps/store/opendesign/">OpenDesign</a> (local-first
              canvas, separate from Figma),{" "}
              <a href="/apps/mods/opendesign-comments/">Design feedback</a> lets
              you click a failed-payment banner or invoice row and mention{" "}
              <code>@Claude</code> in a comment without leaving the preview.
              Pair it with{" "}
              <a href="/apps/mods/opendesign-check-tap-targets/">
                Check tap targets
              </a>{" "}
              to highlight small mobile buttons before shipping.
            </p>
          </article>

          <article className="grid content-start gap-2 rounded-xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)] p-5">
            <h3 className="m-0 text-lg font-semibold tracking-tight">
              Stress-test buttons and customize UI in FigCraft
            </h3>
            <p className="m-0 text-sm leading-relaxed text-[var(--b-text-secondary)]">
              In <a href="/apps/store/figcraft/">FigCraft</a> (standalone
              desktop editor, separate from Figma), press <kbd>Alt+Shift+T</kbd>{" "}
              with{" "}
              <a href="/apps/mods/figcraft-stress-test-text/">
                Stress test text
              </a>{" "}
              to stretch labels by 35% and see if <strong>Retry payment</strong>{" "}
              clips in longer translations, or dock panels with{" "}
              <a href="/apps/mods/figcraft-classic-tools/">Classic UI</a> and
              customize the workspace further with mods.
            </p>
          </article>
        </div>
      </section>

      <div className="mt-8">
        <GuideMods
          hosts={designHosts}
          list={designHostMods}
          primaryId="opendesign"
          prompt="Check whether Retry payment clips when labels expand by 35% and highlight any button too small for a thumb on mobile."
        />
      </div>

      <section
        id="methodology"
        aria-label="Test method and prompt"
        className="mt-10 border-t border-[var(--b-border-subtle)] pt-6"
      >
        <details className="group text-sm text-[var(--b-text-secondary)]">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 font-medium text-[var(--b-text-primary)] [&::-webkit-details-marker]:hidden">
            Methodology, exact prompt, and third-party skill audit
            <IconChevronDown
              size={16}
              aria-hidden
              className="shrink-0 transition-transform group-open:rotate-180"
            />
          </summary>
          <div className="mt-3 grid max-w-[78ch] gap-3 leading-relaxed">
            <p className="m-0">
              All four builds used Claude Code 2.1.358 on the same model (
              <code>claude-sonnet-5-6</code>), effort (<code>medium</code>), and
              isolated project settings (
              <code>
                --setting-sources project --strict-mcp-config
                --no-session-persistence
              </code>
              ) so no global user skills or personal <code>CLAUDE.md</code>{" "}
              files leaked across runs. Each skill auto-triggered from
              unmodified upstream files with one example run per skill.
            </p>
            <p className="m-0">
              <strong>Shared prompt:</strong> Single self-contained{" "}
              <code>index.html</code> (inline CSS and vanilla JS) for a Harbor
              Cloud B2B SaaS billing dashboard containing a failed-payment alert
              (Visa 4242 declined Dec 28, 2026; $249.00 renewal past due; grace
              period Jan 4, 2027) with interactive Retry payment and Update card
              controls, Team Pro usage meters (14/15 seats, 842,400/1,000,000
              API requests, 68.4/100 GB storage), billing profile, 10 invoices
              including{" "}
              <code>
                Annual Team Pro + Dedicated EU-West Compute Overage - Q4
                Settlement
              </code>{" "}
              and <code>INV-2026-1201-HARBOR-ENTERPRISE-OVERAGE</code> with
              All/Paid/Failed filters, and responsive desktop (1280px+) and
              phone (390px) layouts with zero horizontal overflow.
            </p>
            <p className="m-0">
              <strong>Observed run stats (single example each):</strong> No
              skill: 11 turns, 119s, $0.31 list cost, 0px overflow, 44px Retry
              button. Anthropic <code>frontend-design</code>: 17 turns, 175s,
              $0.43, 0px overflow, 44px minimum button height. Impeccable
              (4.13.22): 21 turns, 185s, $0.48, 0px overflow, 43px minimum
              button height (separate <code>/impeccable polish</code> pass on
              the baseline file: 27 turns, 99s, $0.44, raising mobile Retry
              payment from 44px to 48px). UI UX Pro Max: 22 turns, 301s, $0.52,
              0px overflow, 43px minimum button height. GitHub star counts
              checked live on December 29, 2026 (
              <code>anthropics/claude-plugins-official</code>: 50.9k;{" "}
              <code>anthropics/skills</code> mirror: 213.4k;{" "}
              <code>pbakaus/impeccable</code>: 132.7k;{" "}
              <code>nextlevelbuilder/ui-ux-pro-max-skill</code>: 175.6k).
            </p>
            <p className="m-0">
              <strong>Third-party skill inspection:</strong> Audited all skill
              instructions and helper scripts before running. Anthropic{" "}
              <code>frontend-design</code> is pure Markdown with no scripts.
              Impeccable ships a launcher that downloads a checksum-verified
              local engine binary from GitHub releases (
              <code>engine-checksums.txt</code>). UI UX Pro Max runs pure Python
              3 standard-library BM25 search over local CSVs with zero network
              requests or shell hooks.
            </p>
          </div>
        </details>
      </section>

      <FurtherReading
        links={[
          [
            "5 Best Claude Skills for Designers (Builder.io)",
            "https://www.builder.io/blog/claude-skills-for-designers",
          ],
          ["How to write a CLAUDE.md file", "/apps/guides/claude-md/"],
          [
            "Anthropic official frontend-design plugin source",
            OFFICIAL_PLUGIN_URL,
          ],
        ]}
      />
    </TaskGuide>
  );
}
