import { existsSync } from "node:fs";
import { join } from "node:path";

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../i18n";
import { docsSlugFromPathname } from "./docs-locale";
import {
  getDocsNavItems,
  getDocsNavSections,
  getStoreDocsNavSections,
  type NavItem,
} from "./docsNavItems";
import {
  getActiveDocsNavGroupPath,
  getActiveDocsNavSectionId,
} from "./docsNavState";
import DocsSidebar from "./DocsSidebar";
import * as storeFlag from "./store-site/store-site-flag";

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

  it("opens Apps and mods for the desktop guide and Framework for existing docs links", () => {
    const guide = renderSidebar("/docs/desktop/");
    expect(guide).toContain("Apps and mods");
    expect(guide).toContain(
      'aria-expanded="true" aria-controls="docs-sidebar-section-0"',
    );
    expect(getLinkMarkup(guide, "/docs/desktop/")).toContain("is-active");
    const cli = renderSidebar("/docs/mod-cli-stack/");
    expect(getLinkMarkup(cli, "/docs/mod-cli-stack/")).toContain("is-active");
    // oracle-change: Mod CLI now sits between Apps and mods and Framework.
    const framework = renderSidebar("/docs/");
    expect(framework).toContain(
      'aria-expanded="true" aria-controls="docs-sidebar-section-2"',
    );
    expect(getLinkMarkup(framework, "/docs/")).toContain("is-active");
  });

  it("keeps the overview section expanded without a toggle during rollback", () => {
    using rollback = vi.spyOn(storeFlag, "useStoreSite");
    rollback.mockReturnValue(false);
    const html = renderSidebar("/docs");

    expect(html).toContain("Overview");
    expect(html).toContain('href="/docs/"');
    expect(html).not.toContain('aria-controls="docs-sidebar-section-0"');
  });

  it("keeps Deployment in its own top-level section with grouped links", () => {
    const sections = getDocsNavSections("en-US");
    const overview = sections.find((section) => section.id === "overview");
    const deployment = sections.find((section) => section.id === "deployment");
    const coreArchitecture = sections.find(
      (section) => section.id === "core-architecture",
    );
    const sectionIds = sections.map((section) => section.id);

    expect(overview?.items.map((item) => item.id)).toEqual([
      "getting-started",
      "create-with-an-agent",
      "what-is-agent-native",
      "key-concepts",
    ]);
    expect(deployment?.items.map((item) => item.id)).toEqual([
      "deployment",
      "deploy-an-app",
      "workspace-deployment",
      "deployment-providers",
      "database-providers",
      "deployment-production",
    ]);
    const providerGroup = deployment?.items.find(
      (item) => item.id === "deployment-providers",
    );
    expect(providerGroup?.children?.map((item) => item.id)).toEqual([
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
    const databaseGroup = deployment?.items.find(
      (item) => item.id === "database-providers",
    );
    expect(databaseGroup?.children?.map((item) => item.id)).toEqual([
      "database-neon",
      "database-supabase",
      "database-prisma-postgres",
      "database-aws-rds",
      "database-cloud-sql",
      "database-azure-postgres",
      "database-postgres",
    ]);
    const productionGroup = deployment?.items.find(
      (item) => item.id === "deployment-production",
    );
    expect(productionGroup?.children?.map((item) => item.id)).toEqual([
      "ssr-caching",
      "deployment-environment-variables",
      "updating-ui-in-production",
    ]);
    expect(sectionIds.indexOf("overview")).toBeLessThan(
      sectionIds.indexOf("deployment"),
    );
    const coreItemIds = coreArchitecture?.items.map((item) => item.id) ?? [];
    expect(coreItemIds).toContain("agent-surfaces");
    expect(coreItemIds.indexOf("actions-section")).toBeLessThan(
      coreItemIds.indexOf("agent-surfaces"),
    );
    expect(coreItemIds.slice(-2)).toEqual([
      "environment-variables",
      "agent-native-config",
    ]);
    // oracle-change: Preserve existing sections in order after the new CLI quickstart.
    expect(sectionIds.slice(0, 6)).toEqual([
      "overview",
      "mod-cli",
      "deployment",
      "toolkits",
      "core-architecture",
      "apps",
    ]);

    const apps = sections.find((section) => section.id === "apps");
    expect(apps?.items.slice(0, 4).map((item) => item.id)).toEqual([
      "cloneable-saas",
      "creating-templates",
      "syncing-template-changes",
      "pure-agent-apps",
    ]);
    expect(sectionIds).not.toContain("build-apps");

    const usingYourAgent = sections.find(
      (section) => section.id === "using-your-agent",
    );
    expect(usingYourAgent?.items.map((item) => item.id)).toContain(
      "embedding-sdk",
    );

    const agentResources = sections.find(
      (section) => section.id === "agent-resources",
    );
    expect(agentResources?.items.map((item) => item.id)).toContain(
      "writing-agent-instructions",
    );
    expect(getDocsNavItems().map((item) => item.id)).not.toContain("frames");
  });

  it("uses the Agent Resources section and canonical overview link", () => {
    const html = renderSidebar("/docs/agent-resources");

    expect(html).toContain("Agent Resources");
    expect(html).toContain("Agent Resources Overview");
    expect(html).toContain('href="/docs/agent-resources/"');
    expect(html).not.toContain('href="/docs/workspace/"');
  });

  it("expands the section that contains the active docs page", () => {
    const html = renderSidebar("/docs/tracking");

    expect(html).toContain("Tracking &amp; Analytics");
    expect(html).toContain('href="/docs/tracking/"');
    expect(html).toContain('aria-expanded="true"');

    const activeLink = getLinkMarkup(html, "/docs/tracking/");
    const closedLink = getLinkMarkup(html, "/docs/creating-templates/");

    expect(activeLink).toContain('data-an-prefetch="viewport"');
    expect(activeLink).not.toContain("tabindex");
    expect(closedLink).not.toContain("data-an-prefetch");
    expect(closedLink).toContain('tabindex="-1"');
    expect(html).toContain('data-state="closed" aria-hidden="true" inert=""');
  });

  it("renders the Plans group as a chevron-only toggle with nested sub-items", () => {
    const html = renderSidebar("/docs/template-plan");

    expect(html).toContain("sidebar-group-trigger");
    expect(html).not.toContain('href="/docs/visual-plans/"');

    expect(html).toContain("docs-sidebar-subitems");
    const mainDocLink = getLinkMarkup(html, "/docs/template-plan/");
    expect(mainDocLink).toContain("sidebar-sublink");
    expect(html).toContain('href="/docs/pr-visual-recap/"');
    expect(html).toContain('href="/docs/plan-plugin/"');
  });

  it("groups Toolkit foundations after product-facing docs without same-page child links", () => {
    const html = renderSidebar("/docs/toolkit-collaboration");
    const toolkitSection = getDocsNavSections("en-US").find(
      (section) => section.id === "toolkits",
    );
    const toolkitLinks = getDocsNavItems().filter(
      (item) =>
        item.to === "/docs/agent-native-toolkit/" ||
        item.to.startsWith("/docs/toolkit-"),
    );

    expect(html).toContain("Toolkit");
    expect(toolkitLinks.length).toBeGreaterThan(0);
    for (const item of toolkitLinks) {
      expect(html).toContain(`href="${item.to}"`);
    }
    expect(html).not.toContain('href="/docs/custom-design-system/"');

    const activeLink = getLinkMarkup(html, "/docs/toolkit-collaboration/");
    expect(activeLink).toContain("is-active");

    expect(toolkitSection?.items.map((item) => item.id)).toEqual([
      "agent-native-toolkit",
      "toolkit-feature-kits",
      "toolkit-app-chrome",
      "toolkit-capability-packages",
      "toolkit-foundations",
    ]);
    const foundations = toolkitSection?.items.find(
      (item) => item.id === "toolkit-foundations",
    );
    expect(foundations?.children?.map((item) => item.id)).toEqual([
      "toolkit-ui",
      "toolkit-editors-canvases",
      "toolkit-context-knowledge",
    ]);

    const uiPrimitivesHtml = renderSidebar("/docs/toolkit-ui");
    const editorsHtml = renderSidebar("/docs/toolkit-editors-canvases");
    expect(uiPrimitivesHtml).toContain('href="/docs/toolkit-ui/"');
    expect(uiPrimitivesHtml).not.toContain("Data Grid");
    expect(editorsHtml).toContain('href="/docs/toolkit-editors-canvases/"');
    expect(editorsHtml).not.toContain("Canvas Interactions");
  });

  it("expands the Apps section and the Plans group on a plan sub-doc", () => {
    const html = renderSidebar("/docs/template-plan");

    expect(html).toContain("Apps");
    expect(html).toContain('aria-expanded="true"');

    const activeLink = getLinkMarkup(html, "/docs/template-plan/");
    expect(activeLink).toContain("is-active");
    expect(activeLink).toContain('data-an-prefetch="viewport"');
  });

  it("marks the current page's parent section and group", () => {
    const html = renderSidebar("/docs/docker/");
    const buttonForLabel = (label: string) => {
      const labelPosition = html.indexOf(`<span>${label}</span>`);
      if (labelPosition < 0) throw new Error(`Missing sidebar label: ${label}`);
      const buttonPosition = html.lastIndexOf("<button", labelPosition);
      const buttonEnd = html.indexOf(">", buttonPosition);
      if (buttonPosition < 0 || buttonEnd > labelPosition) {
        throw new Error(`Missing sidebar toggle: ${label}`);
      }
      return html.slice(buttonPosition, buttonEnd + 1);
    };

    expect(buttonForLabel("Deployment")).toContain(
      'data-active-descendant="true"',
    );
    expect(buttonForLabel("Hosting Providers")).toContain(
      'data-active-descendant="true"',
    );
    expect(buttonForLabel("Database providers")).not.toContain(
      "data-active-descendant",
    );
  });

  it("marks every section and group containing a shared page", () => {
    const html = renderSidebar("/docs/notifications/");
    const navSections = getDocsNavSections("en-US");
    const sections = navSections.filter((section) =>
      ["integrations", "toolkits"].includes(section.id),
    );
    expect(sections).toHaveLength(2);
    const toolkit = sections.find((section) => section.id === "toolkits");
    const toolkitGroup = toolkit?.items.find((item) =>
      item.children?.some((child) => child.to === "/docs/notifications/"),
    );
    if (!toolkitGroup) throw new Error("Missing Toolkit notifications group");
    for (const title of [
      ...sections.map((section) => section.title),
      toolkitGroup.label,
    ]) {
      const label = `<span>${title}</span>`;
      const start = html.indexOf(label);
      expect(start).toBeGreaterThan(-1);
      const buttonStart = html.lastIndexOf("<button", start);
      const buttonEnd = html.indexOf(">", buttonStart);
      expect(html.slice(buttonStart, buttonEnd + 1)).toContain(
        'data-active-descendant="true"',
      );
    }
    expect(html).toContain('href="/docs/notifications/"');
  });

  it("gives the Mod CLI guides their own collapsible section", () => {
    const sections = getStoreDocsNavSections("en-US");
    expect(sections.map((section) => section.title)).toEqual([
      "Apps and mods",
      "Mod CLI and skills",
      "Framework",
    ]);
    expect(sections.some((section) => section.open)).toBe(false);
    expect(sections.at(0)?.items.map((item) => item.to)).toEqual([
      "/docs/desktop/",
      "/docs/mods/",
    ]);

    expect(sections.at(1)?.items.map((item) => item.to)).toEqual([
      "/docs/mod-cli/",
      "/docs/mod-cli-install/",
      "/docs/mod-cli-stack/",
      "/docs/mod-cli-publish/",
      "/docs/mod-cli-reference/",
    ]);

    // Forms, Analytics and Dispatch are not separate Apps entries.
    const appLabels = sections.at(0)?.items.map((item) => item.label);
    expect(appLabels).toEqual(["Desktop guide", "Install mods"]);
  });

  it("keeps every old docs destination reachable under Framework", () => {
    const collect = (items: NavItem[]): string[] =>
      items.flatMap((item) => [
        ...(item.to ? [item.to] : []),
        ...collect(item.children ?? []),
      ]);
    const framework = getStoreDocsNavSections("en-US").find(
      (section) => section.id === "store-framework",
    );
    if (!framework) throw new Error("Missing Framework section");
    const previewPaths = new Set(collect(framework.items));
    // oracle-change: The CLI guides are siblings of Framework.
    const oldPaths = getDocsNavItems("en-US")
      .filter((item) => !item.id.startsWith("mod-cli"))
      .map((item) => item.to)
      .filter((to) => !to.startsWith("/docs/desktop"));
    expect(oldPaths.filter((to) => !previewPaths.has(to))).toEqual([]);

    const legacy = framework.items.find((item) => item.id === "legacy-apps");
    expect(legacy?.label).toBe("Legacy apps");
    expect(collect(legacy?.children ?? [])).toEqual(
      expect.arrayContaining([
        "/docs/template-chat/",
        "/docs/template-plan/",
        "/docs/template-slides/",
        "/docs/template-analytics/",
      ]),
    );
  });

  it("resolves the open chain through nested store preview groups", () => {
    const sections = getStoreDocsNavSections("en-US");
    expect(
      getActiveDocsNavGroupPath(sections, "/docs/template-chat-features/"),
    ).toEqual(["legacy-apps", "chat-group"]);
    expect(getActiveDocsNavGroupPath(sections, "/docs/desktop/")).toEqual([]);
    expect(getActiveDocsNavSectionId(sections, "/docs/desktop/")).toBe(
      "store-apps",
    );
    expect(getActiveDocsNavSectionId(sections, "/docs/mods/")).toBe(
      "store-apps",
    );
    expect(
      getActiveDocsNavSectionId(sections, "/docs/template-chat-features/"),
    ).toBe("store-framework");
  });

  it("leaves the regular docs sections unchanged outside the preview", () => {
    const sections = getDocsNavSections("en-US");
    expect(sections.filter((section) => section.open)).toHaveLength(1);
    expect(sections.at(0)?.open).toBe(true);
    expect(sections.at(0)?.title).toBe("Overview");
    expect(getDocsNavItems("en-US").map((i) => i.to)).not.toContain(
      "/docs/desktop/",
    );
  });
});
