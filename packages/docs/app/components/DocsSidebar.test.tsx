import { existsSync } from "node:fs";
import { join } from "node:path";

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { docsI18nCatalog } from "../i18n";
import { docsSlugFromPathname } from "./docs-locale";
import {
  flattenDocsNavItems,
  getDocsNavItems,
  getDocsNavSections,
} from "./docsNavItems";
import { getActiveDocsNavGroupPath } from "./docsNavState";
import DocsSidebar from "./DocsSidebar";

function renderSidebar(path: string) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale="en-US"
        initialPreference="en-US"
        persistPreference={false}
      >
        <DocsSidebar />
      </AgentNativeI18nProvider>
    </MemoryRouter>,
  );
}

function getLinkMarkup(html: string, href: string) {
  const match = html.match(new RegExp(`<a\\b[^>]*href="${href}"[^>]*>`));

  if (!match) {
    throw new Error(`Expected sidebar link for ${href}`);
  }

  return match[0];
}

function docsContentDir() {
  const candidates = [
    join(process.cwd(), "../core/docs/content"),
    join(process.cwd(), "packages/core/docs/content"),
  ];
  const dir = candidates.find((candidate) => existsSync(candidate));

  if (!dir) {
    throw new Error(
      `Could not find docs content directory from ${process.cwd()}`,
    );
  }

  return dir;
}

function framework() {
  const section = getDocsNavSections("en-US").find(
    (candidate) => candidate.id === "framework",
  );
  if (!section) throw new Error("Missing Framework section");
  return section;
}

function frameworkGroup(id: string) {
  const group = framework().items.find((item) => item.id === id);
  if (!group?.children) throw new Error(`Missing Framework group: ${id}`);
  return { ...group, children: group.children };
}

function hasDocSource(slug: string) {
  const contentDir = docsContentDir();
  return [".mdx", ".md"].some((extension) =>
    existsSync(join(contentDir, `${slug}${extension}`)),
  );
}

