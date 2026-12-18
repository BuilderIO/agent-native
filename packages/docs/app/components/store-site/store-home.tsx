import { useT } from "@agent-native/core/client/i18n";
import {
  IconArrowUpRight,
  IconBrandAppleFilled,
  IconBrandGithub,
  IconBrandMeta,
} from "@tabler/icons-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { Button } from "../website-redesign/ds/button";
import {
  GridCols,
  GridInner,
  PageSection,
} from "../website-redesign/page-grid";
import { AdaptWord } from "./home-adapt-word";
import { Fingerprint } from "./home-fingerprint";
import { AppPlayer, FeatureRow, LiveFilm } from "./home-media";
import { DirectRoute, ManualRoute } from "./home-routes";
import { apps } from "./store-content";
import { useDesktopDownloadPath, useStorePath } from "./store-site-flag";
import { AppIcon } from "./store-tiles";

import "./home.css";

// oracle-change(packages/docs/app/components/store-site/store-demo-playback.test.tsx): the scripted homepage demo it covered is replaced by recorded videos.
const SOURCE_URL = "https://github.com/BuilderIO/agent-native-desktop";
const CATALOG = [
  "t3",
  "excalidraw",
  "figcraft",
  "open-webui",
  "zed",
  "ghostty",
  "appflowy",
  "zen",
].map((id) => {
  const app = apps.find((entry) => entry.id === id);
  if (!app) throw new Error(`Homepage app ${id} is missing from the Store`);
  return app;
});

const h2 =
  "m-0 text-balance font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-heading-2)] font-medium leading-[1.1] tracking-[-0.02em] text-[var(--b-text-primary)]";
const lead =
  "m-0 font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-1)] leading-[1.35] text-[var(--b-text-secondary)]";
const rule = "border-t border-solid border-[var(--b-border-subtle)]";
const btn =
  "font-[family-name:var(--b-font-sans)]! font-medium! tracking-[-0.01em]!";
const h3 =
  "m-0 text-balance font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-heading-2)] font-medium leading-[1.1] tracking-[-0.02em] text-[var(--b-text-primary)]";

function around(text: string, token: string, node: ReactNode) {
  const at = text.indexOf(token);
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      {node}
      {text.slice(at + token.length)}
    </>
  );
}

function Spacer() {
  return (
    <PageSection as="div" aria-hidden="true">
      <GridInner className={`${rule} h-[var(--spacing-20)]`} />
    </PageSection>
  );
}

function SectionIntro({
  id,
  title,
  body,
  action,
}: {
  id: string;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <PageSection>
      <GridInner className={rule}>
        <GridCols className="max-md:grid-cols-1">
          <div className="col-span-2 flex flex-col items-start gap-[var(--spacing-4)] px-[var(--spacing-10)] pt-[var(--spacing-16)] pb-[var(--spacing-16)] max-md:col-span-1 max-md:px-[var(--spacing-6)] max-md:pt-[var(--spacing-12)] max-md:pb-[var(--spacing-10)]">
            <h2 className={h2} id={id}>
              {title}
            </h2>
            <p className={lead}>{body}</p>
            {action && <div className="mt-[var(--spacing-3)]">{action}</div>}
          </div>
        </GridCols>
      </GridInner>
    </PageSection>
  );
}

function Hero() {
  const t = useT();
  const download = useDesktopDownloadPath();
  const storePath = useStorePath();
  const word = t("desktopHome.word");
  const title = t("desktopHome.title", { word: "{{word}}" });
  return (
    <>
      <PageSection as="div">
        <GridInner className="flex flex-col items-center gap-[var(--spacing-6)] px-[var(--spacing-10)] pt-[var(--spacing-20)] pb-[var(--spacing-16)] text-center max-md:px-[var(--spacing-6)] max-md:pt-[var(--spacing-12)]">
          <h1 className="m-0 max-w-[12ch] text-balance font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-heading-1)] font-medium leading-[1.05] tracking-[-0.03em] text-[var(--b-text-primary)]">
            {around(
              title,
              "{{word}}",
              word === "adapt" ? <AdaptWord word={word} /> : word,
            )}
          </h1>
          <p className="m-0 max-w-[34em] text-balance font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-1)] leading-[1.35] text-[var(--b-text-secondary)]">
            {t("desktopHome.intro")}
          </p>
          <div className="mt-[var(--spacing-3)] flex flex-wrap justify-center gap-[var(--spacing-3)]">
            <Button variant="cta" icon={null} href={download} className={btn}>
              <IconBrandAppleFilled size={16} aria-hidden="true" />
              {t("store.download")}
            </Button>
            <Button
              variant="secondary"
              icon={null}
              href={storePath("/apps")}
              className={btn}
            >
              {t("desktopHome.explore")}
            </Button>
          </div>
        </GridInner>
      </PageSection>
      <PageSection>
        <GridInner className={rule}>
          <div className="home-frame">
            <LiveFilm
              name="hero-desktop"
              label={t("desktopHome.heroVideo")}
              eager
            />
          </div>
        </GridInner>
      </PageSection>
    </>
  );
}

