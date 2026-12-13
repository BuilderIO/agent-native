import { IconArrowRight } from "@tabler/icons-react";

import { GridInner, PageSection } from "../website-redesign/page-grid";
import { AppGrid, ModGrid } from "./store-apps";
import { FigCraftBeforeAfter } from "./store-before-after";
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
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)]">
      <PageSection gridLines="edges">
        <GridInner className="flex flex-col items-center gap-[var(--spacing-6)] px-[var(--b-hero-px)] pt-[clamp(48px,6vw,84px)] pb-[var(--spacing-12)] text-center">
          <h1 className="m-0 text-balance text-[length:var(--b-hero-title-size)] leading-[1.04] font-medium tracking-[-0.04em] text-[var(--b-text-primary)]">
            Apps that adapt to every person
          </h1>
          <p className={body}>Download and modify apps with agents.</p>
          <StoreCtas />
          <div className="mt-[var(--spacing-6)] w-full max-w-[1040px]">
            <FigCraftBeforeAfter />
            <p className="mt-4 mb-0 text-sm text-[var(--b-text-secondary)]">
              Product preview · Claude adds a palette switcher to FigCraft.
            </p>
          </div>
        </GridInner>
      </PageSection>

      <PageSection gridLines="edges" aria-labelledby="store-apps">
        <GridInner className={section}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-3">
              <h2 className={heading} id="store-apps">
                Download. Mod. Prompt.
              </h2>
              <p className={body}>
                Start with an open-source app you already want to use.
              </p>
            </div>
            <a className={link} href={appsUrl}>
              Browse all apps <IconArrowRight size={18} aria-hidden />
            </a>
          </div>
          <AppGrid />
        </GridInner>
      </PageSection>

      <PageSection gridLines="edges" aria-labelledby="store-mods">
        <GridInner className={section}>
          <div className="grid items-center gap-[var(--spacing-10)] md:grid-cols-[0.8fr_1.2fr]">
            <div className="flex flex-col gap-4">
              <h2 className={heading} id="store-mods">
                Find a mod that fits.
              </h2>
              <p className={body}>
                Want to see how a design feels on a phone? Install Device frame
                to preview it right on the canvas.
              </p>
            </div>
            <FigCraftBeforeAfter scene="mod" />
          </div>
          <h3 className="mt-5 mb-0 text-[length:var(--b-t-heading-4)] font-medium tracking-[-0.02em] text-[var(--b-text-primary)]">
            Mod Store
          </h3>
          <ModGrid />
        </GridInner>
      </PageSection>

      <PageSection gridLines="edges">
        <GridInner className="grid items-center gap-[var(--spacing-10)] px-[var(--b-hero-px)] py-[var(--spacing-16)] md:grid-cols-[1.2fr_0.8fr]">
          <div className="flex flex-col gap-4 md:order-2">
            <h2 className={heading}>Ask for the feature you wish you had.</h2>
            <p className={body}>
              “Add a Focus button to hide the panels.” Watch Claude change the
              toolbar, then try it in your own design.
            </p>
          </div>
          <FigCraftBeforeAfter scene="prompt" />
        </GridInner>
      </PageSection>

      <PageSection gridLines="edges">
        <GridInner className="flex flex-col items-center gap-[var(--spacing-6)] px-[var(--b-hero-px)] py-[var(--spacing-20)] text-center">
          <h2 className={heading}>Create your own app.</h2>
          <p className={body}>
            Build with the Agent Native framework so people and agents can use
            the same tools, work on the same data, and customize the app
            together.
          </p>
          <a className={link} href="/docs/getting-started">
            Start building <IconArrowRight size={18} aria-hidden />
          </a>
        </GridInner>
      </PageSection>
    </div>
  );
}
