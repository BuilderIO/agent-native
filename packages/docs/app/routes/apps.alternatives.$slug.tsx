import {
  data,
  useLoaderData,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";

import {
  DEFAULT_DOCS_LOCALE,
  DOCS_LOCALES,
  docsLocaleFromSegment,
  sitePathForLocale,
} from "../components/docs-locale";
import {
  alternativesGuide,
  originalGuide,
  reviewFor,
} from "../components/store-site/guides";
import { guideClientLoader } from "../components/store-site/guides/load";
import { creditTexts } from "../components/store-site/guides/picture-credits";
import { switchingCopy } from "../components/store-site/guides/switching";
import { searchTitles } from "../components/store-site/search-titles";
import {
  StoreAlternatives,
  type ComparisonMedia,
} from "../components/store-site/store-alternatives";
import {
  alternatives,
  alternativesPath,
} from "../components/store-site/store-alternatives-data";
import { comparisonPage } from "../components/store-site/store-comparison";
import { questionsFor } from "../components/store-site/store-comparison-questions";
import { separateTests } from "../components/store-site/store-fieldwork";
import { featureReport } from "../components/store-site/store-photo-report-data";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { loadDocsMessages } from "../i18n";
import {
  comparisonBundleInput,
  gradingTrialIndex,
  missingPairedNotes,
} from "../lib/comparison-bundle.server";
import {
  localizedEvidenceLabels,
  pageStrings,
} from "../lib/evidence-labels.server";
import { localizedFeatureRows } from "../lib/feature-rows.server";
import { gradeReasons } from "../lib/grade-reasons.server";
import { walkAppGuide } from "../lib/guides-i18n-walk";
import {
  applyComparisonBundle,
  resolveUnit,
  loadGuideI18n,
} from "../lib/guides-i18n.server";
import { localeAlternates } from "../lib/site-content-seo";
import { socialCard } from "../lib/social-card.server";
import {
  guideScores,
  pageOrders,
  localizedSpeed,
} from "../lib/store-report.server";
import { localizedTaskLabels } from "../lib/task-labels.server";
import { SITE_URL, storeSocialImageMeta, withDefaultSocialImage } from "../seo";

export async function loader({
  params,
  request,
}: Pick<LoaderFunctionArgs, "params" | "request">) {
  const guide = alternatives.find((item) => item.slug === params.slug);
  const locale = params.locale
    ? docsLocaleFromSegment(params.locale)
    : DEFAULT_DOCS_LOCALE;
  if (!locale || (params.slug && !guide) || !storeRequestEnabled(request))
    return data(null, { status: 404 });
  const messages = await loadDocsMessages(locale);
  if (!messages) throw new Error("Missing catalog for " + locale);
  const report = guide ? guideScores(guide) : undefined;
  const localized =
    guide && locale !== "en-US"
      ? localizedFeatureRows(locale, guide.slug, report?.fieldwork?.grid)
      : {};
  let stage2: {
    media?: Record<string, ComparisonMedia>;
    words: ReturnType<typeof alternativesGuide>;
    original: ReturnType<typeof originalGuide>;
    questions?: ReturnType<typeof questionsFor>;
    verdict?: string;
    method?: string;
    gridIntro?: string;
    links?: { label: string; href: string }[];
  } | null = null;
  let localizedFieldwork = report?.fieldwork;
  let localizedReasons: (typeof gradeReasons)[string];
  let localizedRowNotes: Record<string, string> | undefined;
  if (guide && locale !== "en-US") {
    const bundle = loadGuideI18n(locale, "comparison", guide.slug);
    const alt = alternativesGuide(guide.slug);
    const orig = originalGuide(guide.slug);
    const applied = applyComparisonBundle(bundle, guide.slug, {
      alt,
      orig,
      cmp: comparisonBundleInput(guide.slug, report),
      gr: gradeReasons["alternatives/" + guide.slug],
    });
    if (applied) {
      localizedReasons = applied.gr;
      localizedRowNotes = applied.cmp?.speedNotes;
      // Some windows and gallery slides belong to the app review, which has its own catalog.
      const media: Record<string, ComparisonMedia> = {};
      for (const { id } of [...guide.apps, ...(applied.alt.outside ?? [])]) {
        const review = reviewFor(id);
        if (!review) continue;
        const { original, window, opensWithClip, pairs, slides } = review;
        const catalog = loadGuideI18n(locale, "review", id);
        media[id] = walkAppGuide(
          {
            id,
            original,
            slides,
            ...(window ? { window } : {}),
            ...(opensWithClip !== undefined ? { opensWithClip } : {}),
            ...(pairs ? { pairs } : {}),
          },
          (key, source) => resolveUnit(catalog, key, source) ?? source,
        );
      }
      stage2 = {
        media,
        words: applied.alt,
        original: applied.orig,
        ...(applied.cmp?.questions ? { questions: applied.cmp.questions } : {}),
        ...(applied.cmp?.takeaway ? { verdict: applied.cmp.takeaway } : {}),
        ...(applied.cmp?.method ? { method: applied.cmp.method } : {}),
        ...(applied.cmp?.gridIntro ? { gridIntro: applied.cmp.gridIntro } : {}),
        ...(applied.cmp?.links ? { links: applied.cmp.links } : {}),
      };
      if (report?.fieldwork && applied.cmp) {
        localizedFieldwork = {
          ...report.fieldwork,
          ...(applied.cmp.grid ? { grid: applied.cmp.grid } : {}),
          ...(report.fieldwork.feedback
            ? {
                feedback: report.fieldwork.feedback.map((row) => {
                  const translated = applied.cmp?.feedback?.find(
                    (item) => item.name === row.name,
                  );
                  return translated ? { ...row, ...translated } : row;
                }),
              }
            : {}),
          ...(applied.cmp.trial ? { trial: applied.cmp.trial } : {}),
          ...(applied.cmp.additionalTrials
            ? { additionalTrials: applied.cmp.additionalTrials }
            : {}),
        };
      }
    } else if ("href" in guide.cover) {
      stage2 = { words: alt, original: orig };
    } else if (report?.fieldwork) {
      localizedFieldwork = {
        ...report.fieldwork,
        trial: undefined,
        additionalTrials: [],
      };
    }
  }
  // A stale translation falls back to the source text. Keep the marks and
  // links available without showing English notes in translated tables.
  if (locale !== "en-US" && localizedFieldwork?.grid) {
    const grid = localizedFieldwork.grid;
    const original = report?.fieldwork?.grid;
    localizedFieldwork = {
      ...localizedFieldwork,
      grid: {
        ...grid,
        rows: grid.rows.map((row, index) =>
          row.note === original?.rows[index]?.note
            ? { ...row, note: undefined }
            : row,
        ),
      },
    };
  }
  const trial = report?.fieldwork?.trial;
  const localTrial = localizedFieldwork?.trial;
  const hidePairedSpeed =
    locale !== "en-US" && missingPairedNotes(trial, localTrial);
  const translatedNotes = new Map<string, Set<string>>();
  function addNote(app: string, note: string) {
    const names = translatedNotes.get(note) ?? new Set<string>();
    names.add(app);
    translatedNotes.set(note, names);
  }
  function visibleSpeed<
    T extends
      | NonNullable<typeof report>["rows"][number]
      | NonNullable<typeof report>["originalScores"],
  >(row: T) {
    if (locale === "en-US") return row;
    const app = "app" in row ? row.app : row.name;
    const name = trial?.timedAs?.[app] ?? app;
    const reason = row.reasons?.Performance;
    const translated = localizedReasons?.[app]?.Performance?.sentence;
    // A missing or stale translation falls back to the English sentence.
    if (
      row.performance === null &&
      reason?.status === "Not graded" &&
      translated &&
      translated !== reason.sentence
    ) {
      addNote(app, translated);
    }
    const sharedNote = localizedRowNotes?.[app];
    if (!hidePairedSpeed && sharedNote && sharedNote !== row.performanceNote) {
      addNote(app, sharedNote);
      return localizedSpeed(row, false, sharedNote);
    }
    if (!hidePairedSpeed && row.performanceNote) {
      const extras = report?.fieldwork?.additionalTrials;
      const index = gradingTrialIndex(trial, extras, name, row.performanceNote);
      const gradingTrial = [trial, ...(extras ?? [])][index];
      const note = [
        localTrial,
        ...(localizedFieldwork?.additionalTrials ?? []),
      ][index]?.gradeNotes?.[name];
      if (note && note !== row.performanceNote) {
        if (!gradingTrial?.pairedGradeNotice) addNote(name, note);
        return localizedSpeed(row, false, note);
      }
      if (gradingTrial?.translatedNotes?.length) {
        const { performanceNote: _note, ...score } = row;
        return score;
      }
    }
    return localizedSpeed(row, hidePairedSpeed);
  }
  if (hidePairedSpeed && localizedFieldwork) {
    localizedFieldwork = {
      ...localizedFieldwork,
      trial: undefined,
      additionalTrials: [],
    };
  }
  const scores = report?.rows.map(visibleSpeed);
  const originalScores = report
    ? visibleSpeed(report.originalScores)
    : undefined;
  return {
    card: socialCard(guide?.path ?? alternativesPath),
    ...comparisonPage(locale, messages, guide, pageOrders()),
    stage2,
    fieldwork: localizedFieldwork,
    scores,
    originalScores,
    translatedSpeedNotes: Array.from(
      translatedNotes,
      ([note, names]) =>
        new Intl.ListFormat(locale).format(names) + ": " + note,
    ),
    featureNames: localized.featureNames,
    appendixNames: localized.appendixNames,
    evidenceLabels: guide
      ? localizedEvidenceLabels(locale, [
          ...((localizedFieldwork?.grid ?? featureReport(guide.slug))?.apps ??
            []),
          guide.name,
          ...guide.apps.map((app) => app.name),
          ...(scores ?? []).map((row) => row.app),
          ...(stage2?.words?.outside ?? []).map((app) => app.name),
          ...pageStrings([stage2, report?.fieldwork]),
          ...switchingCopy(guide.slug),
          ...creditTexts(),
        ])
      : undefined,
    taskLabels: localizedTaskLabels(locale, [
      localizedFieldwork?.trial,
      ...(localizedFieldwork?.additionalTrials ?? []),
    ]),
    separateTests: report?.fieldwork?.trial
      ? separateTests(
          report.fieldwork.trial,
          report.fieldwork.additionalTrials ?? [],
          guide && (report.fieldwork.trial.timedAs?.[guide.name] ?? guide.name),
        )
      : null,
    timedVersions: report?.fieldwork?.trial?.timedVersions ?? [],
    speedNotes:
      locale === "en-US"
        ? []
        : (report?.fieldwork?.trial?.translatedNotes ?? []),
  };
}

export const meta: MetaFunction<typeof loader> = ({
  loaderData: page,
  params,
}) => {
  if (!page) return [{ name: "robots", content: "noindex" }];
  const { title, searchDescription: description, path, locale, items } = page;
  const searchTitle = locale === "en-US" ? searchTitles[path] : undefined;
  // Without its own search title, a page uses its heading and an ending.
  const ending =
    locale === "en-US" && params.slug === "photoshop"
      ? "PhotoCraft vs. Compositor"
      : "Agent-Native";
  const documentTitle = searchTitle ?? title + " | " + ending;
  const sharedTitle = searchTitle ?? title;
  const url = (path: string) => SITE_URL + sitePathForLocale(path, locale);
  const crumbs: [string, string][] = [
    [page.appsLabel, "/apps"],
    [page.hub, alternativesPath],
  ];
  if (page.path !== alternativesPath) crumbs.push([title, path]);
  const graph = [
    {
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map(([name, href], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        item: url(href),
      })),
    },
    {
      "@type": "ItemList",
      name: title,
      itemListElement: items.map((item, i) => ({
        "@type": "ListItem",
        position: i + 1,
        item: {
          "@type":
            page.path !== alternativesPath ? "SoftwareApplication" : "WebPage",
          name: item.name,
          url: url(item.path),
          image: SITE_URL + item.image,
          description: item.features?.join(". ") ?? item.description,
        },
      })),
    },
  ];
  return withDefaultSocialImage([
    { title: documentTitle },
    { name: "description", content: description },
    { name: "robots", content: "max-image-preview:large" },
    { property: "og:title", content: sharedTitle },
    { property: "og:type", content: params.slug ? "article" : "website" },
    { property: "og:locale", content: locale.replace("-", "_") },
    ...DOCS_LOCALES.filter((other) => other !== locale).map((other) => ({
      property: "og:locale:alternate",
      content: other.replace("-", "_"),
    })),
    ...storeSocialImageMeta(page.card, title),
    { name: "twitter:title", content: sharedTitle },
    { name: "twitter:description", content: description },
    {
      tagName: "link",
      rel: "alternate",
      type: "text/markdown",
      href: url(path).slice(0, -1) + ".md",
    },
    ...localeAlternates(path, DOCS_LOCALES),
    {
      "script:ld+json": { "@context": "https://schema.org", "@graph": graph },
    },
  ]);
};

export const clientLoader = guideClientLoader;

export default function Alternatives() {
  const page = useLoaderData<typeof loader>();
  if (!page) return <h1>404</h1>;
  return <StoreAlternatives page={page} />;
}
