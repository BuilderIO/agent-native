import { trackEvent } from "@agent-native/core/client/analytics";
import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  IconArrowDown,
  IconArrowRight,
  IconBuilding,
  IconCheck,
  IconCopy,
  IconDatabase,
  IconLogin2,
  IconMessageCircle,
  IconRepeat,
  IconShare2,
} from "@tabler/icons-react";
import { useId, useState, type ReactNode } from "react";
import { Link } from "react-router";

import { sendAhrefsEvent } from "../../lib/ahrefs-analytics";
import { sitePathForLocale } from "../docs-locale";
import { Button } from "../website-redesign/ds/button";
import { copyText } from "../website-redesign/ds/clipboard";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { storeMuted, storePanel } from "./store-browse";
import { listingText } from "./store-listing-copy";
import { palette, type TileTheme } from "./store-palettes";
import { StoreDisclaimer } from "./store-parts";
import { useStorePath } from "./store-site-flag";
import {
  FeatureCard,
  promoGrid,
  smallerCopies,
  StoreScreenshot,
} from "./store-tiles";

const art = "/store-preview/framework/";
const startId = "start";
const installCommand = "npx @agent-native/core@latest create my-app";
const shotFrame =
  "border border-solid border-[var(--b-border-default)] shadow-xl";
const sectionTitle =
  "m-0 text-balance text-[clamp(26px,2.6vw,36px)] font-medium leading-[1.1] tracking-[-0.035em]";

const paint = (
  swatch: Omit<TileTheme, "finish">,
  finish: TileTheme["finish"],
): TileTheme => ({ ...swatch, finish });

const cardSize = {
  before: { width: 594, height: 250 },
  after: { width: 900, height: 528 },
};

function Picture({
  name,
  width,
  height,
  sizes,
  alt,
  hero = false,
  className = "",
}: {
  name: string;
  width: number;
  height: number;
  sizes: string;
  alt: string;
  hero?: boolean;
  className?: string;
}) {
  const src = art + name + ".webp";
  return (
    <StoreScreenshot
      hero={hero}
      fetchPriority={hero ? "high" : undefined}
      src={src}
      srcSet={smallerCopies(src, width)}
      sizes={sizes}
      width={width}
      height={height}
      alt={alt}
      className={`block h-auto w-full ${className}`}
    />
  );
}

function Hero() {
  const t = useT();
  const { locale } = useLocale();
  return (
    <div className="grid items-center gap-x-12 gap-y-9 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="flex flex-col items-start gap-5">
        <h1 className="m-0 text-balance text-[clamp(42px,5.4vw,76px)] font-medium leading-[1.05] tracking-[-0.04em]">
          {t("frameworkPage.title")}
        </h1>
        <p className="m-0 max-w-[44ch] text-pretty text-lg leading-snug text-[var(--b-text-secondary)]">
          {t("frameworkPage.intro")}
        </p>
        <p className="m-0 max-w-[44ch] text-pretty text-lg leading-snug">
          {t("frameworkPage.audience")}
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="cta"
            icon={null}
            href={`#${startId}`}
            onClick={() => {
              trackEvent("click_get_started", { location: "hero" });
              sendAhrefsEvent("hero_get_started_click");
            }}
          >
            {t("frameworkPage.start")}
          </Button>
          <Button
            variant="secondary"
            href={sitePathForLocale("/docs/getting-started", locale)}
          >
            {t("common.readDocs")}
          </Button>
        </div>
      </div>
      <figure className="m-0 flex flex-col gap-3">
        <div dir="ltr" className="relative pb-8 ps-[22.5%]">
          <Picture
            hero
            name="orders"
            width={1920}
            height={1046}
            sizes="(min-width: 1024px) 510px, 72vw"
            alt={t("frameworkPage.ordersAlt")}
            className={`rounded-xl ${shotFrame}`}
          />
          <div className="absolute bottom-0 start-0 w-[24%]">
            <Picture
              hero
              name="orders-phone"
              width={780}
              height={1500}
              sizes="(min-width: 1024px) 155px, 24vw"
              alt={t("frameworkPage.ordersPhoneAlt")}
              className={`rounded-[clamp(10px,1.4vw,18px)] ${shotFrame}`}
            />
          </div>
        </div>
        <figcaption className="text-end text-sm">
          {t("frameworkPage.ordersCaption")}
        </figcaption>
      </figure>
    </div>
  );
}

