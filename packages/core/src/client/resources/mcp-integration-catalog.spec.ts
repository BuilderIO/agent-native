import { afterEach, describe, expect, it, vi } from "vitest";

import {
  buildMcpOAuthStartUrl,
  createMcpIntegrationFormDefaults,
  DEFAULT_MCP_INTEGRATIONS,
  findMcpIntegrationForText,
  findMcpIntegrationForToolName,
  filterMcpIntegrations,
  getMcpIntegrationApiFallback,
  getDefaultMcpIntegrations,
  isCustomMcpIntegrationEnabled,
  isMcpIntegrationUrl,
  isMcpIntegrationCatalogAvailable,
  isMcpConnectionFailureText,
  isMcpConnectionSuggestionText,
  mcpIntegrationAuthLabel,
  mergeDefaultMcpIntegrations,
  navigateToMcpOAuthStart,
  resolveMcpIntegrationScope,
  shouldOfferMcpIntegrationOrganizationScope,
  shouldOfferMcpOrganizationScope,
  supportsMcpIntegrationOrganizationScope,
} from "./mcp-integration-catalog.js";

describe("MCP integration catalog", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("adds the popup return when OAuth starts on a separate server", () => {
    const popup = { opener: {} } as unknown as Window;
    const open = vi.fn(() => popup);
    vi.stubGlobal("window", {
      open,
      location: {
        href: "https://app.example.test/settings",
        origin: "https://app.example.test",
        pathname: "/settings",
      },
      __AGENT_NATIVE_CONFIG__: { apiBaseUrl: "https://api.example.test" },
    });

    expect(
      navigateToMcpOAuthStart(
        "https://api.example.test/_agent-native/mcp/servers/oauth/start",
      ),
    ).toBe(true);

    const popupUrl = new URL(open.mock.calls[0]![0] as string);
    expect(popupUrl.origin).toBe("https://api.example.test");
    expect(popupUrl.searchParams.get("return")).toBe(
      "/_agent-native/oauth/popup?complete=workspace-connection",
    );
  });

  it("opens OAuth setup without replacing the current app", () => {
    const popup = {
      opener: {},
    } as unknown as Window;
    const open = vi.fn(() => popup);
    vi.stubGlobal("window", {
      open,
      location: {
        href: "https://content.example.test/settings",
        origin: "https://content.example.test",
        pathname: "/settings",
      },
    });

    expect(
      navigateToMcpOAuthStart("/_agent-native/mcp/servers/oauth/start"),
    ).toBe(true);

    const popupUrl = new URL(open.mock.calls[0]![0] as string);
    expect(popupUrl.href).toBe(
      "https://content.example.test/_agent-native/mcp/servers/oauth/start?return=%2F_agent-native%2Foauth%2Fpopup%3Fcomplete%3Dworkspace-connection",
    );
    expect(open).toHaveBeenCalledWith(
      popupUrl.href,
      "_blank",
      "width=640,height=760",
    );
    expect(popup.opener).toBeNull();

    open.mockReturnValueOnce(null);
    expect(
      navigateToMcpOAuthStart("/_agent-native/mcp/servers/oauth/start"),
    ).toBe(false);

    open.mockImplementationOnce(() => {
      throw new Error("blocked");
    });
    expect(
      navigateToMcpOAuthStart("/_agent-native/mcp/servers/oauth/start"),
    ).toBe(false);
  });

  it("keeps an existing MCP OAuth completion return URL for agent resume", () => {
    const popup = {} as Window;
    const open = vi.fn(() => popup);
    vi.stubGlobal("window", {
      open,
      location: {
        href: "https://content.example.test/settings",
        origin: "https://content.example.test",
      },
    });

    const startUrl = new URL(
      "/_agent-native/mcp/servers/oauth/start?return=%2F_agent-native%2Foauth%2Fpopup%3Fcomplete%3Dworkspace-connection%26resume%3D8d1bd7cf-419e-4ff0-8545-19dedb819154",
      "https://content.example.test",
    );
    expect(navigateToMcpOAuthStart(startUrl.href)).toBe(true);
    expect(
      new URL(open.mock.calls[0]![0] as string).searchParams.get("return"),
    ).toBe(
      "/_agent-native/oauth/popup?complete=workspace-connection&resume=8d1bd7cf-419e-4ff0-8545-19dedb819154",
    );
  });

  it("includes direct-connect defaults that do not need headers", () => {
    const context7 = DEFAULT_MCP_INTEGRATIONS.find(
      (integration) => integration.id === "context7",
    );
    const semgrep = DEFAULT_MCP_INTEGRATIONS.find(
      (integration) => integration.id === "semgrep",
    );

    expect(context7?.url).toBe("https://mcp.context7.com/mcp");
    expect(context7?.authMode).toBe("none");
    expect(semgrep?.url).toBe("https://mcp.semgrep.ai/mcp");
    expect(semgrep?.authMode).toBe("none");
  });

  it("opts only verified shared-capable integrations into organization scope", () => {
    const context7 = DEFAULT_MCP_INTEGRATIONS.find(
      (integration) => integration.id === "context7",
    )!;
    const exa = DEFAULT_MCP_INTEGRATIONS.find(
      (integration) => integration.id === "exa",
    )!;
    const gong = DEFAULT_MCP_INTEGRATIONS.find(
      (integration) => integration.id === "gong",
    )!;
    const hubspot = DEFAULT_MCP_INTEGRATIONS.find(
      (integration) => integration.id === "hubspot",
    )!;

    expect(context7.supportsOrganizationScope).toBe(true);
    expect(exa.supportsOrganizationScope).toBe(true);
    expect(gong.supportsOrganizationScope).toBe(true);
    expect(hubspot.supportsOrganizationScope).not.toBe(true);
    expect(supportsMcpIntegrationOrganizationScope(context7)).toBe(true);
    expect(supportsMcpIntegrationOrganizationScope(hubspot)).toBe(false);
    expect(
      shouldOfferMcpIntegrationOrganizationScope(context7, true, true),
    ).toBe(true);
    expect(
      shouldOfferMcpIntegrationOrganizationScope(context7, true, false),
    ).toBe(false);
    expect(
      shouldOfferMcpIntegrationOrganizationScope(hubspot, true, true),
    ).toBe(false);
  });

  it("replaces one remote MCP preset without dropping the rest", () => {
    const slack = DEFAULT_MCP_INTEGRATIONS.find(
      (integration) => integration.id === "slack",
    )!;
    const merged = mergeDefaultMcpIntegrations([
      { ...slack, name: "Acme Slack" },
    ]);

    expect(merged).toHaveLength(DEFAULT_MCP_INTEGRATIONS.length);
    expect(merged.find(({ id }) => id === "slack")?.name).toBe("Acme Slack");
    expect(merged.find(({ id }) => id === "stripe")?.name).toBe("Stripe");
  });

  it("searches names, providers, use cases, urls, and keywords", () => {
    expect(filterMcpIntegrations("inbox").map((item) => item.id)).toContain(
      "atomicmail",
    );
    expect(filterMcpIntegrations("postgres").map((item) => item.id)).toEqual([
      "supabase",
      "neon",
    ]);
    expect(filterMcpIntegrations("issues").map((item) => item.id)).toEqual(
      expect.arrayContaining([
        "sentry",
        "linear",
        "atlassian",
        "github",
        "gitlab",
      ]),
    );
    expect(filterMcpIntegrations("jira").map((item) => item.id)).toEqual([
      "atlassian",
    ]);
    expect(
      filterMcpIntegrations("mcp.sentry.dev").map((item) => item.id),
    ).toEqual(["sentry"]);
  });

  it("opens the Atomic Mail mailbox with OAuth and no pasted token", () => {
    const [mail] = filterMcpIntegrations("mailbox");
    expect(mail).toMatchObject({
      provider: "atomicmail",
      authMode: "oauth",
      connectionMode: "oauth",
      availability: "ready",
    });
    expect(createMcpIntegrationFormDefaults(mail)).toEqual({
      name: "Atomic Mail",
      description: expect.stringMatching(/inbox/i),
      url: "https://mcp.atomicmail.ai/mcp",
      headersText: "",
    });
    expect(findMcpIntegrationForText("Connect AtomicMail")).toBe(mail);
    expect(findMcpIntegrationForText("Read https://app.atomicmail.ai/")).toBe(
      mail,
    );
  });

  it("prefills form values from a selected preset without fabricating headers", () => {
    const sentry = DEFAULT_MCP_INTEGRATIONS.find(
      (integration) => integration.id === "sentry",
    );

    expect(createMcpIntegrationFormDefaults(sentry)).toEqual({
      name: "Sentry",
      url: "https://mcp.sentry.dev/mcp",
      description: "Inspect issues, events, and debugging data.",
      headersText: "",
    });
  });

  it("includes the OAuth endpoint and setup guidance for Atlassian", () => {
    const atlassian = DEFAULT_MCP_INTEGRATIONS.find(
      (integration) => integration.id === "atlassian",
    );

    expect(atlassian).toMatchObject({
      url: "https://mcp.atlassian.com/v1/mcp/authv2",
      authMode: "oauth",
      docsUrl:
        "https://developer.atlassian.com/cloud/rovo-mcp/guides/getting-started/",
      setupNoteKey: "mcpIntegrations.catalog.atlassian.setupNote",
    });
  });

  it("catalogs Sigma with its organization-specific OAuth endpoint", () => {
    const sigma = DEFAULT_MCP_INTEGRATIONS.find(
      (integration) => integration.id === "sigma",
    );

    expect(sigma).toMatchObject({
      url: "",
      authMode: "oauth",
      connectionMode: "oauth",
      availability: "ready",
      verification: "preflight-only",
      docsUrl: "https://help.sigmacomputing.com/docs/use-sigma-mcp-server",
      setupNoteKey: "mcpIntegrations.catalog.sigma.setupNote",
    });
    expect(sigma?.supportsOrganizationScope).not.toBe(true);
    expect(filterMcpIntegrations("sigma").map((item) => item.id)).toEqual([
      "sigma",
    ]);
    expect(findMcpIntegrationForText("Connect Sigma")?.id).toBe("sigma");
    expect(findMcpIntegrationForText("Connect Sigma dashboard")?.id).toBe(
      "sigma",
    );
    expect(findMcpIntegrationForText("Show me Sigma dashboards")?.id).toBe(
      "sigma",
    );
    expect(findMcpIntegrationForText("Analyze my Sigma dashboard")?.id).toBe(
      "sigma",
    );
    expect(findMcpIntegrationForText("Explore Sigma workbooks")?.id).toBe(
      "sigma",
    );
    expect(
      findMcpIntegrationForText("Find the sigma of this distribution"),
    ).toBe(null);
    expect(
      isMcpIntegrationUrl(sigma!, "https://acme.sigmacomputing.com/mcp"),
    ).toBe(true);
    expect(isMcpIntegrationUrl(sigma!, "https://example.com/mcp")).toBe(false);
  });

  it("records logo and provider-gating metadata for remote directory entries", () => {
    const context7 = DEFAULT_MCP_INTEGRATIONS.find(
      (integration) => integration.id === "context7",
    );
    const semgrep = DEFAULT_MCP_INTEGRATIONS.find(
      (integration) => integration.id === "semgrep",
    );
    const cloudflare = DEFAULT_MCP_INTEGRATIONS.find(
      (integration) => integration.id === "cloudflare",
    );
    const figma = DEFAULT_MCP_INTEGRATIONS.find(
      (integration) => integration.id === "figma",
    );
    const granola = DEFAULT_MCP_INTEGRATIONS.find(
      (integration) => integration.id === "granola",
    );

    expect(context7?.logoUrl).toMatch(
      /^data:image\/(?:x-icon|vnd\.microsoft\.icon);base64,/,
    );
    expect(semgrep?.logoUrl).toMatch(
      /^data:image\/(?:x-icon|vnd\.microsoft\.icon);base64,/,
    );
    expect(cloudflare).toMatchObject({
      url: "https://mcp.cloudflare.com/mcp",
      authMode: "oauth",
      connectionMode: "oauth",
      availability: "ready",
    });
    expect(cloudflare?.logoUrl).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(granola?.logoUrl).toMatch(/^data:image\/png;base64,/);
    expect(figma).toMatchObject({
      url: "https://mcp.figma.com/mcp",
      connectionMode: "manual",
      availability: "client-restricted",
      setupNoteKey: "mcpIntegrations.catalog.figma.setupNote",
      apiFallback: {
        secretKey: "FIGMA_ACCESS_TOKEN",
        docsUrl:
          "https://developers.figma.com/docs/rest-api/personal-access-tokens/",
        templateUses: ["design"],
      },
    });
    expect(getMcpIntegrationApiFallback(figma, "design")).toMatchObject({
      secretKey: "FIGMA_ACCESS_TOKEN",
    });
    expect(getMcpIntegrationApiFallback(figma, "analytics")).toBeNull();
    expect(getMcpIntegrationApiFallback(figma, null)).toBeNull();
    expect(DEFAULT_MCP_INTEGRATIONS).toHaveLength(37);
    expect(
      new Set(DEFAULT_MCP_INTEGRATIONS.map((integration) => integration.id))
        .size,
    ).toBe(37);
    for (const integration of DEFAULT_MCP_INTEGRATIONS) {
      expect(integration.logoUrl).toMatch(
        /^data:image\/(?:png|svg\+xml|x-icon|vnd\.microsoft\.icon)(?:;base64,|,)/,
      );
      expect(integration.logoUrl).not.toContain("%3Ctext");
      expect(["verified", "preflight-only", "restricted"]).toContain(
        integration.verification,
      );
    }
    expect(
      DEFAULT_MCP_INTEGRATIONS.find((item) => item.id === "github"),
    ).toMatchObject({
      url: "https://api.githubcopilot.com/mcp/",
      authMode: "headers",
      connectionMode: "headers",
      availability: "ready",
      verification: "preflight-only",
      headerPlaceholder: "Authorization: Bearer <github-token>",
    });
    expect(
      DEFAULT_MCP_INTEGRATIONS.find((item) => item.id === "hubspot"),
    ).toMatchObject({
      authMode: "oauth",
      availability: "provider-setup",
      managedOAuth: true,
      verification: "restricted",
    });
    expect(
      DEFAULT_MCP_INTEGRATIONS.find((item) => item.id === "intercom"),
    ).toMatchObject({ url: "https://mcp.intercom.com/mcp" });
    expect(
      DEFAULT_MCP_INTEGRATIONS.find((item) => item.id === "zapier"),
    ).toMatchObject({
      url: "https://mcp.zapier.com/api/v1/connect",
      authMode: "headers",
      availability: "ready",
    });
    expect(
      DEFAULT_MCP_INTEGRATIONS.find((item) => item.id === "paypal"),
    ).toMatchObject({
      url: "https://mcp.paypal.com/sse",
      authMode: "oauth",
      availability: "ready",
    });
    expect(
      DEFAULT_MCP_INTEGRATIONS.find((item) => item.id === "canva"),
    ).toMatchObject({
      url: "https://mcp.canva.com/mcp",
      connectionMode: "manual",
      availability: "client-restricted",
    });
    expect(
      DEFAULT_MCP_INTEGRATIONS.find((item) => item.id === "granola"),
    ).toMatchObject({
      url: "https://mcp.granola.ai/mcp",
      authMode: "oauth",
      connectionMode: "oauth",
      availability: "ready",
      docsUrl: "https://docs.granola.ai/help-center/sharing/integrations/mcp",
    });
    expect(
      DEFAULT_MCP_INTEGRATIONS.find((item) => item.id === "fullstory"),
    ).toMatchObject({
      url: "https://api.fullstory.com/mcp/fullstory",
      authMode: "oauth",
      connectionMode: "oauth",
      availability: "ready",
      verification: "preflight-only",
      docsUrl: "https://developer.fullstory.com/mcp/introduction/",
      setupNoteKey: "mcpIntegrations.catalog.fullstory.setupNote",
    });
  });

  it("includes first-party remote MCPs represented in the organization vault", () => {
    const expected = [
      ["amplitude", "https://mcp.amplitude.com/mcp", "ready"],
      ["apollo", "https://mcp.apollo.io/mcp", "ready"],
      ["common-room", "https://mcp.commonroom.io/mcp", "ready"],
      ["exa", "https://mcp.exa.ai/mcp", "ready"],
      ["gong", "https://mcp.gong.io/mcp", "provider-setup"],
      ["grafana", "https://mcp.grafana.com/mcp", "beta"],
      ["pylon", "https://mcp.usepylon.com/", "provider-setup"],
      ["builder-cms", "https://mcp.builder.io/mcp/publish", "ready"],
    ] as const;

    for (const [id, url, availability] of expected) {
      expect(
        DEFAULT_MCP_INTEGRATIONS.find((item) => item.id === id),
      ).toMatchObject({
        url,
        availability,
      });
    }
  });

  it("matches MCP tool names to their preset for brand icons", () => {
    expect(findMcpIntegrationForToolName("mcp__slack__search")?.id).toBe(
      "slack",
    );
    expect(
      findMcpIntegrationForToolName("mcp__user_deadbeef00_zapier__send")?.id,
    ).toBe("zapier");
    expect(
      findMcpIntegrationForToolName("mcp__atlassian__jira_issue")?.id,
    ).toBe("atlassian");
    expect(findMcpIntegrationForToolName("mcp__dropbox__upload")).toBeNull();
    expect(findMcpIntegrationForToolName("mcp__chrome-devtools__click")).toBe(
      null,
    );
    expect(
      findMcpIntegrationForToolName("mcp__zapier__send_slack_message")?.id,
    ).toBe("zapier");
    expect(findMcpIntegrationForToolName("run-code")).toBeNull();
  });

  it("matches resource links to their MCP preset", () => {
    expect(
      findMcpIntegrationForText(
        "Please read https://www.notion.so/acme/Project-123",
      )?.id,
    ).toBe("notion");
    expect(
      findMcpIntegrationForText("Canva link: https://canva.com/design/abc")?.id,
    ).toBe("canva");
    expect(
      findMcpIntegrationForText("I cannot read this Notion page")?.id,
    ).toBe("notion");
    expect(findMcpIntegrationForText("Search my Atomic Mail inbox")?.id).toBe(
      "atomicmail",
    );
    expect(findMcpIntegrationForText("Search my email inbox")).toBeNull();
    expect(findMcpIntegrationForText("Explain linear algebra")).toBeNull();
    expect(findMcpIntegrationForText("Use monday for this task")).toBeNull();
    expect(findMcpIntegrationForText("Use monday.com for this task")?.id).toBe(
      "monday",
    );
    expect(
      findMcpIntegrationForText("Connect Linear to read my issues")?.id,
    ).toBe("linear");
    expect(findMcpIntegrationForText("Do the Granola thing")?.id).toBe(
      "granola",
    );
    expect(findMcpIntegrationForText("Do the Jira thing")?.id).toBe(
      "atlassian",
    );
    expect(
      findMcpIntegrationForText("Summarize my Granola meeting recordings")?.id,
    ).toBe("granola");
    expect(findMcpIntegrationForText("Pull my meeting recordings")).toBeNull();
    expect(
      findMcpIntegrationForText("Find call transcripts from Gong"),
    ).toMatchObject({ id: "gong" });
    expect(
      findMcpIntegrationForText(
        "Make the action items and decisions larger on this slide",
      ),
    ).toBeNull();
    expect(findMcpIntegrationForText("I love Granola")).toBeNull();
    expect(
      findMcpIntegrationForText(
        "Open this meeting: https://app.granola.ai/meeting/123",
      )?.id,
    ).toBe("granola");
    expect(isMcpConnectionFailureText("I can't read that Notion link")).toBe(
      true,
    );
    expect(isMcpConnectionFailureText("I can read it now")).toBe(false);
    expect(
      findMcpIntegrationForText(
        "Add a text box and connect it to the shape below",
      ),
    ).toBeNull();
    expect(
      findMcpIntegrationForText("Let's create a bounding box for this design"),
    ).toBeNull();
    expect(
      findMcpIntegrationForText("Connect Box.com to import my files")?.id,
    ).toBe("box");
    expect(
      findMcpIntegrationForText("Connect my Box folders to this workspace")?.id,
    ).toBe("box");
    expect(
      findMcpIntegrationForText("Connect a Box file to this workspace")?.id,
    ).toBe("box");
  });

  it("recognizes agent-authored setup requests without matching positive status text", () => {
    expect(isMcpConnectionSuggestionText("Please connect HubSpot")).toBe(true);
    expect(
      isMcpConnectionSuggestionText(
        "I need you to authorize HubSpot before I can pull the deals.",
      ),
    ).toBe(true);
    expect(isMcpConnectionSuggestionText("Can you connect HubSpot?")).toBe(
      true,
    );
    expect(isMcpConnectionSuggestionText("HubSpot access is required")).toBe(
      true,
    );
    expect(isMcpConnectionSuggestionText("HubSpot requires access")).toBe(true);
    expect(
      isMcpConnectionSuggestionText(
        "HubSpot needs to be connected before I can search your leads.",
      ),
    ).toBe(true);
    expect(
      isMcpConnectionSuggestionText(
        "The Dispatch connection requires authentication.",
      ),
    ).toBe(true);
    expect(
      isMcpConnectionSuggestionText("I don't have access to HubSpot yet."),
    ).toBe(true);
    expect(isMcpConnectionSuggestionText("HubSpot is connected")).toBe(false);
  });

  it("matches exact display brands and branded aliases only", () => {
    for (const integration of DEFAULT_MCP_INTEGRATIONS) {
      const term = integration.promptAliases?.[0] ?? integration.name;
      expect(
        findMcpIntegrationForText(`Connect ${term} to this workspace`, [
          integration,
        ])?.id,
      ).toBe(integration.id);
    }

    const granola = DEFAULT_MCP_INTEGRATIONS.find(
      (integration) => integration.id === "granola",
    )!;
    const custom = {
      ...granola,
      id: "internal-notes",
      provider: "internal-notes",
      name: "Acme Notes",
      aliases: ["transcripts"],
      brandAliases: ["Acme Meetings"],
    };

    expect(
      findMcpIntegrationForText("Connect Acme Meetings", [custom])?.id,
    ).toBe("internal-notes");
    expect(
      findMcpIntegrationForText("Connect internal-notes", [custom]),
    ).toBeNull();
    expect(
      findMcpIntegrationForText("Find my transcripts", [custom]),
    ).toBeNull();
  });

  it("labels authentication modes for compact badges", () => {
    expect(mcpIntegrationAuthLabel("none")).toBe("No auth");
    expect(mcpIntegrationAuthLabel("headers")).toBe("Header");
    expect(mcpIntegrationAuthLabel("oauth")).toBe("OAuth");
  });

  it("refuses to build a personal OAuth start for an org-only server", () => {
    const params = new URL(
      buildMcpOAuthStartUrl({
        name: "Builder.io",
        url: "https://mcp.builder.io/mcp/publish",
        description: "Search Builder Publish content",
        scope: "user",
        returnUrl: "/settings/integrations",
      }),
      "https://example.com",
    ).searchParams;

    expect(params.get("scope")).toBe("org");
  });

  it("leaves the requested scope alone for every other server", () => {
    const params = new URL(
      buildMcpOAuthStartUrl({
        name: "Linear",
        url: "https://mcp.linear.app/sse",
        description: "Read and write issues",
        scope: "user",
        returnUrl: "/settings/integrations",
      }),
      "https://example.com",
    ).searchParams;

    expect(params.get("scope")).toBe("user");
  });

  it("builds an encoded OAuth start URL", () => {
    const url = buildMcpOAuthStartUrl({
      name: "Linear & Issues",
      url: "https://mcp.linear.app/sse?tenant=one&mode=oauth",
      description: "Read and write issues",
      scope: "org",
      returnUrl: "/settings/integrations",
    });
    const params = new URL(url, "https://example.com").searchParams;

    expect(new URL(url, "https://example.com").pathname).toBe(
      "/_agent-native/mcp/servers/oauth/start",
    );
    expect(params.get("name")).toBe("Linear & Issues");
    expect(params.get("url")).toBe(
      "https://mcp.linear.app/sse?tenant=one&mode=oauth",
    );
    expect(params.get("description")).toBe("Read and write issues");
    expect(params.get("scope")).toBe("org");
    expect(params.get("return")).toBe("/settings/integrations");
  });

  it("builds the OAuth start URL under a configured app mount", () => {
    vi.stubEnv("VITE_APP_BASE_PATH", "/content");

    const url = buildMcpOAuthStartUrl({
      name: "Linear",
      url: "https://mcp.linear.app/sse",
      description: "Read and write issues",
      scope: "user",
      returnUrl: "/content/settings/integrations",
    });

    expect(new URL(url, "https://example.com").pathname).toBe(
      "/content/_agent-native/mcp/servers/oauth/start",
    );
  });

  it("falls back to personal scope when organization access is unavailable", () => {
    expect(resolveMcpIntegrationScope("org", false, true)).toBe("user");
    expect(resolveMcpIntegrationScope("org", true, false)).toBe("user");
    expect(resolveMcpIntegrationScope("org", true, true)).toBe("org");
    expect(resolveMcpIntegrationScope("org", true, true, false)).toBe("user");
    expect(resolveMcpIntegrationScope("user", true, true)).toBe("user");
  });

  it("offers organization scope only when the user can select it", () => {
    expect(shouldOfferMcpOrganizationScope(false, false)).toBe(false);
    expect(shouldOfferMcpOrganizationScope(true, false)).toBe(false);
    expect(shouldOfferMcpOrganizationScope(true, true)).toBe(true);
  });

  it("can hide all default presets while leaving custom setup available", () => {
    const config = { defaults: false };

    expect(getDefaultMcpIntegrations(config)).toEqual([]);
    expect(isCustomMcpIntegrationEnabled(config)).toBe(true);
    expect(isMcpIntegrationCatalogAvailable(config)).toBe(true);
  });

  it("can hide the whole MCP integration entry", () => {
    expect(getDefaultMcpIntegrations(false)).toEqual([]);
    expect(isCustomMcpIntegrationEnabled(false)).toBe(false);
    expect(isMcpIntegrationCatalogAvailable(false)).toBe(false);
  });

  it("can include or exclude individual default presets", () => {
    expect(
      getDefaultMcpIntegrations({
        defaults: { include: ["context7", "sentry"] },
      }).map((item) => item.id),
    ).toEqual(["context7", "sentry"]);

    expect(
      getDefaultMcpIntegrations({
        defaults: { exclude: ["stripe", "notion"] },
      }).map((item) => item.id),
    ).not.toContain("stripe");
  });

  it("hides the menu when neither defaults nor custom servers are enabled", () => {
    expect(
      isMcpIntegrationCatalogAvailable({ defaults: false, custom: false }),
    ).toBe(false);
  });
});
