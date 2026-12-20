import { spawnSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import { loadEnv, type Plugin } from "vite";

import {
  buildSitemapXml as buildAgentWebSitemapXml,
  type AgentWebPage,
} from "../../core/src/agent-web/index";
import {
  DEFAULT_LOCALE,
  isLocaleCode,
  normalizeLocaleCode,
} from "../../core/src/localization/shared";
import {
  createAgentWebVitePlugin,
  type AgentWebVitePluginOptions,
} from "../../core/src/vite/agent-web-plugin";
import { docsBodyToMarkdownMirror } from "../lib/docs-markdown-export";
import {
  docSourceSlugFromFilename,
  preferMdxDocSourceFiles,
} from "../lib/docs-source";
import {
  ARTICLES_BASE,
  ARTICLES_PAGE_SIZE,
  USE_CASES_BASE,
  articleMarkdown,
  translatedArticleLocales,
  type SiteContent,
} from "../lib/site-content";
import { loadSiteContentFromDisk } from "../lib/site-content-node";
import { communityApps } from "./components/community-apps";
import {
  DOCS_LOCALES,
  docsLocaleFromSegment,
  docsMarkdownPathForSlug,
  docsPathForSlug,
  localizeDocsMarkdownLinks,
  sitePathForLocale,
  type DocsLocale,
} from "./components/docs-locale";
import { isRedirectedDocsPath } from "./components/docs-slug-redirects";
import { methodologyMarkdown } from "./components/store-site/benchmark-methodology";
import {
  benchmarkIndex,
  benchmarkMethodology,
  benchmarkPairs,
  photoshopStudy,
} from "./components/store-site/benchmark-pages";
import { alternativesPath } from "./components/store-site/store-alternatives-data";
import {
  development,
  through,
} from "./components/store-site/store-development";
import {
  appsMarkdown,
  buildStorePages,
  buildModPages,
} from "./components/store-site/store-pages";
import { evidenceUrl } from "./components/store-site/store-photo-report-data";
import enUS from "./i18n/en-US";
import { LEGAL_POLICY_METADATA } from "./legal-policy-list";
import { buildAlternativesPages } from "./lib/alternatives-pages.server";
import { storeMessages } from "./lib/store-messages.server";
import { benchmarkRows } from "./lib/store-report.server";

export const SITE_URL = "https://www.agent-native.com";
const __dirname = path.dirname(fileURLToPath(import.meta.url));

function createLastmodLookup(rootDir: string): (filePath: string) => Date {
  const dates = new Map<string, Date>();
  const git = (args: string[]): string | undefined => {
    const result = spawnSync("git", args, {
      cwd: rootDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return result.status === 0 ? result.stdout.trim() : undefined;
  };

  return (filePath) => {
    const cached = dates.get(filePath);
    if (cached) return cached;

    const tracked = git(["ls-tree", "HEAD", "--", filePath]);
    const iso = tracked && git(["log", "-1", "--format=%cI", "--", filePath]);
    const date = iso ? new Date(iso) : fs.statSync(filePath).mtime;
    dates.set(filePath, date);
    return date;
  };
}

function siteGeneratorOptions(rootDir: string): AgentWebVitePluginOptions {
  const { VITE_STORE_SITE } = loadEnv(
    process.env.NODE_ENV ?? "production",
    rootDir,
    "VITE_STORE_SITE",
  );
  const pkg = JSON.parse(
    fs.readFileSync(path.resolve(rootDir, "package.json"), "utf8"),
  );
  return {
    siteName: "Agent-Native",
    siteUrl: SITE_URL,
    description:
      "Open source framework for building apps where AI agents and UI share one state model.",
    pages: () => buildAgentWebPages(rootDir),
    sitemapGroup: sitemapGroupForPage,
    llmsTxtPages(pages) {
      const directories = [
        "/apps/",
        "/apps/alternatives/",
        benchmarkIndex.path,
        "/apps/mods/",
      ];
      return pages
        .filter((page) => !docsLocaleFromSegment(page.path.split("/")[1]))
        .map(({ path, title, description }) => ({
          path,
          title,
          ...(description ? { description } : {}),
        }))
        .sort(
          (a, b) =>
            Number(directories.includes(b.path)) -
            Number(directories.includes(a.path)),
        );
    },
    whenToUse: [
      ...(VITE_STORE_SITE === "false"
        ? []
        : [
            "Compare open-source apps for Mac at https://www.agent-native.com/apps/alternatives/. Mods customize the listed Agent-Native app. Check the app page for supported workflows and account requirements.",
          ]),
      "Use Agent-Native when an AI agent and a user-facing UI need to share the same actions, SQL data, and application state.",
      "Start with the documentation when you are building an agentic app, adding an action, or exposing a safe capability to external agents.",
      "Connect the MCP server when an external host such as Claude, ChatGPT, Codex, or Cursor should drive the app through its actions.",
      "Create a standalone Chat app with `npx --yes @agent-native/core@latest create <name> --standalone --template chat`.",
      "After scaffolding, read AGENTS.md and the `build-an-app` and `adding-a-feature` skills before making changes.",
    ],
    developerResources: [
      {
        title: "When to use Agent-Native",
        url: docsPathForSlug("external-agents"),
        description:
          "Use Agent-Native when an agent and a UI need to work against the same actions, SQL state, and application state.",
      },
      {
        title: "OpenAPI specification",
        url: "/openapi.json",
        description:
          "Typed HTTP operations, parameters, responses, and structured errors.",
      },
      {
        title: "Authentication",
        url: docsPathForSlug("authentication"),
        description: "Browser, MCP OAuth, and hosted-agent authentication.",
      },
      {
        title: "MCP server",
        url: docsPathForSlug("mcp-protocol"),
        description:
          "Connect an MCP-compatible host to the Streamable HTTP server at /mcp.",
      },
      {
        title: "External agents",
        url: docsPathForSlug("external-agents"),
        description:
          "Connect Claude, ChatGPT, Codex, Cursor, or another MCP-compatible host.",
      },
      {
        title: "Webhook and messaging integrations",
        url: docsPathForSlug("messaging"),
        description: "Inbound webhook routes and channel integrations.",
      },
      {
        title: "Agent card",
        url: "/.well-known/agent-card.json",
        description: "Machine-readable A2A capability discovery.",
      },
      {
        title: "CLI package",
        url: "https://www.npmjs.com/package/@agent-native/core",
        description:
          "Install the official Agent-Native CLI and framework package from npm.",
      },
      {
        title: "Source repository",
        url: "https://github.com/BuilderIO/agent-native",
        description: "Open-source framework source and issue tracker.",
      },
    ],
    agentWeb: pkg["agent-native"]?.workspaceApp?.agentWeb,
    outputDirs: ["build/client", "dist", "dist/client", "dist/server/public"],
    organization: {
      name: "Builder.io",
      url: "https://builder.io",
      sameAs: ["https://github.com/BuilderIO/agent-native"],
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: "support@builder.io",
        url: `${SITE_URL}${sitePathForLocale("/contact")}`,
      },
      address: {
        "@type": "PostalAddress",
        streetAddress: "95 3rd Street, 2nd Floor",
        addressLocality: "San Francisco",
        addressRegion: "CA",
        postalCode: "94103",
        addressCountry: "US",
      },
    },
  };
}

export function sitemapPlugin(): Plugin {
  return createAgentWebVitePlugin(
    siteGeneratorOptions(path.resolve(__dirname, "..")),
  ) as unknown as Plugin;
}

export function sitemapGroupForPage(page: AgentWebPage): string {
  const firstSegment = page.path.split("/").filter(Boolean)[0];
  return (docsLocaleFromSegment(firstSegment) ?? DEFAULT_LOCALE).toLowerCase();
}

export function buildSitemapPaths(rootDir: string): string[] {
  return buildAgentWebPages(rootDir).map((page) => page.path);
}

export function buildPrerenderPaths(): string[] {
  const pages = buildDocsSitePages(path.resolve(__dirname, ".."));
  const draftSlugs = new Set(
    pages.filter((page) => page.draft).map((page) => page.docSlug),
  );
  return pages
    .filter(
      (page) =>
        !draftSlugs.has(page.docSlug) &&
        page.docSlug !== "getting-started" &&
        !isRedirectedDocsPath(page.path) &&
        !isRequestRenderedAppPath(page.path) &&
        // Translated pages are ~90% of the prerender; deploys still build them.
        !(
          process.env.AGENT_NATIVE_DOCS_PRERENDER_DEFAULT_LOCALE_ONLY ===
            "true" &&
          normalizeLocaleCode(page.path.split("/").filter(Boolean)[0])
        ),
    )
    .map((page) => page.path);
}

export function isRequestRenderedAppPath(pagePath: string): boolean {
  const segments = pagePath.split("/").filter(Boolean);
  const pathWithoutLocale = normalizeLocaleCode(segments[0])
    ? `/${segments.slice(1).join("/")}`
    : `/${segments.join("/")}`;
  // Store links encode the selected tab, category, or mod in the query.
  return (
    pathWithoutLocale === "/apps" ||
    pathWithoutLocale === "/apps/mods" ||
    pathWithoutLocale.startsWith("/apps/community/")
  );
}

export function buildAgentWebPages(rootDir: string): AgentWebPage[] {
  return buildDocsSitePages(rootDir)
    .filter((page) => !isRedirectedDocsPath(page.path))
    .map(({ docSlug: _docSlug, draft: _draft, ...page }) => page);
}

export function buildSiteContentPages(content: SiteContent): AgentWebPage[] {
  const { useCases, articles } = content;
  const latestDate = (dates: string[]): Date | undefined => {
    const latest = dates.sort().at(-1);
    return latest ? new Date(`${latest}T00:00:00Z`) : undefined;
  };
  // A language's grid lists every article, translated where it can be.
  const articleIndex = (locale: string): AgentWebPage[] => {
    const base = sitePathForLocale(ARTICLES_BASE, locale);
    const cards = articles.map((entry) => {
      const translation = entry.translations[locale];
      return {
        title: (translation ?? entry).title,
        updated: (translation ?? entry).updated,
        path: sitePathForLocale(
          `${ARTICLES_BASE}/${entry.slug}/`,
          translation ? locale : DEFAULT_LOCALE,
        ),
      };
    });
    const lastmod = latestDate(cards.map((card) => card.updated));
    return Array.from(
      { length: Math.max(1, Math.ceil(cards.length / ARTICLES_PAGE_SIZE)) },
      (_, index) => ({
        path: index === 0 ? base : `${base}page/${index + 1}/`,
        title: "Articles",
        markdown: `# Articles\n\n${cards
          .slice(index * ARTICLES_PAGE_SIZE, (index + 1) * ARTICLES_PAGE_SIZE)
          .map((card) => `- [${card.title}](${card.path})`)
          .join("\n")}\n`,
        ...(lastmod ? { lastmod } : {}),
      }),
    );
  };
  const useCasesUpdated = latestDate(useCases.map((item) => item.updated));
  const pages: AgentWebPage[] = [
    {
      path: `${USE_CASES_BASE}/`,
      title: "Use cases",
      markdown: `# Use cases\n\n${useCases.map((item) => `- [${item.title}](${USE_CASES_BASE}/${item.slug}/)`).join("\n")}\n`,
      ...(useCasesUpdated ? { lastmod: useCasesUpdated } : {}),
    },
    ...useCases
      .flatMap((entry) => [
        { page: entry, locale: DEFAULT_LOCALE },
        ...Object.entries(entry.translations).flatMap(([locale, page]) =>
          page ? [{ page, locale }] : [],
        ),
      ])
      .map(({ page, locale }) => ({
        path: sitePathForLocale(`${USE_CASES_BASE}/${page.slug}/`, locale),
        title: page.seo_title,
        description: page.meta_description,
        lastmod: new Date(`${page.updated}T00:00:00Z`),
        markdown:
          [
            `# ${page.title}`,
            page.hero.body,
            `## ${page.how_to.heading}`,
            ...page.how_to.steps.map(
              (step, index) => `${index + 1}. **${step.title}.** ${step.body}`,
            ),
            `## ${page.features.heading}`,
            ...page.features.items.map(
              (item) => `- **${item.title}.** ${item.body}`,
            ),
            `## ${page.integrations.heading}`,
            ...page.integrations.cards.map(
              (card) =>
                `- **${card.title}** (${card.logos.map((logo) => logo.name).join(", ")}). ${card.body}`,
            ),
            `## ${page.faqs.heading}`,
            ...page.faqs.items.flatMap((faq) => [`### ${faq.q}`, faq.a]),
          ].join("\n\n") + "\n",
      })),
    ...[DEFAULT_LOCALE, ...translatedArticleLocales(articles)].flatMap(
      articleIndex,
    ),
    ...articles
      .flatMap((entry) => [
        { article: entry, locale: DEFAULT_LOCALE },
        ...Object.entries(entry.translations).flatMap(([locale, article]) =>
          article ? [{ article, locale }] : [],
        ),
      ])
      .map(({ article, locale }) => ({
        path: sitePathForLocale(`${ARTICLES_BASE}/${article.slug}/`, locale),
        title: article.title,
        description: article.meta_description,
        lastmod: new Date(`${article.updated}T00:00:00Z`),
        markdown: articleMarkdown(article),
        markdownPath: `${sitePathForLocale(ARTICLES_BASE, locale)}${article.slug}.md`,
      })),
  ];
  return pages;
}

type DocsSitePage = AgentWebPage & { docSlug?: string; draft?: boolean };

function buildDocsSitePages(rootDir: string): DocsSitePage[] {
  const { VITE_STORE_SITE } = loadEnv(
    process.env.NODE_ENV ?? "production",
    rootDir,
    "VITE_STORE_SITE",
  );
  const gitLastmod = createLastmodLookup(rootDir);
  const docsDir = path.resolve(rootDir, "../core/docs/content");
  const legalPolicyPath = (filename: string) =>
    path.resolve(rootDir, "app/legal-policies", filename);
  const legalPolicyMarkdown = (filename: string) =>
    fs.readFileSync(legalPolicyPath(filename), "utf8");
  const legalPolicyLastmod = (filename: string) =>
    gitLastmod(legalPolicyPath(filename));
  const templateCardPath = path.resolve(
    rootDir,
    "app/components/TemplateCard.tsx",
  );
  const docsLastmod = gitLastmod(docsDir);

  const docsPages = preferMdxDocSourceFiles(
    fs
      .readdirSync(docsDir)
      .filter((name) => fs.statSync(path.join(docsDir, name)).isFile()),
  ).map((name) => {
    const slug = docSourceSlugFromFilename(name);
    const filePath = path.join(docsDir, name);
    const raw = fs.readFileSync(filePath, "utf8");
    const { data, body } = parseFrontmatter(raw);
    return {
      path: docsPathForSlug(slug),
      title: data.title || titleFromSlug(slug),
      ...(data.description ? { description: data.description } : {}),
      markdown: localizeDocsMarkdownLinks(
        docsBodyToMarkdownMirror(body),
        DEFAULT_LOCALE,
      ),
      markdownPath: docsMarkdownPathForSlug(slug),
      lastmod: docsLastmod,
      docSlug: slug,
      draft: data.draft === "true",
    } satisfies DocsSitePage;
  });

  const localizedDocsRoot = path.join(docsDir, "locales");
  const localizedDocsPages = fs.existsSync(localizedDocsRoot)
    ? fs
        .readdirSync(localizedDocsRoot)
        .filter((locale) => isLocaleCode(locale) && locale !== DEFAULT_LOCALE)
        .flatMap((locale) => {
          const localeDir = path.join(localizedDocsRoot, locale);
          return preferMdxDocSourceFiles(
            fs
              .readdirSync(localeDir)
              .filter((name) =>
                fs.statSync(path.join(localeDir, name)).isFile(),
              ),
          ).map((name) => {
            const slug = docSourceSlugFromFilename(name);
            const filePath = path.join(localeDir, name);
            const raw = fs.readFileSync(filePath, "utf8");
            const { data, body } = parseFrontmatter(raw);
            return {
              path: docsPathForSlug(slug, locale as DocsLocale),
              title: data.title || titleFromSlug(slug),
              ...(data.description ? { description: data.description } : {}),
              markdown: localizeDocsMarkdownLinks(
                docsBodyToMarkdownMirror(body),
                locale as DocsLocale,
              ),
              markdownPath: docsMarkdownPathForSlug(slug, locale as DocsLocale),
              lastmod: docsLastmod,
              docSlug: slug,
              draft: data.draft === "true",
            } satisfies DocsSitePage;
          });
        })
    : [];

  const templateSource = fs.readFileSync(templateCardPath, "utf8");
  const templatePages = parseTemplatePages(templateSource).map((template) => {
    const copy = enUS.templates[template.slug];
    return {
      path: sitePathForLocale(`/apps/${template.slug}`),
      title: `${template.name} app`,
      description: copy.description,
      markdown: [
        `# ${template.name} app`,
        "",
        copy.description,
        "",
        `- Replaces or augments: ${copy.replaces}`,
        `- CLI: \`${template.cliCommand}\``,
        template.demoUrl ? `- Demo: ${template.demoUrl}` : undefined,
        `- Source: https://github.com/BuilderIO/agent-native/tree/main/templates/${template.slug}`,
        "",
      ]
        .filter((line): line is string => typeof line === "string")
        .join("\n"),
      lastmod: gitLastmod(templateCardPath),
    };
  });
  const communityPages = communityApps.map((app) => ({
    path: sitePathForLocale(`/apps/community/${app.slug}`),
    title: `${app.name} - Community App`,
    description: app.description,
    markdown: [
      `# ${app.name}`,
      "",
      app.description,
      "",
      app.demoUrl
        ? `- Hosted app: ${app.demoUrl}`
        : "- Hosted app: Coming soon",
      app.repositoryUrl
        ? `- GitHub repository: ${app.repositoryUrl}`
        : undefined,
      app.sourceUrl ? `- Source: ${app.sourceUrl}` : undefined,
      "",
    ]
      .filter((line): line is string => typeof line === "string")
      .join("\n"),
    lastmod: gitLastmod(
      path.resolve(rootDir, "app/components/community-apps.ts"),
    ),
  }));

  const legalHubMarkdown = [
    `# ${enUS.legal.resources.title}`,
    "",
    enUS.legal.resources.intro,
    "",
    `## ${enUS.legal.resources.agentNative.title}`,
    "",
    enUS.legal.resources.agentNative.body,
    "",
    `- [${enUS.legal.resources.agentNative.terms}](${sitePathForLocale("/terms")})`,
    `- [${enUS.legal.resources.agentNative.privacy}](${sitePathForLocale("/privacy")})`,
    "",
    `## ${enUS.legal.resources.builder.title}`,
    "",
    enUS.legal.resources.builder.body,
    "",
    ...LEGAL_POLICY_METADATA.slice(2).map(
      ({ key, slug }) =>
        "- [" +
        enUS.legal.resources.links[key] +
        "](" +
        sitePathForLocale("/legal/" + slug) +
        ")",
    ),
    "",
    `## ${enUS.legal.resources.notIncluded.title}`,
    "",
    enUS.legal.resources.notIncluded.body,
    "",
  ].join("\n");
  const legalLastmod = gitLastmod(
    path.resolve(rootDir, "app/routes/legal.tsx"),
  );
  const localizedLegalPages = DOCS_LOCALES.filter(
    (locale) => locale !== DEFAULT_LOCALE,
  ).flatMap((locale) => [
    {
      path: sitePathForLocale("/legal", locale),
      title: enUS.legal.resources.title,
      description: enUS.legal.resources.intro,
      markdown: localizeDocsMarkdownLinks(legalHubMarkdown, locale),
      lastmod: legalLastmod,
    },
    ...LEGAL_POLICY_METADATA.map((policy) => ({
      path: sitePathForLocale(
        policy.key === "terms" || policy.key === "privacy"
          ? `/${policy.slug}`
          : `/legal/${policy.slug}`,
        locale,
      ),
      title: policy.title,
      description: policy.description,
      markdown: localizeDocsMarkdownLinks(
        legalPolicyMarkdown(policy.filename),
        locale,
      ),
      lastmod: legalPolicyLastmod(policy.filename),
    })),
  ]);

  return sortPages([
    {
      path: "/",
      title: "Agent-Native",
      description: enUS.store.tagline,
      markdown: `# Agent-Native

${enUS.store.title} ${enUS.store.tagline}

[Browse apps](/apps/) · ${VITE_STORE_SITE === "false" ? "" : "[Browse mods](/apps/mods/) · "}[Framework](/framework/)
`,
      lastmod: gitLastmod(path.resolve(rootDir, "app/routes/_index.tsx")),
    },
    {
      path: sitePathForLocale("/download"),
      title: "Download Agent-Native",
      description: "Download the Agent-Native desktop app.",
      markdown:
        "# Download Agent-Native\n\nDownload the Agent-Native desktop app.\n",
      lastmod: gitLastmod(path.resolve(rootDir, "app/routes/download.tsx")),
    },
    {
      path: sitePathForLocale("/brand"),
      title: "Agent-Native Brand Assets",
      description:
        "Download official Agent-Native logos and symbols for articles, presentations, and community projects.",
      markdown:
        "# Agent-Native Brand Assets\n\nDownload official Agent-Native horizontal logos and symbols as SVG files for light and dark backgrounds.\n",
      lastmod: gitLastmod(path.resolve(rootDir, "app/routes/brand.tsx")),
    },
    {
      path: sitePathForLocale("/about"),
      title: enUS.legal.about.title,
      description: enUS.legal.about.intro,
      markdown: [
        `# ${enUS.legal.about.title}`,
        "",
        enUS.legal.about.intro,
        "",
        ...Object.values(enUS.legal.about.sections).flatMap((section) => [
          `## ${section.title}`,
          "",
          section.body,
          "",
        ]),
      ].join("\n"),
      lastmod: gitLastmod(path.resolve(rootDir, "app/routes/about.tsx")),
    },
    {
      path: sitePathForLocale("/contact"),
      title: enUS.legal.contact.title,
      description: enUS.legal.contact.intro,
      markdown: [
        `# ${enUS.legal.contact.title}`,
        "",
        enUS.legal.contact.intro,
        "",
        ...Object.values(enUS.legal.contact.sections).flatMap((section) => [
          `## ${section.title}`,
          "",
          section.body,
          "",
        ]),
      ].join("\n"),
      lastmod: gitLastmod(path.resolve(rootDir, "app/routes/contact.tsx")),
    },
    {
      path: sitePathForLocale("/legal"),
      title: enUS.legal.resources.title,
      description: enUS.legal.resources.intro,
      markdown: legalHubMarkdown,
      lastmod: legalLastmod,
    },
    {
      path: sitePathForLocale("/privacy"),
      title: LEGAL_POLICY_METADATA[1].title,
      description: LEGAL_POLICY_METADATA[1].description,
      markdown: legalPolicyMarkdown(LEGAL_POLICY_METADATA[1].filename),
      lastmod: legalPolicyLastmod(LEGAL_POLICY_METADATA[1].filename),
    },
    {
      path: sitePathForLocale("/terms"),
      title: LEGAL_POLICY_METADATA[0].title,
      description: LEGAL_POLICY_METADATA[0].description,
      markdown: legalPolicyMarkdown(LEGAL_POLICY_METADATA[0].filename),
      lastmod: legalPolicyLastmod(LEGAL_POLICY_METADATA[0].filename),
    },
    ...LEGAL_POLICY_METADATA.slice(2).map((policy) => ({
      path: sitePathForLocale("/legal/" + policy.slug),
      title: policy.title,
      description: policy.description,
      markdown: legalPolicyMarkdown(policy.filename),
      lastmod: legalPolicyLastmod(policy.filename),
    })),
    ...localizedLegalPages,
    {
      path: sitePathForLocale("/apps"),
      title: "Agent-Native Apps",
      description: enUS.store.tagline,
      markdown:
        VITE_STORE_SITE === "false"
          ? `# Agent-Native Apps\n\n${enUS.store.tagline}\n`
          : appsMarkdown(),
      lastmod: gitLastmod(
        path.resolve(rootDir, "app/components/store-site/store-content.ts"),
      ),
    },
    {
      path: sitePathForLocale("/pricing"),
      title: "Pricing — Agent-Native",
      description:
        "Agent-Native is MIT licensed and free for unlimited users, apps, and environments. Pay only for the infrastructure you choose.",
      markdown:
        "# Pricing\n\nAgent-Native is MIT licensed and free for unlimited users, apps, and environments. Pay only for the infrastructure you choose.\n",
      lastmod: gitLastmod(path.resolve(rootDir, "app/routes/pricing.tsx")),
    },
    {
      path: sitePathForLocale("/skills"),
      title: "Agent Skills",
      description:
        "Install app-backed skills your coding agent runs as slash commands: /visual-plan and /visual-recap.",
      markdown:
        "# Agent Skills\n\nInstall app-backed skills your coding agent runs as slash commands. `/visual-plan` opens structured visual plans before you build; `/visual-recap` turns a PR diff into a high-altitude review. Install with `npx @agent-native/core@latest skills add visual-plan`.\n",
      lastmod: gitLastmod(path.resolve(rootDir, "app/routes/skills.tsx")),
    },
    ...buildAlternativesPages(VITE_STORE_SITE).map(withBenchmarkLinks),
    ...(VITE_STORE_SITE === "false" ? [] : benchmarkPages()),
    ...buildSiteContentPages(loadSiteContentFromDisk(rootDir)),
    ...docsPages,
    ...localizedDocsPages,
    ...buildStorePages(VITE_STORE_SITE),
    ...(VITE_STORE_SITE === "false"
      ? []
      : DOCS_LOCALES.filter((locale) => locale !== DEFAULT_LOCALE).flatMap(
          (locale) => buildModPages(locale, storeMessages[locale]),
        )),
    ...templatePages,
    ...communityPages,
  ]);
}

export function buildSitemapXml(paths: string[]): string {
  return buildAgentWebSitemapXml(
    paths.map((pagePath) => ({
      path: pagePath,
      title: titleFromSlug(pagePath),
    })),
    SITE_URL,
  );
}

function parseFrontmatter(raw: string): {
  data: Record<string, string>;
  body: string;
} {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) return { data: {}, body: raw };

  const data: Record<string, string> = {};
  for (const line of match[1].split("\n")) {
    const m = line.match(/^(\w+):\s*"?(.*?)"?\s*$/);
    if (m) data[m[1]] = m[2];
  }
  return { data, body: match[2] };
}

function parseTemplatePages(source: string): {
  name: string;
  slug: keyof typeof enUS.templates;
  cliCommand: string;
  demoUrl?: string;
}[] {
  const pages: {
    name: string;
    slug: keyof typeof enUS.templates;
    cliCommand: string;
    demoUrl?: string;
  }[] = [];
  const objectPattern = /\{\s*name:\s*"([^"]+)"([\s\S]*?)\n\s*\}/g;
  let match: RegExpExecArray | null;
  while ((match = objectPattern.exec(source)) !== null) {
    const block = `name: "${match[1]}"${match[2]}`;
    const slug = readStringField(block, "slug");
    const cliCommand = readStringField(block, "cliCommand");
    if (!slug || !isTemplateSlug(slug) || !cliCommand) continue;
    pages.push({
      name: match[1],
      slug,
      cliCommand,
      demoUrl: readStringField(block, "demoUrl"),
    });
  }
  return pages;
}

