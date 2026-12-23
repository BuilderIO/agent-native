import { trackEvent } from "@agent-native/core/client/analytics";
import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  IconCheck,
  IconCode,
  IconCopy,
  IconDatabase,
  IconEye,
  IconLogin2,
  IconMessage,
  IconRepeat,
} from "@tabler/icons-react";
import { useId, useState, type ReactNode } from "react";
import { Link } from "react-router";

import { sendAhrefsEvent } from "../../lib/ahrefs-analytics";
import { sitePathForLocale } from "../docs-locale";
import { Button } from "../website-redesign/ds/button";
import { copyText } from "../website-redesign/ds/clipboard";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { ActionDiagram, Code } from "./framework-action";
import { storeMuted, storePanel } from "./store-browse";
import { clipsPreviews } from "./store-content";
import { listingText } from "./store-listing-copy";
import { palette, type TileTheme } from "./store-palettes";
import { StoreDisclaimer } from "./store-parts";
import { Rail } from "./store-rail";
import { useStorePath } from "./store-site-flag";
import { FeatureCard } from "./store-tiles";

const art = "/store-preview/framework/";
const startId = "start";
const installCommand = "npx @agent-native/core@latest create my-app";
const github = "https://github.com/BuilderIO/agent-native";
const sectionTitle =
  "m-0 text-balance text-[clamp(28px,3vw,42px)] font-medium leading-[1.08] tracking-[-0.035em]";
const textLink = "font-medium underline underline-offset-4 hover:opacity-75";

const paint = (
  swatch: Omit<TileTheme, "finish">,
  finish: TileTheme["finish"],
): TileTheme => ({ ...swatch, finish });

function useCopied() {
  const [copied, setCopied] = useState(false);
  return {
    copied,
    copy: (text: string, onCopy: () => void) =>
      void copyText(text).then((ok) => {
        if (!ok) return;
        setCopied(true);
        onCopy();
        setTimeout(() => setCopied(false), 2000);
      }),
  };
}

function Hero() {
  const t = useT();
  const { locale } = useLocale();
  const command = useCopied();
  const prompt = useCopied();
  const CommandIcon = command.copied ? IconCheck : IconCopy;
  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <h1 className="m-0 max-w-[24ch] text-balance text-[clamp(38px,4.8vw,66px)] font-medium leading-[1.04] tracking-[-0.045em]">
        {t("frameworkPage.title")}
      </h1>
      <p className="m-0 max-w-[66ch] text-balance text-lg leading-relaxed text-[var(--b-text-secondary)]">
        {t("frameworkPage.intro")}
      </p>
      <div className="flex max-w-full flex-wrap items-stretch justify-center gap-3">
        <Button
          variant="cta"
          icon={null}
          href={sitePathForLocale("/docs/getting-started", locale)}
          onClick={() => {
            trackEvent("click_get_started", { location: "hero" });
            sendAhrefsEvent("hero_get_started_click");
          }}
        >
          {t("frameworkPage.start")}
        </Button>
        <button
          type="button"
          aria-label={t("homepage.install.copyCommand")}
          onClick={() =>
            command.copy(installCommand, () => {
              trackEvent("copy_install_command", { command: installCommand });
              sendAhrefsEvent("hero_npx_copy_click");
            })
          }
          className="flex min-h-11 max-w-full cursor-pointer items-center gap-3 rounded-[var(--b-radius)] border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-raised)] px-4 py-2 font-[family-name:var(--b-font-mono)] text-sm text-[var(--b-text-primary)] hover:border-[var(--b-text-secondary)] max-sm:text-xs"
        >
          <span dir="ltr" className="[overflow-wrap:anywhere]">
            {installCommand}
          </span>
          <CommandIcon size={16} aria-hidden className="shrink-0" />
          <span className="sr-only" aria-live="polite">
            {command.copied ? t("common.copied") : ""}
          </span>
        </button>
      </div>
      <p className="m-0 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[15px] text-[var(--b-text-secondary)]">
        <button
          type="button"
          onClick={() =>
            prompt.copy(t("frameworkPage.prompt"), () =>
              trackEvent("copy_framework_prompt", { location: "hero" }),
            )
          }
          className={`cursor-pointer border-0 bg-transparent p-0 text-[var(--b-text-primary)] ${textLink}`}
        >
          <span aria-live="polite">
            {t(prompt.copied ? "common.copied" : "frameworkPage.copyPrompt")}
          </span>
        </button>
        <Link
          to={sitePathForLocale("/docs/actions-package-next", locale)}
          className="text-[var(--b-text-secondary)] underline underline-offset-4 hover:text-[var(--b-text-primary)]"
        >
          {t("frameworkPage.existingShort")}
        </Link>
        <a
          href={github}
          className="text-[var(--b-text-secondary)] underline underline-offset-4 hover:text-[var(--b-text-primary)]"
        >
          {t("frameworkPage.license")}
        </a>
      </p>
    </div>
  );
}

