import { useT } from "@agent-native/core/client/i18n";
import { IconArrowRight } from "@tabler/icons-react";
import { Link } from "react-router";

import { GridInner, PageSection } from "../website-redesign/page-grid";
import { ModCliSection } from "./mod-cli-section";
import { HeroDemo } from "./store-demo-hero";
import { InstallDemo } from "./store-demo-hero";
import { AgentDemo, PromptDemo } from "./store-demo-scenes";
import { FreeApps, ModsShelf } from "./store-home-shelves";
import { StoreCtas } from "./store-parts";
import { useStorePath } from "./store-site-flag";

const section =
  "flex flex-col gap-[var(--spacing-8)] px-[var(--b-hero-px)] py-[var(--spacing-16)]";
const heading =
  "m-0 text-balance text-[length:var(--b-t-heading-3)] leading-[1.1] font-medium tracking-[-0.035em] text-[var(--b-text-primary)]";
const body =
  "m-0 max-w-[52ch] text-pretty text-[length:var(--b-hero-body-size)] leading-[1.5] text-[var(--b-text-secondary)]";
const link =
  "inline-flex items-center gap-2 text-[length:var(--b-t-paragraph-2)] font-medium text-[var(--b-text-primary)] underline-offset-4 hover:underline";

export function StoreHome() {
  const t = useT();
  const storePath = useStorePath();
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)]">
      <PageSection gridLines="edges">
        <GridInner className="flex flex-col items-center gap-[var(--spacing-6)] px-[var(--b-hero-px)] pt-[clamp(48px,6vw,84px)] pb-[var(--spacing-12)] text-center">
          <h1 className="m-0 max-w-[17ch] text-balance text-[length:var(--b-hero-title-size)] leading-[1.04] font-medium tracking-[-0.04em] text-[var(--b-text-primary)]">
            {t("store.title")}
          </h1>
          <p className={body}>{t("store.tagline")}</p>
          <StoreCtas />
          <div className="mt-[var(--spacing-6)] w-full text-start">
            <HeroDemo />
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
            <Link
              data-an-prefetch="viewport"
              className={link}
              to={storePath("/apps")}
            >
              {t("store.browseAll")} <IconArrowRight size={18} aria-hidden />
            </Link>
          </div>
          <FreeApps />
          <Link
            data-an-prefetch="viewport"
            className={link + " self-start"}
            to={storePath("/apps/alternatives")}
          >
            {t("alternatives.hub")} <IconArrowRight size={18} aria-hidden />
          </Link>
        </GridInner>
      </PageSection>

      <PageSection gridLines="edges" aria-labelledby="store-prompt">
        <GridInner className="grid items-center gap-[var(--spacing-10)] px-[var(--b-hero-px)] py-[var(--spacing-16)] md:grid-cols-[1.2fr_0.8fr]">
          <div className="flex flex-col gap-4 md:order-2">
            <h2 className={heading} id="store-prompt">
              {t("store.promptTitle")}
            </h2>
            <p className={body}>{t("store.promptBody")}</p>
          </div>
          <PromptDemo />
        </GridInner>
      </PageSection>

      <PageSection gridLines="edges" aria-labelledby="store-install">
        <GridInner className="grid items-center gap-[var(--spacing-10)] px-[var(--b-hero-px)] py-[var(--spacing-16)] md:grid-cols-[0.8fr_1.2fr]">
          <div className="flex flex-col gap-4">
            <h2 className={heading} id="store-install">
              {t("store.installTitle")}
            </h2>
            <p className={body}>{t("store.installBody")}</p>
          </div>
          <InstallDemo />
        </GridInner>
      </PageSection>

      <PageSection gridLines="edges" aria-labelledby="store-selection">
        <GridInner className="grid items-center gap-[var(--spacing-10)] px-[var(--b-hero-px)] py-[var(--spacing-16)] md:grid-cols-[1.2fr_0.8fr]">
          <div className="flex flex-col gap-4 md:order-2">
            <p className={body}>{t("store.concept")}</p>
            <h2 className={heading} id="store-selection">
              {t("store.selectionTitle")}
            </h2>
            <p className={body}>{t("store.selectionBody")}</p>
          </div>
          <AgentDemo />
        </GridInner>
      </PageSection>

      <PageSection gridLines="edges">
        <GridInner className={section}>
          <ModsShelf />
        </GridInner>
      </PageSection>

      <ModCliSection />

      <PageSection gridLines="edges">
        <GridInner className="flex flex-col items-center gap-[var(--spacing-6)] px-[var(--b-hero-px)] py-[var(--spacing-20)] text-center">
          <h2 className={heading}>{t("store.create")}</h2>
          <p className={body}>{t("store.framework")}</p>
          <Link
            data-an-prefetch="viewport"
            className={link}
            to={storePath("/framework")}
          >
            {t("store.build")} <IconArrowRight size={18} aria-hidden />
          </Link>
        </GridInner>
      </PageSection>
    </div>
  );
}