function isTemplateSlug(slug: string): slug is keyof typeof enUS.templates {
  return slug in enUS.templates;
}

function readStringField(source: string, field: string): string | undefined {
  const match = source.match(new RegExp(`${field}:\\s*"([^"]+)"`));
  return match?.[1];
}

function sortPages(pages: AgentWebPage[]): AgentWebPage[] {
  const seen = new Set<string>();
  return pages
    .filter((page) => {
      if (seen.has(page.path)) return false;
      seen.add(page.path);
      return true;
    })
    .sort((a, b) => {
      if (a.path === "/") return -1;
      if (b.path === "/") return 1;
      return a.path.localeCompare(b.path);
    });
}

function titleFromSlug(slug: string): string {
  const normalized =
    slug
      .replace(/^\/+|\/+$/g, "")
      .split("/")
      .pop() || "Home";
  return normalized
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function benchmarkLink({ title, path }: typeof benchmarkIndex) {
  return `- [${title}](${path})`;
}

function withBenchmarkLinks(page: AgentWebPage) {
  const links = benchmarkPairs
    .filter((pair) => page.path === alternativesPath + pair.slug + "/")
    .map(benchmarkLink);
  if (!links.length) return page;
  return {
    ...page,
    markdown: [page.markdown, "## Benchmarks", links.join("\n"), ""].join(
      "\n\n",
    ),
  };
}

function benchmarkPages() {
  const rows = benchmarkRows();
  const methodLink = benchmarkLink(benchmarkMethodology);
  const indexLink = benchmarkLink(benchmarkIndex);
  const study = [
    "PhotoCraft exported all 26 PSDs. Three 32-bit files needed tone mapping and an artboard produced different image sizes. Of the remaining 22 images, 12 matched Photoshop exactly and 17 were within eight levels per channel. The standalone Compositor decoder read 23 of 26 files.",
    "",
    "Photoshop reopened all 26 PhotoCraft saves after a blank layer was added. The 23 eight-bit files rendered identically in Photoshop before and after. This check does not establish that existing layers can still be edited.",
    "",
    "On the 145 MiB photo, the Photoshop script recorded a median of 1.42 seconds and PhotoCraft in Chromium recorded 5.59 seconds. Only the browser test waited for a redraw. The timings cannot establish which app responds faster.",
    "",
    "[Per-file data (CSV)](/store-preview/samples/psd/results.csv) · [Reproduction instructions](https://github.com/BuilderIO/agent-native/tree/main/packages/docs/scripts/store-evidence/psd-import)",
    "",
  ];
  const coding = evidenceUrl.replace("/README.md", "/coding-tools/");
  return [
    {
      ...benchmarkIndex,
      markdown: [
        "# " + benchmarkIndex.title,
        "",
        benchmarkIndex.description,
        "",
        ...benchmarkPairs.map(benchmarkLink),
        "",
        methodLink,
        "- [All comparison guides](/apps/alternatives/)",

        "",
      ].join("\n"),
    },
    {
      ...benchmarkMethodology,
      markdown: methodologyMarkdown(),
    },
    ...benchmarkPairs.map(
      ({ id, slug, app, original, path, title, description }) => {
        const lines = ["# " + title, "", description, ""];
        if (id === "t3-code") {
          lines.push(
            "Both clients preserved the existing files after a failed CSV edit and applied the same fix on retry. A script supplied the tool calls and the solution, so the test measures recovery and file preservation.",
            "",
            `[Startup trials](${coding}README.md) · [Recovery trials](${coding}controls/README.md)`,
            "",
            "- [OpenCode](/apps/store/opencode/)",
            "- [T3 Code](/apps/store/t3/)",
          );
        } else {
          const row = rows.find((item) => item.id === id);
          if (!row) throw new Error("Missing benchmark results for " + id);
          const project = development(app);
          lines.push(
            `${app} fully supports ${row.supported} of the ${row.supported + row.partial + row.missing + row.unknown} tasks we checked in ${original}.`,
            "",
            `- Core features · ${row.supported} supported, ${row.partial} partial, ${row.missing} missing, ${row.unknown} unverified`,
          );
          if (project)
            lines.push(
              `- [Development](${project.url}) · commits in ${project.active} of 12 weeks through ${through}`,
            );
          if (row.performance !== null)
            lines.push(`- Performance · ${row.performance.toFixed(1)}/100`);
          if (row.feedback !== null)
            lines.push(
              `- User sentiment · ${row.feedback}/100 from ${row.reports} reports`,
            );
          lines.push("");
          if (path === photoshopStudy.path) lines.push(...study);
          lines.push(
            `- [${original} alternatives](${alternativesPath}${slug}/)`,
            `- [${app}](/apps/store/${id}/)`,
          );
        }
        const related = benchmarkPairs.filter(
          (other) =>
            other.id !== id &&
            (other.slug === slug ||
              other.app === original ||
              other.original === app),
        );
        lines.push(...related.map(benchmarkLink), methodLink, indexLink, "");
        return { path, title, description, markdown: lines.join("\n") };
      },
    ),
  ];
}