function Section({
  title,
  body,
  id,
  children,
}: {
  title: string;
  body?: ReactNode;
  id?: string;
  children: ReactNode;
}) {
  const heading = useId();
  return (
    <section
      id={id}
      aria-labelledby={heading}
      className="flex scroll-mt-24 flex-col gap-6"
    >
      <div className="flex flex-col gap-3">
        <h2 id={heading} className={sectionTitle}>
          {title}
        </h2>
        {body && (
          <p className="m-0 max-w-[62ch] text-pretty text-lg leading-snug text-[var(--b-text-secondary)]">
            {body}
          </p>
        )}
      </div>
      {children}
    </section>
  );
}

const included = [
  ["chat", IconMessage],
  ["screen", IconEye],
  ["signIn", IconLogin2],
  ["database", IconDatabase],
  ["schedules", IconRepeat],
  ["coding", IconCode],
] as const;

function Included() {
  const t = useT();
  return (
    <Section
      title={t("frameworkPage.includedTitle")}
      body={t("frameworkPage.includedBody")}
    >
      <ul className="m-0 grid list-none gap-x-10 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {included.map(([key, Icon]) => (
          <li
            key={key}
            className="flex flex-col gap-2 border-t border-solid border-[var(--b-border-default)] pt-5 pb-8"
          >
            <Icon size={24} stroke={1.75} aria-hidden />
            <h3 className="m-0 mt-2 text-lg font-semibold tracking-[-0.015em]">
              {t(`frameworkPage.included.${key}`)}
            </h3>
            <p className="m-0 text-pretty text-base leading-relaxed text-[var(--b-text-secondary)]">
              {t(`frameworkPage.included.${key}Body`)}
            </p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

const nextDocs = "https://nextjs.org/docs/app/";
const compared = [
  ["call", nextDocs + "getting-started/mutating-data"],
  ["agents", "https://github.com/vercel-labs/mcp-handler"],
  ["chat"],
  ["signIn", nextDocs + "guides/authentication"],
  ["database"],
  ["server", nextDocs + "getting-started/server-and-client-components"],
  ["age"],
] as const;

function Compare() {
  const t = useT();
  const { locale } = useLocale();
  const cell =
    "border-t border-solid border-[var(--b-border-default)] py-4 pe-5 text-start align-top text-pretty text-base leading-snug";
  return (
    <Section
      title={t("frameworkPage.compareTitle")}
      body={t("frameworkPage.compareBody")}
    >
      <table className="w-full border-collapse max-sm:block">
        <thead className="max-sm:sr-only">
          <tr>
            <td className="w-[32%] pb-3" />
            <th scope="col" className="w-[34%] pb-3 text-start font-semibold">
              Agent-Native
            </th>
            <th scope="col" className="pb-3 text-start font-semibold">
              Next.js
            </th>
          </tr>
        </thead>
        <tbody className="max-sm:block">
          {compared.map(([key, href]) => {
            const next = t(`frameworkPage.compare.${key}Next`);
            return (
              <tr
                key={key}
                className="max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-4"
              >
                <th
                  scope="row"
                  className={`${cell} font-normal text-[var(--b-text-secondary)] max-sm:col-span-2 max-sm:pb-1.5 max-sm:text-sm`}
                >
                  {t(`frameworkPage.compare.${key}`)}
                </th>
                <td
                  className={`${cell} font-medium max-sm:border-t-0 max-sm:pt-0`}
                >
                  <Name>Agent-Native</Name>
                  {t(`frameworkPage.compare.${key}Ours`)}
                </td>
                <td className={`${cell} max-sm:border-t-0 max-sm:pt-0`}>
                  <Name>Next.js</Name>
                  {href ? (
                    <a
                      href={href}
                      className="underline decoration-[var(--b-border-default)] underline-offset-4 hover:decoration-current"
                    >
                      {next}
                    </a>
                  ) : (
                    next
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="grid gap-x-12 gap-y-8 pt-2 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <h3 className="m-0 text-xl font-semibold tracking-[-0.02em]">
            {t("frameworkPage.otherTitle")}
          </h3>
          <p className="m-0 text-pretty text-base leading-relaxed text-[var(--b-text-secondary)]">
            {t("frameworkPage.otherBody")}
          </p>
          <p className="m-0 flex gap-5 pt-1 text-base">
            <a href="https://nextjs.org/docs" className={textLink}>
              Next.js
            </a>
            <a href="https://docs.astro.build" className={textLink}>
              Astro
            </a>
          </p>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <h3 className="m-0 text-xl font-semibold tracking-[-0.02em]">
            {t("frameworkPage.existingTitle")}
          </h3>
          <p className="m-0 text-pretty text-base leading-relaxed text-[var(--b-text-secondary)]">
            {t("frameworkPage.existingBody")}
          </p>
          <Code sample="existing" className="my-2" />
          <Link
            to={sitePathForLocale("/docs/actions-package-next", locale)}
            className={`w-fit text-base ${textLink}`}
          >
            {t("frameworkPage.existingLink")}
          </Link>
        </div>
      </div>
    </Section>
  );
}

function Name({ children }: { children: string }) {
  return (
    <span
      aria-hidden
      className="block pb-0.5 text-xs font-normal text-[var(--b-text-secondary)] sm:hidden"
    >
      {children}
    </span>
  );
}

const tools = {
  ui: [
    ["React 19", "https://react.dev"],
    ["React Router 8", "https://reactrouter.com"],
    ["Tailwind CSS 4", "https://tailwindcss.com"],
  ],
  server: [
    ["Vite 8", "https://vite.dev"],
    ["Nitro 3", "https://nitro.build"],
  ],
  data: [
    ["Drizzle", "https://orm.drizzle.team"],
    ["PostgreSQL", "https://www.postgresql.org"],
  ],
  signIn: [["Better Auth", "https://better-auth.com"]],
} as const;

function Stack() {
  const t = useT();
  const label = "m-0 text-sm text-[var(--b-text-secondary)]";
  return (
    <Section
      title={t("frameworkPage.stackTitle")}
      body={t("frameworkPage.stackBody")}
    >
      <dl className="m-0 grid grid-cols-2 gap-x-10 border-t border-solid border-[var(--b-border-default)] lg:grid-cols-4">
        {(Object.keys(tools) as (keyof typeof tools)[]).map((key) => (
          <div key={key} className="flex flex-col gap-2 py-6">
            <dt className={label}>{t(`frameworkPage.stack.${key}`)}</dt>
            {tools[key].map(([name, href]) => (
              <dd
                key={name}
                className="m-0 text-xl font-medium tracking-[-0.02em]"
              >
                <a
                  href={href}
                  className="text-[var(--b-text-primary)] no-underline hover:underline hover:underline-offset-4"
                >
                  {name}
                </a>
              </dd>
            ))}
          </div>
        ))}
      </dl>
      <dl className="m-0 grid gap-x-10 border-t border-solid border-[var(--b-border-default)] md:grid-cols-3">
        {(["model", "database", "host"] as const).map((key) => (
          <div key={key} className="flex flex-col gap-2 py-6 max-md:py-4">
            <dt className={label}>{t(`frameworkPage.stack.${key}`)}</dt>
            <dd className="m-0 text-pretty text-base leading-relaxed">
              {t(`frameworkPage.stack.${key}Body`)}
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

function Panel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col gap-4 rounded-2xl border border-solid border-[var(--b-border-default)] p-6">
      <h3 className="m-0 text-base font-semibold">{label}</h3>
      {children}
    </div>
  );
}

function StatusPill({ early }: { early?: boolean }) {
  const t = useT();
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[13px] font-semibold text-[#111827] shadow-lg">
      <span
        aria-hidden
        className={`size-2 rounded-full ${early ? "bg-amber-500" : "bg-emerald-500"}`}
      />
      {t(early ? "frameworkPage.early" : "frameworkPage.live")}
    </span>
  );
}

const builtApps = [
  {
    id: "clips",
    name: "Clips", // i18n-ignore: product name
    image: clipsPreviews[0].src,
    width: clipsPreviews[0].width,
    height: clipsPreviews[0].height,
    theme: paint(palette.purple, "ribbon"),
  },
  {
    id: "design",
    name: "Design", // i18n-ignore: product name
    image: "/store-preview/apps/design.webp",
    width: 1200,
    height: 750,
    theme: paint(palette.green, "aurora"),
  },
  {
    id: "mail",
    name: "Mail", // i18n-ignore: product name
    image: art + "mail.webp",
    width: 840,
    height: 525,
    theme: paint(palette.blue, "silk"),
    early: true,
  },
  {
    id: "calendar",
    name: "Calendar", // i18n-ignore: product name
    image: art + "calendar.webp",
    width: 1160,
    height: 725,
    theme: paint(palette.coral, "sorbet"),
    early: true,
  },
] as const;

function BuiltWith() {
  const t = useT();
  const path = useStorePath();
  return (
    <Section
      title={t("frameworkPage.builtTitle")}
      body={t("frameworkPage.builtBody")}
    >
      <Rail>
        {builtApps.map((app) => (
          <FeatureCard
            key={app.id}
            to={path("/apps/store/" + app.id)}
            theme={app.theme}
            name={app.name}
            summary={
              app.id === "design"
                ? t("frameworkPage.designBody")
                : listingText(app.id, t).tagline
            }
            image={app.image}
            imageAlt={app.id === "clips" ? t("store.clipsChaptersAlt") : ""}
            dimensions={{ width: app.width, height: app.height }}
            badge={<StatusPill early={"early" in app} />}
            action={t("store.view")}
          />
        ))}
      </Rail>
    </Section>
  );
}

function CopyRow({
  label,
  text,
  multiline,
  onCopy,
}: {
  label: string;
  text: string;
  multiline?: boolean;
  onCopy: () => void;
}) {
  const t = useT();
  const { copied, copy } = useCopied();
  const Icon = copied ? IconCheck : IconCopy;
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-inset)] p-4">
      {multiline ? (
        <p className="m-0 min-w-0 text-pretty text-base leading-relaxed">
          {text.split(/(https:[!-~]+)/).map((part, index) =>
            index % 2 ? (
              <span
                key={part}
                dir="ltr"
                className="font-[family-name:var(--b-font-mono)] text-[13px] [overflow-wrap:anywhere] sm:inline-block"
              >
                {part}
              </span>
            ) : (
              part
            ),
          )}
        </p>
      ) : (
        <code
          dir="ltr"
          className="text-start font-[family-name:var(--b-font-mono)] text-sm leading-6 [overflow-wrap:anywhere]"
        >
          {text}
        </code>
      )}
      <button
        type="button"
        aria-label={label}
        onClick={() => copy(text, onCopy)}
        className="inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-0 bg-[var(--fg)] px-3.5 text-sm font-semibold text-[var(--bg)] hover:opacity-85"
      >
        <Icon size={15} aria-hidden />
        <span aria-live="polite">
          {t(copied ? "common.copied" : "frameworkPage.copy")}
        </span>
      </button>
    </div>
  );
}

function Start() {
  const t = useT();
  const { locale } = useLocale();
  const path = useStorePath();
  const docs = (page: string) => sitePathForLocale("/docs/" + page, locale);
  return (
    <Section
      id={startId}
      title={t("frameworkPage.startTitle")}
      body={t("frameworkPage.startBody")}
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel label={t("frameworkPage.withTerminal")}>
          <CopyRow
            label={t("homepage.install.copyCommand")}
            text={installCommand}
            onCopy={() => {
              trackEvent("copy_install_command", { command: installCommand });
              sendAhrefsEvent("footer_npx_copy_click");
            }}
          />
          <p className={storeMuted}>{t("frameworkPage.withTerminalNote")}</p>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
            <Link to={docs("getting-started")} className="underline">
              {t("frameworkPage.linkStart")}
            </Link>
            <Link to={docs("deploy-an-app")} className="underline">
              {t("frameworkPage.linkDeploy")}
            </Link>
            <a href={github} className="underline">
              GitHub
            </a>
          </div>
        </Panel>
        <Panel label={t("frameworkPage.withAgent")}>
          <CopyRow
            multiline
            label={t("siteContent.copyPrompt")}
            text={t("frameworkPage.prompt")}
            onCopy={() => trackEvent("copy_framework_prompt", {})}
          />
          <p className={storeMuted}>{t("frameworkPage.withAgentNote")}</p>
        </Panel>
      </div>
      <p className="m-0 flex flex-wrap items-baseline gap-x-5 gap-y-2 border-t border-solid border-[var(--b-border-default)] pt-6 text-base">
        <span className="text-[var(--b-text-secondary)]">
          {t("frameworkPage.otherWays")}
        </span>
        <Link to={path("/apps")} className={textLink}>
          {t("frameworkPage.browseApps")}
        </Link>
        <Link to={path("/apps/mods")} className={textLink}>
          {t("frameworkPage.browseMods")}
        </Link>
      </p>
    </Section>
  );
}

export function FrameworkPage() {
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges">
        <GridInner className={storePanel + " gap-20! lg:gap-28!"}>
          <div className="flex flex-col gap-12">
            <Hero />
            <ActionDiagram />
          </div>
          <Included />
          <Compare />
          <Stack />
          <BuiltWith />
          <Start />
        </GridInner>
      </PageSection>
      <StoreDisclaimer />
    </div>
  );
}