function WayCard({
  to,
  theme,
  title,
  body,
  children,
}: {
  to: string;
  theme: TileTheme;
  title: string;
  body: string;
  children: ReactNode;
}) {
  const here = to.startsWith("#");
  const Arrow = here ? IconArrowDown : IconArrowRight;
  const className =
    "store-poster group flex h-full flex-col overflow-hidden rounded-2xl no-underline hover:no-underline";
  const inside = (
    <>
      <span className="flex flex-col gap-1.5 p-6 pb-5">
        <span className="flex items-center justify-between gap-3 text-2xl font-bold leading-tight tracking-[-0.035em]">
          {title}
          <Arrow
            size={22}
            aria-hidden
            className={`shrink-0 motion-safe:transition-transform ${here ? "motion-safe:group-hover:translate-y-1" : "motion-safe:group-hover:translate-x-1 rtl:rotate-180"}`}
          />
        </span>
        <span className="text-pretty text-[15px] leading-snug">{body}</span>
      </span>
      <span className="mx-6 mt-auto block aspect-[2/1] overflow-hidden rounded-t-lg shadow-[0_9px_24px_#0003]">
        {children}
      </span>
    </>
  );
  return here ? (
    <a
      href={to}
      data-art={theme.finish}
      style={theme.style}
      className={className}
    >
      {inside}
    </a>
  ) : (
    <Link
      data-an-prefetch="viewport"
      to={to}
      data-art={theme.finish}
      style={theme.style}
      className={className}
    >
      {inside}
    </Link>
  );
}

function Ways() {
  const t = useT();
  const path = useStorePath();
  const sizes = "(min-width: 768px) 30vw, 90vw";
  const crop = "block size-full object-cover object-top";
  return (
    <Section
      title={t("frameworkPage.waysTitle")}
      body={t("frameworkPage.waysBody")}
    >
      <ul className="m-0 grid list-none gap-4 p-0 md:grid-cols-3">
        <li>
          <WayCard
            to={path("/apps")}
            theme={paint(palette.teal, "sorbet")}
            title={t("frameworkPage.appsTitle")}
            body={t("frameworkPage.appsBody")}
          >
            <StoreScreenshot
              hero
              src="/store-preview/apps/photocraft-960.webp"
              srcSet={smallerCopies(
                "/store-preview/apps/photocraft.webp",
                1920,
              )}
              sizes={sizes}
              alt=""
              className={crop}
            />
          </WayCard>
        </li>
        <li>
          <WayCard
            to={path("/apps/mods")}
            theme={paint(palette.purple, "aurora")}
            title={t("frameworkPage.modsTitle")}
            body={t("frameworkPage.modsBody")}
          >
            <StoreScreenshot
              hero
              src="/store-preview/mods/photocraft-darkroom-after-960.webp"
              srcSet={smallerCopies(
                "/store-preview/mods/photocraft-darkroom-after.webp",
                1920,
              )}
              sizes={sizes}
              alt=""
              className={crop}
            />
          </WayCard>
        </li>
        <li>
          <WayCard
            to={`#${startId}`}
            theme={paint(palette.gold, "ribbon")}
            title={t("frameworkPage.buildTitle")}
            body={t("frameworkPage.buildBody")}
          >
            <StoreScreenshot
              hero
              src={art + "orders-close-960.webp"}
              srcSet={smallerCopies(art + "orders-close.webp", 1264)}
              sizes={sizes}
              alt=""
              className={crop}
            />
          </WayCard>
        </li>
      </ul>
    </Section>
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

function Ask({ children }: { children: ReactNode }) {
  return (
    <p className="m-0 w-fit max-w-full self-end rounded-[20px] rounded-ee-md bg-[#2563eb] px-4 py-2.5 text-pretty text-base font-medium leading-snug text-white">
      {children}
    </p>
  );
}

function ChangeOnce() {
  const t = useT();
  const theme = paint(palette.rose, "silk");
  return (
    <Section
      title={t("frameworkPage.changeTitle")}
      body={t("frameworkPage.changeBody")}
    >
      <div
        data-art={theme.finish}
        style={theme.style}
        className="store-poster grid items-center gap-x-10 gap-y-8 overflow-hidden rounded-2xl p-6 sm:p-9 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]"
      >
        <div className="flex flex-col gap-6">
          <Ask>{t("frameworkPage.changeAsk")}</Ask>
          <div className="grid grid-cols-2 items-end gap-4 lg:grid-cols-1">
            {(["before", "after"] as const).map((step) => (
              <figure key={step} className="m-0 flex flex-col gap-2">
                <figcaption className="text-sm font-semibold">
                  {t(`frameworkPage.${step}`)}
                </figcaption>
                <Picture
                  name={`order-${step}`}
                  {...cardSize[step]}
                  sizes="(min-width: 1024px) 340px, 44vw"
                  alt={t(`frameworkPage.${step}Alt`)}
                  className="drop-shadow-xl"
                />
              </figure>
            ))}
          </div>
        </div>
        <div dir="ltr" className="relative ps-[5%] pb-[6%]">
          <Picture
            name="orders-after"
            width={1920}
            height={1125}
            sizes="(min-width: 1024px) 680px, 80vw"
            alt={t("frameworkPage.afterDesktopAlt")}
            className="rounded-xl shadow-xl"
          />
          <div className="absolute bottom-0 start-0 w-[21%]">
            <Picture
              name="orders-after-phone"
              width={780}
              height={1500}
              sizes="(min-width: 1024px) 190px, 22vw"
              alt={t("frameworkPage.afterPhoneAlt")}
              className="rounded-[clamp(10px,1.6vw,20px)] shadow-xl"
            />
          </div>
        </div>
      </div>
    </Section>
  );
}

function Panel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col gap-4 rounded-2xl border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-raised)] p-6">
      <h3 className="m-0 text-base font-semibold">{label}</h3>
      {children}
    </div>
  );
}

