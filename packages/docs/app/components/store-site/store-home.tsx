import { useT } from "@agent-native/core/client/i18n";
import { IconArrowRight } from "@tabler/icons-react";

import { GridInner, PageSection } from "../website-redesign/page-grid";
import { AppGrid, ModGrid } from "./store-apps";
import { StoreDemo } from "./store-before-after";
import { StoreCtas } from "./store-parts";

const section =
  "flex flex-col gap-[var(--spacing-8)] px-[var(--b-hero-px)] py-[var(--spacing-16)]";
const heading =
  "m-0 text-balance text-[length:var(--b-t-heading-3)] leading-[1.1] font-medium tracking-[-0.035em] text-[var(--b-text-primary)]";
const body =
  "m-0 max-w-[52ch] text-pretty text-[length:var(--b-hero-body-size)] leading-[1.5] text-[var(--b-text-secondary)]";
const link =
  "inline-flex items-center gap-2 text-[length:var(--b-t-paragraph-2)] font-medium text-[var(--b-text-primary)] underline-offset-4 hover:underline";
const appsUrl = "/apps";

export function StoreHome() {
  const t = useT();
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)]">
      <PageSection gridLines="edges">
        <GridInner className="flex flex-col items-center gap-[var(--spacing-6)] px-[var(--b-hero-px)] pt-[clamp(48px,6vw,84px)] pb-[var(--spacing-12)] text-center">
          <h1 className="m-0 text-balance text-[length:var(--b-hero-title-size)] leading-[1.04] font-medium tracking-[-0.04em] text-[var(--b-text-primary)]">
            {t("store.title")}
          </h1>
          <p className={body}>{t("store.tagline")}</p>
          <StoreCtas />
          <div className="mt-[var(--spacing-6)] w-full max-w-[1040px]">
            <StoreDemo />
            <p className="mt-4 mb-0 text-sm text-[var(--b-text-secondary)]">
              {t("store.demo")}
            </p>
          </div>
        </GridInner>
      </PageSection>

      <PageSection gridLines="edges" aria-labelledby="store-apps">
        <GridInner className={section}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-3">
              <h2 className={heading} id="store-apps">
                {t("store.steps")}
              </h2>
              <p className={body}>{t("store.start")}</p>
            </div>
            <a className={link} href={appsUrl}>
              {t("store.browseAll")} <IconArrowRight size={18} aria-hidden />
            </a>
          </div>
          <AppGrid />
        </GridInner>
      </PageSection>

      <PageSection gridLines="edges" aria-labelledby="store-photo">
        <GridInner className={section}>
          <div className="flex flex-col gap-3">
            <h2 className={heading} id="store-photo">
              {t("store.photoTitle")}
            </h2>
            <p className={body}>{t("store.photoEdit")}</p>
          </div>
          <div className="mx-auto w-full max-w-[360px] sm:max-w-[1040px]">
            <StoreDemo scene="photocraft" />
          </div>
        </GridInner>
      </PageSection>
      <PageSection gridLines="edges" aria-labelledby="store-mods">
        <GridInner className={section}>
          <h2 id="store-mods" className={heading}>
            {t("store.mods")}
          </h2>
          <ModGrid />
        </GridInner>
      </PageSection>

      <PageSection gridLines="edges">
        <GridInner className="grid items-center gap-[var(--spacing-10)] px-[var(--b-hero-px)] py-[var(--spacing-16)] md:grid-cols-[1.2fr_0.8fr]">
          <div className="flex flex-col gap-4 md:order-2">
            <h2 className={heading}>{t("store.ask")}</h2>
            <p className={body}>{t("store.focus")}</p>
          </div>
          <StoreDemo scene="prompt" />
        </GridInner>
      </PageSection>

      <PageSection gridLines="edges">
        <GridInner className="flex flex-col items-center gap-[var(--spacing-6)] px-[var(--b-hero-px)] py-[var(--spacing-20)] text-center">
          <h2 className={heading}>{t("store.create")}</h2>
          <p className={body}>{t("store.framework")}</p>
          <a className={link} href="/docs/getting-started">
            {t("store.build")} <IconArrowRight size={18} aria-hidden />
          </a>
        </GridInner>
      </PageSection>
    </div>
  );
}