function Friction() {
  const t = useT();
  return (
    <PageSection aria-labelledby="home-friction">
      <GridInner className={rule}>
        <GridCols className="max-md:grid-cols-1">
          <div className="col-span-2 flex flex-col items-start gap-[var(--spacing-4)] px-[var(--spacing-10)] pt-[var(--spacing-16)] pb-[var(--spacing-12)] max-md:col-span-1 max-md:px-[var(--spacing-6)] max-md:pt-[var(--spacing-12)] max-md:pb-[var(--spacing-8)]">
            <h2 className={h2} id="home-friction">
              {t("desktopHome.frictionTitle")}
            </h2>
            <p className={lead}>{t("desktopHome.frictionBody")}</p>
          </div>
        </GridCols>
        <ManualRoute />
        <DirectRoute />
      </GridInner>
    </PageSection>
  );
}

function Catalog() {
  const t = useT();
  const storePath = useStorePath();
  const download = useDesktopDownloadPath();
  return (
    <>
      <SectionIntro
        id="home-apps"
        title={t("desktopHome.appsTitle")}
        body={t("desktopHome.appsBody")}
        action={
          <Button
            variant="secondary"
            icon={null}
            href={storePath("/apps")}
            className={btn}
          >
            {t("store.browseAll")}
          </Button>
        }
      />
      <PageSection
        aria-labelledby="home-apps"
        className="home-defer home-defer-apps"
      >
        <GridInner>
          <GridCols className="max-md:grid-cols-1">
            {CATALOG.map((app) => (
              <Link
                key={app.id}
                data-an-prefetch="viewport"
                to={storePath("/apps/store/" + app.id)}
                className="home-cell home-app group"
              >
                <AppIcon app={app} size={48} />
                <span className="flex min-w-0 flex-col gap-[var(--spacing-1)]">
                  <span className="text-[18px] font-medium leading-[1.3] text-[var(--b-text-primary)]">
                    {app.name}
                  </span>
                  <span className="text-[15px] leading-[1.45] text-[var(--b-text-secondary)]">
                    {t(`store.summaries.${app.id}`)}
                  </span>
                </span>
                <IconArrowUpRight
                  size={18}
                  className="home-app-arrow"
                  aria-hidden
                />
              </Link>
            ))}
            <Link
              data-an-prefetch="viewport"
              to={download}
              className="home-cell home-app group"
            >
              <span className="home-app-glyph" aria-hidden="true">
                <IconBrandGithub size={26} stroke={1.5} />
              </span>
              <span className="flex min-w-0 flex-col gap-[var(--spacing-1)]">
                <span className="text-[18px] font-medium leading-[1.3] text-[var(--b-text-primary)]">
                  {t("desktopHome.importTitle")}
                </span>
                <span className="text-[15px] leading-[1.45] text-[var(--b-text-secondary)]">
                  {t("desktopHome.importBody")}
                </span>
              </span>
              <IconArrowUpRight
                size={18}
                className="home-app-arrow"
                aria-hidden
              />
            </Link>
          </GridCols>
        </GridInner>
      </PageSection>
    </>
  );
}

function FeatureCopy({
  id,
  title,
  body,
  action,
}: {
  id: string;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-[var(--spacing-4)]">
      <h2 className={h3} id={id}>
        {title}
      </h2>
      <p className={lead}>{body}</p>
      {action && <div className="mt-[var(--spacing-2)]">{action}</div>}
    </div>
  );
}

const providers = [
  ["ChatGPT", "openai_dark"],
  ["Claude", "claude-ai-icon"],
  ["Antigravity", "antigravity"],
  ["Muse Code", null],
  ["Cursor", "cursor_light"],
  ["OpenCode", "opencode-dark"],
] as const;

function Subscriptions() {
  const t = useT();
  return (
    <>
      <SectionIntro
        id="home-subscriptions"
        title={t("desktopHome.subscriptionTitle")}
        body={t("desktopHome.subscriptionBody")}
      />
      <PageSection aria-labelledby="home-subscriptions">
        <GridInner>
          <GridCols role="list">
            {providers.map(([name, icon]) => (
              <div
                key={name}
                role="listitem"
                className="home-cell flex items-center gap-[var(--spacing-4)] px-[var(--spacing-10)] py-[var(--spacing-8)] text-[18px] font-medium text-[var(--b-text-primary)] max-md:flex-col max-md:gap-2 max-md:px-0 max-md:py-5 max-md:text-[14px]"
              >
                {icon ? (
                  <img
                    src={`/providers/${icon}.svg`}
                    width={26}
                    height={26}
                    alt=""
                    className={`size-[26px] object-contain ${icon === "claude-ai-icon" || icon === "antigravity" ? "" : "[.light_&]:invert"}`}
                  />
                ) : (
                  <IconBrandMeta size={26} color="#0081fb" aria-hidden />
                )}
                {name}
              </div>
            ))}
          </GridCols>
        </GridInner>
      </PageSection>
    </>
  );
}