const actionDescription = "Move a cake order to To bake, Decorating or Ready."; // i18n-ignore: code sample
const actionCode = `export default defineAction({
  description: "${actionDescription}",
  schema: z.object({ id: z.string(), stage: z.enum(stages) }),
  run: ({ id, stage }) => moveOrder(id, stage),
});`;

function TwoWays() {
  const t = useT();
  return (
    <Section
      title={t("frameworkPage.agentsTitle")}
      body={t("frameworkPage.agentsBody")}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Panel label={t("frameworkPage.youPress")}>
          <div dir="ltr" className="relative mx-auto w-full max-w-[380px]">
            <Picture
              name="order-after"
              {...cardSize.after}
              sizes="380px"
              alt={t("frameworkPage.youPressAlt")}
            />
            <span
              aria-hidden
              className="absolute start-[88.3%] top-[83%] size-9 -translate-1/2 rounded-full border-[3px] border-solid border-[#2563eb]"
            />
          </div>
        </Panel>
        <Panel label={t("frameworkPage.youAsk")}>
          <div className="flex flex-col gap-3">
            <Ask>{t("frameworkPage.moveAsk")}</Ask>
            <p className="m-0 w-fit max-w-[92%] rounded-[20px] rounded-es-md bg-[color-mix(in_srgb,currentColor_9%,transparent)] px-4 py-2.5 text-pretty text-base leading-snug">
              {t("frameworkPage.moveReply")}
            </p>
          </div>
        </Panel>
        <div className="max-lg:order-1 md:max-lg:col-span-2 lg:col-span-2">
          <Panel label={t("frameworkPage.codeTitle")}>
            <p className="m-0 text-pretty text-base leading-snug text-[var(--b-text-secondary)]">
              {t("frameworkPage.codeBody")}
            </p>
            <pre
              dir="ltr"
              className="m-0 overflow-x-auto rounded-xl border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-inset)] p-5 text-start font-[family-name:var(--b-font-mono)] text-sm leading-6"
            >
              <code>{actionCode}</code>
            </pre>
          </Panel>
        </div>
        <div className="md:max-lg:col-span-2 lg:col-start-3 lg:row-span-2 lg:row-start-1">
          <Panel label={t("frameworkPage.sameResult")}>
            <Picture
              name="orders-ready"
              width={646}
              height={1090}
              sizes="360px"
              alt={t("frameworkPage.sameResultAlt")}
              className="mx-auto max-w-[360px] rounded-xl"
            />
          </Panel>
        </div>
      </div>
    </Section>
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
    image: "/store-preview/apps/clips.webp",
    width: 1200,
    height: 750,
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
      <div className={promoGrid}>
        {builtApps.map((app) => (
          <FeatureCard
            key={app.id}
            to={path("/apps/store/" + app.id)}
            theme={app.theme}
            name={app.name}
            summary={
              app.id === "design"
                ? t("siteContent.topics.design")
                : listingText(app.id, t).tagline
            }
            image={app.image}
            dimensions={{ width: app.width, height: app.height }}
            badge={<StatusPill early={"early" in app} />}
            action={t("store.view")}
          />
        ))}
      </div>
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
  const [copied, setCopied] = useState(false);
  const Icon = copied ? IconCheck : IconCopy;
  return (
    <div
      className={`flex items-start gap-3 rounded-xl border border-solid ${multiline ? "flex-col" : "max-sm:flex-col"} border-[var(--b-border-default)] bg-[var(--b-bg-inset)] p-4`}
    >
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
          className="min-w-0 flex-1 text-start font-[family-name:var(--b-font-mono)] text-sm leading-6 [overflow-wrap:anywhere]"
        >
          {text}
        </code>
      )}
      <button
        type="button"
        aria-label={label}
        onClick={() =>
          void copyText(text).then((ok) => {
            if (!ok) return;
            setCopied(true);
            onCopy();
            setTimeout(() => setCopied(false), 2000);
          })
        }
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

const included = [
  ["signIn", IconLogin2],
  ["teams", IconBuilding],
  ["sharing", IconShare2],
  ["database", IconDatabase],
  ["chat", IconMessageCircle],
  ["schedules", IconRepeat],
] as const;

function Start() {
  const t = useT();
  const { locale } = useLocale();
  const docs = (page: string) => sitePathForLocale("/docs/" + page, locale);
  return (
    <Section
      id={startId}
      title={t("frameworkPage.startTitle")}
      body={t("frameworkPage.startBody")}
    >
      <ul className="m-0 grid list-none grid-cols-2 gap-x-6 gap-y-4 p-0 text-[15px] md:grid-cols-3">
        {included.map(([key, Icon]) => (
          <li key={key} className="flex items-center gap-2.5">
            <Icon
              size={20}
              aria-hidden
              className="shrink-0 text-[var(--b-text-secondary)]"
            />
            {t(`frameworkPage.included.${key}`)}
          </li>
        ))}
      </ul>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel label={t("frameworkPage.withAgent")}>
          <CopyRow
            multiline
            label={t("siteContent.copyPrompt")}
            text={t("frameworkPage.prompt")}
            onCopy={() => trackEvent("copy_framework_prompt", {})}
          />
          <p className={storeMuted}>{t("frameworkPage.withAgentNote")}</p>
        </Panel>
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
          <div className="mt-auto flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
            <Link to={docs("getting-started")} className="underline">
              {t("frameworkPage.linkStart")}
            </Link>
            <Link to={docs("deploy-an-app")} className="underline">
              {t("frameworkPage.linkDeploy")}
            </Link>
            <a
              href="https://github.com/BuilderIO/agent-native"
              className="underline"
            >
              GitHub
            </a>
          </div>
        </Panel>
      </div>
    </Section>
  );
}

export function FrameworkPage() {
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges">
        <GridInner className={storePanel + " gap-16!"}>
          <Hero />
          <Ways />
          <ChangeOnce />
          <TwoWays />
          <BuiltWith />
          <Start />
        </GridInner>
      </PageSection>
      <StoreDisclaimer />
    </div>
  );
}
