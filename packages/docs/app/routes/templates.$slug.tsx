import { useT } from "@agent-native/core/client/i18n";
import { IconArrowLeft } from "@tabler/icons-react";
import { Link, useParams, type LoaderFunctionArgs } from "react-router";

import { BuilderImage } from "../components/builder-image";
import { SectionDivider } from "../components/SectionDivider";
import { useStorePath } from "../components/store-site/store-site-flag";
import {
  TemplateFinalCta,
  TemplateHero,
  TemplateLandingFaq,
  TemplateLandingShell,
} from "../components/template-landing";
import {
  templates,
  trackEvent,
  type Template,
} from "../components/TemplateCard";
import { TemplateScreenshot } from "../components/TemplateScreenshot";
import { AppStatusBadge } from "../components/website-redesign/ds/app-status-badge";
import enUS from "../i18n/en-US";
import { withDefaultSocialImage, withTemplateSocialImage } from "../seo";

const genericFaqCounts: Partial<Record<Template["slug"], number>> = {};

const genericHeroScreenshots: Partial<Record<Template["slug"], string>> = {};

function findTemplate(slug: string | undefined) {
  return templates.find((t) => t.slug === slug);
}

export function loader({ params }: LoaderFunctionArgs) {
  if (!findTemplate(params.slug)) {
    throw new Response("Not Found", { status: 404 });
  }
  return null;
}

export const meta = ({ params }: { params: { slug?: string } }) => {
  const template = findTemplate(params.slug);
  if (!template) {
    return withDefaultSocialImage([
      { title: enUS.templateDetail.notFoundMetaTitle },
    ]);
  }
  const templateCopy =
    enUS.templates[template.slug as keyof typeof enUS.templates];
  return withTemplateSocialImage(
    [
      { title: `Agent-Native ${template.name} App` },
      {
        name: "description",
        content: templateCopy.description,
      },
    ],
    template.name,
  );
};

function TemplateFallbackArt({ template }: { template: Template }) {
  const t = useT();
  const screenshot = genericHeroScreenshots[template.slug];

  if (template.slug === "clips") {
    return (
      <div className="builder-brand-tokens relative aspect-[8/5] w-full">
        <TemplateScreenshot
          alt={t("templateCard.screenshotAlt", { name: template.name })}
          sizes="100vw"
          variants={template.screenshot}
        />
      </div>
    );
  }

  if (screenshot) {
    return (
      <BuilderImage
        src={screenshot}
        crossOrigin="anonymous"
        alt={t("templateCard.screenshotAlt", { name: template.name })}
        loading="lazy"
        decoding="async"
        className="h-auto max-h-[640px] w-full object-cover object-top"
      />
    );
  }

  return (
    <div className="builder-brand-tokens relative w-full">
      <BuilderImage
        src={template.screenshot.dark}
        crossOrigin="anonymous"
        alt={t("templateCard.screenshotAlt", { name: template.name })}
        loading="lazy"
        decoding="async"
        className="theme-img-dark h-auto max-h-[640px] w-full object-cover object-top"
      />
      <BuilderImage
        src={template.screenshot.light}
        crossOrigin="anonymous"
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        className="theme-img-light absolute inset-0 h-full w-full object-cover object-top"
      />
    </div>
  );
}

export default function GenericTemplatePage() {
  const { slug } = useParams();
  const template = findTemplate(slug);
  const t = useT();
  const storePath = useStorePath();

  if (!template) {
    return (
      <main className="mx-auto w-full max-w-site px-6 py-20">
        <div className="mx-auto w-full max-w-[900px]">
          <Link
            data-an-prefetch="viewport"
            to={storePath("/apps")}
            className="inline-flex items-center gap-2 text-sm text-[var(--fg-secondary)] no-underline hover:text-[var(--fg)]"
          >
            <IconArrowLeft size={16} />
            {t("templateDetail.allTemplates")}
          </Link>
          <h1 className="mt-8 text-4xl font-bold tracking-tight">
            {t("templateDetail.notFoundTitle")}
          </h1>
          <p className="mt-3 text-[var(--fg-secondary)]">
            {t("templateDetail.notFoundBody")}
          </p>
        </div>
      </main>
    );
  }

  const description = t(`templates.${template.slug}.description`);
  const faqCount = genericFaqCounts[template.slug];
  const faqItems = Array.from({ length: faqCount ?? 0 }, (_, index) => {
    const itemNumber = index + 1;
    return {
      id: `${template.slug}-question-${itemNumber}`,
      question: t(`templateLanding.${template.slug}.faq.question${itemNumber}`),
      answer: (
        <p className="m-0">
          {t(`templateLanding.${template.slug}.faq.answer${itemNumber}`)}
        </p>
      ),
    };
  });

  return (
    <TemplateLandingShell>
      <TemplateHero
        eyebrow={
          <span style={{ color: template.color }}>
            {t("common.freeAndOpenSource")}
          </span>
        }
        title={
          <span className="inline-flex flex-wrap items-center gap-3">
            {t("templateDetail.title", { name: template.name })}
            <AppStatusBadge appId={template.slug} />
          </span>
        }
        customizeTemplate={template}
        description={<p className="m-0">{description}</p>}
        headingAction={
          <Link
            to={storePath("/download")}
            className="primary-button"
            onClick={() => {
              trackEvent("desktop_download_clicked", {
                destination: "desktop_download",
                template: template.slug,
                location: "generic_template_page_hero",
              });
            }}
          >
            {t("templatesPage.downloadDesktopApp")}
          </Link>
        }
        media={<TemplateFallbackArt template={template} />}
      />

      <SectionDivider showOnSmallScreens={false} />

      <TemplateFinalCta
        title={t("templateDetail.allTemplates")}
        template={template}
      />

      {faqItems.length > 0 ? (
        <>
          <TemplateLandingFaq
            idPrefix={`${template.slug}-faq`}
            eyebrow={
              <span style={{ color: template.color }}>
                {t("templateLanding.faq.eyebrow")}
              </span>
            }
            title={t("templateLanding.faq.title")}
            items={faqItems}
          />
        </>
      ) : null}
    </TemplateLandingShell>
  );
}