describe("DocsSidebar", () => {
  it("keeps every nav destination backed by a docs source file", () => {
    const missing = getDocsNavItems()
      .map((item) => ({
        path: item.to,
        slug: docsSlugFromPathname(item.to),
      }))
      .filter(
        (item): item is { path: string; slug: string } =>
          typeof item.slug === "string",
      )
      .filter((item) => !hasDocSource(item.slug));

    expect(missing).toEqual([]);
  });

  // oracle-change: "Mod your own app" and "Custom frontend" were folded into the Mods page.
  // oracle-change: App names the single desktop client in the docs navigation.
  it("has exactly App, Skills and Framework at the top level", () => {
    const sections = getDocsNavSections("en-US");
    expect(sections.map(({ title, to }) => [title, to])).toEqual([
      ["App", "/docs/desktop/"],
      ["Skills", "/docs/skills/"],
      ["Framework", "/docs/getting-started/"],
    ]);
    expect(sections[0]?.items.map(({ label, to }) => [label, to])).toEqual([
      ["Getting Started", "/docs/desktop/"],
      ["Mods", "/docs/mods/"],
    ]);
    expect(sections[1]?.items.map(({ label, to }) => [label, to])).toEqual([
      ["Getting Started", "/docs/skills/"],
      ["CLI", undefined],
    ]);
    expect(sections[1]?.items.at(-1)?.children?.map((item) => item.to)).toEqual(
      [
        "/docs/mod-cli/",
        "/docs/mod-cli-install/",
        "/docs/mod-cli-stack/",
        "/docs/mod-cli-publish/",
        "/docs/mod-cli-reference/",
      ],
    );
  });

  it("starts each section on its own first page", () => {
    for (const section of getDocsNavSections("fr-FR"))
      expect(section.to).toBe(flattenDocsNavItems(section.items)[0]?.to);
  });

  it("shows only the current section's pages", () => {
    const apps = renderSidebar("/docs/mods/");
    expect(getLinkMarkup(apps, "/docs/mods/")).toContain("is-active");
    expect(getLinkMarkup(apps, "/docs/mods/")).toContain('aria-current="page"');
    for (const other of ["/docs/skills/", "/docs/getting-started/"])
      expect(getLinkMarkup(apps, other)).not.toContain("aria-current");
    expect(apps).not.toContain('href="/docs/mod-cli/"');
    expect(apps).not.toContain('href="/docs/key-concepts/"');

    const cli = renderSidebar("/docs/mod-cli-stack/");
    expect(getLinkMarkup(cli, "/docs/mod-cli-stack/")).toContain("is-active");
    expect(cli).toContain('aria-expanded="true"');
    expect(cli).not.toContain('href="/docs/mods/"');
  });

  it("offers just the three sections on the docs start page", () => {
    const home = renderSidebar("/docs/");
    expect(home.match(/<a\b/g)).toHaveLength(3);
    expect(home).not.toContain("aria-current");
  });

  it("lists every page in exactly one section", () => {
    const owners = new Map<string, Set<string>>();
    for (const section of getDocsNavSections("en-US"))
      for (const { to } of flattenDocsNavItems(section.items)) {
        const path = to.split("#")[0] ?? to;
        owners.set(path, (owners.get(path) ?? new Set()).add(section.id));
      }
    expect([...owners].filter(([, sections]) => sections.size > 1)).toEqual([]);
  });

  // oracle-change: the framework comparison page joined the menu.
  it("keeps Framework's first pages and groups in order", () => {
    const { items } = framework();
    expect(items.map((item) => item.id)).toEqual([
      "getting-started",
      "create-with-an-agent",
      "agent-native-vs-nextjs-remix-astro",
      "what-is-agent-native",
      "key-concepts",
      "deployment",
      "toolkits",
      "core-architecture",
      "templates",
      "data-auth-governance",
      "using-your-agent",
      "agent-resources",
      "integrations",
      "advanced-runtime",
      "actions-package",
      "legacy-apps",
    ]);
    const ids = (id: string) =>
      frameworkGroup(id).children.map((item) => item.id);
    const nested = (group: string, id: string) =>
      frameworkGroup(group)
        .children.find((item) => item.id === id)
        ?.children?.map((item) => item.id);

    expect(ids("deployment")).toEqual([
      "deployment",
      "deploy-an-app",
      "workspace-deployment",
      "deployment-providers",
      "database-providers",
      "deployment-production",
    ]);
    expect(nested("deployment", "deployment-providers")).toEqual([
      "node-js",
      "docker",
      "vercel",
      "netlify",
      "cloudflare",
      "render",
      "koyeb",
      "deno-deploy",
      "azure-static-web-apps",
      "aws-lambda",
      "aws-amplify",
    ]);
    expect(nested("deployment", "database-providers")).toEqual([
      "database-neon",
      "database-supabase",
      "database-prisma-postgres",
      "database-aws-rds",
      "database-cloud-sql",
      "database-azure-postgres",
      "database-postgres",
    ]);
    expect(nested("deployment", "deployment-production")).toEqual([
      "ssr-caching",
      "deployment-environment-variables",
      "updating-ui-in-production",
    ]);
    const core = ids("core-architecture");
    expect(core.indexOf("actions-section")).toBeLessThan(
      core.indexOf("agent-surfaces"),
    );
    expect(core.slice(-2)).toEqual([
      "environment-variables",
      "agent-native-config",
    ]);
    expect(ids("templates")).toEqual([
      "cloneable-saas",
      "creating-templates",
      "syncing-template-changes",
      "pure-agent-apps",
    ]);
    expect(ids("using-your-agent")).toContain("embedding-sdk");
    expect(ids("agent-resources")).toContain("writing-agent-instructions");
    expect(ids("toolkits")).toEqual([
      "agent-native-toolkit",
      "toolkit-feature-kits",
      "toolkit-app-chrome",
      "toolkit-capability-packages",
      "toolkit-foundations",
    ]);
    expect(nested("toolkits", "toolkit-foundations")).toEqual([
      "toolkit-ui",
      "toolkit-editors-canvases",
      "toolkit-context-knowledge",
    ]);
    expect(
      flattenDocsNavItems(frameworkGroup("legacy-apps").children).map(
        (item) => item.to,
      ),
    ).toEqual(
      expect.arrayContaining([
        "/docs/template-chat/",
        "/docs/template-plan/",
        "/docs/template-slides/",
        "/docs/template-analytics/",
      ]),
    );
    expect(getDocsNavItems().map((item) => item.id)).not.toContain("frames");
  });

  it("opens the groups that hold the current page and keeps the rest inert", () => {
    expect(
      getActiveDocsNavGroupPath(
        framework().items,
        "/docs/template-chat-features/",
      ),
    ).toEqual(["legacy-apps", "chat-group"]);

    const html = renderSidebar("/docs/tracking");
    const activeLink = getLinkMarkup(html, "/docs/tracking/");
    const closedLink = getLinkMarkup(html, "/docs/creating-templates/");
    expect(activeLink).toContain("is-active");
    expect(activeLink).toContain('data-an-prefetch="viewport"');
    expect(activeLink).not.toContain("tabindex");
    expect(closedLink).not.toContain("data-an-prefetch");
    expect(closedLink).toContain('tabindex="-1"');
    expect(html).toContain('data-state="closed" aria-hidden="true" inert=""');
  });

  it("marks each group that contains the current page", () => {
    const buttonForLabel = (html: string, label: string) => {
      const labelPosition = html.indexOf(`<span>${label}</span>`);
      if (labelPosition < 0) throw new Error(`Missing sidebar label: ${label}`);
      const buttonPosition = html.lastIndexOf("<button", labelPosition);
      const buttonEnd = html.indexOf(">", buttonPosition);
      if (buttonPosition < 0 || buttonEnd > labelPosition) {
        throw new Error(`Missing sidebar toggle: ${label}`);
      }
      return html.slice(buttonPosition, buttonEnd + 1);
    };
    const marked = 'data-active-descendant="true"';

    const docker = renderSidebar("/docs/docker/");
    expect(buttonForLabel(docker, "Deployment")).toContain(marked);
    expect(buttonForLabel(docker, "Hosting Providers")).toContain(marked);
    expect(buttonForLabel(docker, "Database providers")).not.toContain(marked);

    const shared = renderSidebar("/docs/notifications/");
    for (const label of ["Toolkit", "Integrations"])
      expect(buttonForLabel(shared, label)).toContain(marked);
  });
});