function Change() {
  const t = useT();
  const storePath = useStorePath();
  return (
    <PageSection
      aria-labelledby="home-change"
      className="home-defer home-defer-player"
    >
      <GridInner className={rule}>
        <AppPlayer
          kind="change"
          more={{ href: storePath("/apps"), label: t("store.browseAll") }}
          label={(app) => t("desktopHome.changeVideo", { app: app.name })}
          intro={
            <FeatureCopy
              id="home-change"
              title={t("desktopHome.changeTitle")}
              body={t("desktopHome.changeBody")}
            />
          }
        />
      </GridInner>
    </PageSection>
  );
}

function Mods() {
  const t = useT();
  const storePath = useStorePath();
  return (
    <PageSection
      aria-labelledby="home-mods"
      className="home-defer home-defer-player"
    >
      <GridInner className={rule}>
        <AppPlayer
          kind="mod"
          more={{
            href: storePath("/apps/mods"),
            label: t("desktopHome.browseMods"),
          }}
          label={(app) => t("desktopHome.modVideo", { app: app.name })}
          intro={
            <FeatureCopy
              id="home-mods"
              title={t("desktopHome.modsTitle")}
              body={t("desktopHome.modsBody")}
            />
          }
        />
      </GridInner>
    </PageSection>
  );
}

function OneAgent() {
  const t = useT();
  return (
    <PageSection
      aria-labelledby="home-agent"
      className="home-defer home-defer-agent"
    >
      <GridInner className={rule}>
        <FeatureRow
          copy={
            <FeatureCopy
              id="home-agent"
              title={t("desktopHome.agentTitle")}
              body={t("desktopHome.agentBody")}
            />
          }
          media={
            <LiveFilm name="one-agent" label={t("desktopHome.agentVideo")} />
          }
        />
      </GridInner>
    </PageSection>
  );
}

function Closing() {
  const t = useT();
  const download = useDesktopDownloadPath();
  const storePath = useStorePath();
  const source = t("desktopHome.source", { link: "{{link}}" });
  return (
    <PageSection
      aria-labelledby="home-end"
      className="home-defer home-defer-end"
    >
      <GridInner className={`${rule} relative overflow-hidden`}>
        <Fingerprint className="absolute! inset-0 h-auto! max-[760px]:relative! max-[760px]:h-[clamp(320px,50svh,460px)]!" />
        <div className="relative flex max-w-[calc(200%/3)] flex-col items-start gap-[var(--spacing-6)] px-[var(--spacing-10)] py-[var(--spacing-40)] max-[760px]:-mt-[var(--spacing-30)] max-[760px]:max-w-none max-[760px]:px-[var(--spacing-6)] max-[760px]:pt-0 max-[760px]:pb-[var(--spacing-24)]">
          <h2
            className="m-0 text-balance font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-heading-1)] font-medium leading-[1.05] tracking-[-0.02em] text-[var(--b-text-primary)]"
            id="home-end"
          >
            {t("desktopHome.endTitle")}
          </h2>
          <p className="m-0 font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-1)] leading-[1.3] text-[var(--b-text-secondary)]">
            {t("desktopHome.endBody")}
          </p>
          <div className="mt-[var(--spacing-4)] flex flex-wrap gap-[var(--spacing-3)]">
            <Button variant="cta" icon={null} href={download} className={btn}>
              <IconBrandAppleFilled size={16} aria-hidden="true" />
              {t("store.download")}
            </Button>
            <Button
              variant="secondary"
              icon={null}
              href={storePath("/apps")}
              className={btn}
            >
              {t("desktopHome.explore")}
            </Button>
          </div>
          <p className="m-0 mt-[var(--spacing-4)] text-[length:var(--b-t-paragraph-2)] text-[var(--b-text-secondary)]">
            {around(
              source,
              "{{link}}",
              <a
                href={SOURCE_URL}
                target="_blank"
                rel="noreferrer"
                className="text-[var(--b-text-primary)] underline decoration-[var(--b-text-muted)] underline-offset-4 hover:decoration-[var(--b-text-primary)]"
              >
                {t("desktopHome.sourceLink")}
              </a>,
            )}
          </p>
        </div>
      </GridInner>
    </PageSection>
  );
}

export function StoreHome() {
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)]">
      <Hero />
      <Spacer />
      <Friction />
      <Spacer />
      <Catalog />
      <Spacer />
      <Subscriptions />
      <Spacer />
      <Change />
      <Spacer />
      <Mods />
      <Spacer />
      <OneAgent />
      <Spacer />
      <Closing />
    </div>
  );
}
