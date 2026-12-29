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
      "Fastest way to make a new screen look less generic, with zero helper scripts",
    stars: "50.9k (shared plugin repo)",
  },
  {
    name: "Impeccable",
    href: "#impeccable",
    bestFor:
      "Clear enterprise status hierarchy plus targeted commands for improving existing screens",
    stars: "132.7k",
  },
  {
    name: "UI UX Pro Max",
    href: "#ui-ux-pro-max",
    bestFor:
      "Teams that want a searchable local catalog of palettes and font pairings (weakest visual upgrade in this test)",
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
          Plain Claude Code already builds a solid billing page on its own. To
          make it look less generic, start with{" "}
          <a href="#frontend-design">
            <strong>
              Anthropic’s official <code>frontend-design</code>
            </strong>
          </a>
          : it changed the look most in our test. Choose{" "}
          <a href="#impeccable">
            <strong>Impeccable</strong>
          </a>{" "}
          if you also want commands for improving a page you already have, or{" "}
          <a href="#ui-ux-pro-max">
            <strong>UI UX Pro Max</strong>
          </a>{" "}
          if you want its searchable palette and font catalog.
        </p>
        <p className="text-base text-[var(--b-text-secondary)]">
          Compare the desktop and phone examples below, or jump straight to{" "}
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
          caption="The same billing page, built four ways: No skill, Anthropic frontend-design, Impeccable, and UI UX Pro Max."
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
          title="Anthropic frontend-design: biggest visual upgrade with zero setup"
          src={`${MEDIA}/frontend-design-flow`}
          width={1280}
          height={800}
          caption="Live interactions on Anthropic frontend-design: scrolling to long enterprise invoices, filtering to Failed, and running Retry payment."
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
            example run it moved farthest from default SaaS styling, adding
            condensed headings, a custom grace-period timeline, and bespoke
            usage meters.
          </p>
          <p className="text-[var(--b-text-secondary)]">
            <strong>Bad:</strong> On this build it skipped a page heading above
            the failed-payment alert and pushed Invoice history off the opening
            desktop screen. Its look can feel recognizable unless you give it
            your brand.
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
              emphasis: "how easy it is to identify websites",
              source: "Hacker News",
              url: "https://news.ycombinator.com/item?id=48497957",
            }}
          />
          <TaskCode name="claudeDesignOfficialPlugin" label="Claude Code" />
        </TaskStep>
      </div>

      <div id="impeccable" className="scroll-mt-24">
        <TaskStep
          title="Impeccable: clear status hierarchy and targeted polish commands"
          src={`${MEDIA}/impeccable-refine`}
          width={1280}
          height={800}
          caption="First: wiping from the no-skill baseline (left) to a from-scratch Impeccable build (right). Second: running /impeccable polish on the same no-skill phone screen made small targeted fixes (cleaner alert border, top-aligned icon, taller Retry button)."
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
            pairs greenfield builds with focused commands like{" "}
            <code>/impeccable polish</code>, <code>critique</code>,{" "}
            <code>audit</code>, and <code>harden</code>. In our from-scratch
            example it added a seven-day grace countdown, a navy{" "}
            <strong>Past due</strong> header on the plan card, and a blue Retry
            button separated from the red alert. Running{" "}
            <code>/impeccable polish</code> on the already-clean no-skill page
            made small, conservative changes here: a cleaner alert border, a
            top-aligned mobile icon, and a taller Retry button for a thumb.
          </p>
          <p className="text-[var(--b-text-secondary)]">
            <strong>Bad:</strong> In this build it stayed on system sans-serif,
            pushed Invoice history below the opening desktop screen, and took
            more self-check turns than <code>frontend-design</code>.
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
          title="UI UX Pro Max: searchable local catalog, smallest visual change"
          src={`${MEDIA}/ui-ux-pro-max-flow`}
          width={1280}
          height={800}
          caption="UI UX Pro Max build: triggering Retry payment to show the declined retry status, then scrolling down to the long enterprise invoice rows."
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
            stack guides) with zero external API calls. Pick it if you want that
            lookup catalog; in this example it added a four-milestone deadline
            strip and a <strong>Past due</strong> badge to the plan card.
          </p>
          <p className="text-[var(--b-text-secondary)]">
            <strong>Bad:</strong> Weakest pick in this test: it took the longest
            to finish, requires local Python 3 for its catalog search, and
            looked closest to plain Claude Code (where Invoice history already
            starts at nearly the same height). Users have also reported npm CLI
            installs lagging behind newer repo catalog updates.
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
