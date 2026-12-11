import { parseHTML } from "linkedom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ActionMcpAppResourceConfig } from "../action.js";
import { fetchTransport } from "../client/fetch-transport.js";
import type { AgentMcpAppPayload } from "../mcp-client/app-result.js";
import {
  FETCH_TRANSPORT_CHANGED_EVENT,
  EMBED_SESSION_RENEWAL_WINDOW_KEY,
  MCP_APP_CHAT_BRIDGE_QUERY_PARAM,
} from "../shared/embed-auth.js";
import {
  MCP_APP_HOST_FILL_ATTRIBUTE,
  MCP_APP_PANE_FILL_MAX_HEIGHT,
  mcpAppHostFillsContainer,
} from "../shared/mcp-app-display.js";
import { MCP_APP_EMBED_BASE_PATH_RESOLVER_SOURCE } from "../shared/mcp-app-widget-embed-source.js";
import {
  embedTokenStorageKey,
  mcpChatBridgeStorageKey,
} from "../shared/mcp-app-widget-embed.js";
import { embedApp, MCP_APP_REQUEST_ORIGIN_CSP_SOURCE } from "./embed-app.js";
import { HIDDEN_EMBED_URL } from "./embed-redaction.js";

// The stable resolver literal has its own indentation, so swap it for a short
// stub before the specs slice function bodies out of the HTML by indentation.
function withStubResolver(html: string): string {
  const resolverSource = `var resolveMcpAppEmbedBasePath = ${MCP_APP_EMBED_BASE_PATH_RESOLVER_SOURCE};`;
  expect(html).toContain(resolverSource);
  return html.replace(
    resolverSource,
    () => `var resolveMcpAppEmbedBasePath = function(_mode, target, options) {
      var pathname = String(target).split(/[?#]/, 1)[0] || "/";
      var mounts = Array.isArray(options.workspaceAppMountPaths)
        ? options.workspaceAppMountPaths
        : [];
      var match = mounts
        .filter(function (mount) { return pathname === mount || pathname.startsWith(mount + "/"); })
        .sort(function (left, right) { return right.length - left.length; })[0];
      if (match) return match;
      if (options.explicitRootPath === true) return "";
      return undefined;
    };`,
  );
}

describe("embedApp", () => {
  it("transplants app documents in ChatGPT and Claude MCP sandboxes", async () => {
    const resource = embedApp({
      title: "Dashboard",
      openLabel: "Open dashboard",
    });
    const html =
      typeof resource.html === "function"
        ? resource.html({ actionName: "open_app", appId: "analytics" })
        : resource.html;
    const csp =
      typeof resource.csp === "function"
        ? await resource.csp({ actionName: "open_app", catalogMode: "app" })
        : resource.csp;

    expect(html).toContain("create_embed_session");
    expect(html).toContain('frame.allow = "clipboard-read; clipboard-write";');
    expect(html).toContain("app.callServerTool");
    expect(html).toContain("app.updateModelContext");
    expect(html).toContain("app.sendMessage");
    expect(html).toContain('return await rpcRequest("ui/message"');
    expect(html).toContain(
      'return await wrapperRpcRequest("ui/update-model-context", params)',
    );
    expect(html).toContain("await updateHostModelContext(modelContext)");
    expect(html).toContain('annotations: { audience: ["assistant"] }');
    expect(html).not.toContain('rpcNotify("ui/message"');
    expect(html).toContain("window.openai");
    expect(html).toContain('"openai:set_globals"');
    expect(html).toContain("bridge.toolInput");
    expect(html).toContain("bridge.toolOutput");
    expect(html).toContain("bridge.toolResponseMetadata");
    expect(html).toContain('toolResponseMetadata["agent-native/openLink"]');
    expect(html).toMatch(/record\.label \|\| openLink\.label \|\| record\.app/);
    const syncSignature = html.match(
      /signature = JSON\.stringify\(\[\s*toolInput,[\s\S]*?\]\);/,
    );
    expect(syncSignature?.[0]).toContain("openLinkLabel");
    expect(html).toContain("openAiBridge.callTool(startTool, args)");
    expect(html).toContain("openAiBridge.openExternal");
    expect(html).toContain("openAiBridge.setOpenInAppUrl");
    expect(html).toContain("openAiBridge.sendFollowUpMessage");
    expect(html).toContain("function openAiFollowUpPrompt(chat)");
    expect(html).toContain(
      "if (context || chat.structuredContent !== undefined) return null;",
    );
    expect(html).toContain("prompt: fallbackPrompt");
    expect(html).toContain("let hostChatQueue = Promise.resolve();");
    expect(html).toContain("const result = hostChatQueue.then(() => {");
    expect(html).toContain("return sendHostChatNow(chat, request);");
    expect(html).toContain("function sendHostChatNow(chat, hostChatRequest)");
    expect(html).toContain("const modelContext = {");
    expect(html).not.toContain("agentNativeModelContext");
    expect(html).not.toContain('context.trim() + "\\\\n\\\\n" + message');
    expect(html).toContain(
      'const record = data && typeof data === "object" ? data : {}',
    );
    expect(html).toContain("function embedStartUrlFrom(params, data)");
    expect(html).toContain("function toolResultMeta(params)");
    expect(html).toContain("const mcpToolResult = direct.mcp_tool_result");
    expect(html).toContain("toolResponseMetadata = toolResultMeta(params)");
    expect(html).toContain("return toolResultMeta(params.result)");
    expect(html).toContain("return toolResultMeta(params.toolResult)");
    expect(html).toContain('"agent-native/embedStart"');
    expect(html).toContain("const meta = toolResultMeta(params)");
    expect(html).toContain("embedStartRecord.startUrl");
    expect(html).toContain("openStartUrl = embedStartUrlFrom(params, data)");
    expect(html).toContain(
      'if (params.isError && typeof text === "string" && text.trim())',
    );
    expect(html).toContain("return { error: text.trim() };");
    expect(html).toContain("record.embedTargetPath");
    expect(html).toContain("record.deepLinkUrl");
    expect(html).toContain(
      "metaUrl,\n        record.embedTargetPath,\n        record.deepLinkUrl,\n        record.deepLink,\n        structuredOpenLinkUrl,",
    );
    expect(html).not.toContain(
      "record.embedTargetPath,\n        record.deepLinkUrl,\n        record.deepLink,\n        metaUrl,",
    );
    expect(html).toContain("let launchUrl = liveEmbedStartUrl() || openUrl");
    expect(html).not.toContain("launchUrl = openUrl;");
    expect(html).toContain("if (openUrl || openStartUrl)");
    expect(html).toContain("shouldSelfNavigateToApp");
    expect(html).toContain("function renderModeSource()");
    expect(html).toContain('typeof result.embedMode === "string"');
    expect(html).toContain('typeof result.frame === "string"');
    expect(html).toContain("isChatGptSandboxHost");
    expect(html).toContain("oaiusercontent");
    expect(html).toContain("(?:[^.]+\\.)?web-sandbox");
    expect(html).toContain('appParam === "chatgpt"');
    expect(html).toContain("shouldRenderControlledAppFrame");
    expect(html).toContain("} else if (shouldRenderControlledAppFrame())");
    expect(html).toContain("function isCurrentFrameUrl(src)");
    expect(html).toContain("if (isCurrentFrameUrl(src))");
    expect(html).toContain("window.location.replace(src)");
    expect(html).toContain(
      "return !!openAiBridge || !!app || isChatGptSandboxHost();",
    );
    expect(html).toContain("shouldTransplantAppDocument");
    expect(html).toContain("isClaudeMcpContentHost");
    expect(html).toContain("transplantAppDocument");
    expect(html).toContain("__agentNativeExternalEmbedRuntimeInstalled");
    expect(html).not.toContain("/_agent-native/embed/runtime.js");
    expect(html).toContain("__AGENT_NATIVE_EXTERNAL_EMBED");
    expect(html).toContain("window.history.replaceState");
    expect(html).toContain("resolveMcpAppEmbedBasePath");
    expect(html).toContain(
      "workspaceAppMountPaths: appConfig.workspaceAppMountPaths",
    );
    expect(html).toContain("mountTransplantedHtml");
    expect(html).toContain(
      "function importHeadChildrenWithBase(source, baseHref)",
    );
    expect(html).toContain('document.createElement("base")');
    expect(html).toContain(
      'String(node.nodeName || "").toLowerCase() === "base"',
    );
    expect(html).toContain("document.head.replaceChildren(");
    expect(html).toContain(
      "importHeadChildrenWithBase(parsed.head, config.baseHref)",
    );
    expect(html).not.toContain("document.head.prepend(base)");
    expect(html).toContain("resolveTransplantAppDocumentSource");
    expect(html).toContain('"X-Agent-Native-Embed-Transplant": "1"');
    expect(html).toContain('Accept: "text/html"');
    expect(html).toContain("const data = await response.json()");
    expect(html).toContain('typeof data.location === "string"');
    expect(html).toContain("moduleCodeToClassicAsync");
    expect(html).toContain("scriptSourceUrl");
    expect(html).toContain("moduleScriptCode");
    expect(html).toContain("relativeModuleSpecifiersToAbsolute");
    expect(html).toContain(
      String.raw`.replace(/(\bimport\s+(?:[^"']+?\s+from\s+)?)(["'])(\.\.?\/[^"']*)\2/g`,
    );
    expect(html).toContain(String.raw`/\bapplication\/json\b/i`);
    expect(html).toContain("namedImportBindings");
    expect(html).toContain("const { default:");
    expect(html).toContain("await runModuleScriptAsClassic(script, config)");
    expect(html).toContain("stripDevOnlyModuleImports");
    expect(html).toContain("__x00__virtual:react-router");
    expect(html).toContain("(?:inject-)?hmr-runtime");
    expect(html).toContain("__vite_plugin_react_preamble_installed__");
    expect(html).toContain("$RefreshReg$");
    expect(html).toContain("$RefreshSig$");
    expect(html).toContain("rootRelativeSpecifierToAppUrl");
    expect(html).toContain("url.searchParams.set(config.embedTokenParam");
    expect(html).toContain("await import($1)");
    expect(html).toContain("claudemcpcontent");
    expect(html).toContain('mode === "transplant"');
    expect(html).toContain('render.frame === "transplant"');
    expect(html).toContain("isClaudeMcpContentHost()");
    expect(html).toContain("if (isClaudeMcpContentHost()) return true;");
    expect(html).toContain(
      'isClaudeMcpContentHost() ||\n        mode === "transplant"',
    );
    expect(html).not.toContain(
      "isClaudeMcpContentHost() ||\n        isChatGptSandboxHost()",
    );
    expect(html).not.toContain("function isNativeMcpAppsBridgeHost()");
    expect(html).not.toContain("isNativeMcpAppsBridgeHost() ||");
    expect(html).toContain(
      'message.method === "ui/notifications/host-context-changed"',
    );
    expect(html).toContain("if (shouldTransplantAppDocument())");
    expect(html).toContain("const embedUrl = withChatBridgeParam(launchUrl)");
    expect(html).toContain("!selfNavigate && isEmbedStartUrl(embedUrl)");
    expect(html).toContain("if (selfNavigate)");
    expect(html).toContain('"agentNative.submitChat"');
    expect(html).toContain('"agentNative.mcpHostContext"');
    expect(html).toContain('"agentNative.mcpHost.updateModelContext"');
    expect(html).toContain('"agentNative.mcpHost.openLink"');
    expect(html).toContain('"agentNative.mcpHost.requestDisplayMode"');
    expect(html).toContain('"agentNative.mcpHost.response"');
    expect(html).toContain('"agentNative.embedSessionExpired"');
    expect(html).toContain("message.embedStartUrl === appFrame?.src");
    expect(html).toContain("refreshExpiredEmbedSession");
    expect(html).toContain("const maxEmbedSessionRefreshAttempts = 2");
    expect(html).toContain("let embedSessionRefreshAttempts = 0");
    expect(html).toContain(
      "if (embedSessionRefreshAttempts >= maxEmbedSessionRefreshAttempts)",
    );
    expect(html).toContain("embedSessionRefreshAttempts += 1");
    expect(html).toContain("embedSessionRefreshAttempts = 0");
    expect(html).toContain("let connectPromise = null;");
    expect(html).toContain("if (connectPromise) return await connectPromise;");
    expect(html).toContain("await nativeApp.connect();");
    expect(html).toContain(
      "if (response.status === 401 && isEmbedStartUrl(src))",
    );
    expect(html).toContain("await mountTransplantedHtml(html, appUrl)");
    expect(html).toContain("installExternalOpenControl(appUrl)");
    expect(html).toContain("externalOpenUrlForAppUrl");
    expect(html).toContain("agent-native-external-open-control");
    expect(html).toContain("Open in new tab");
    expect(html).toContain('openStartUrl = "";');
    expect(html).toContain("app.requestDisplayMode");
    expect(html).toContain('rpcRequest("ui/open-link"');
    expect(html).toContain("function openLinkRecordFrom(value)");
    expect(html).toContain("return withChatBridgeParam(url)");
    expect(html).not.toContain("shouldDirectRenderEmbed");
    expect(html).toContain("claudemcpcontent\\.com");
    expect(html).toContain("isClaudeMcpContentHost()");
    expect(html).not.toContain("window.location.href = data.startUrl");
    expect(html).toContain("__an_mcp_chat_bridge");
    expect(html).toContain('data-app-title="Dashboard"');
    expect(html).toContain("data-title-label>Dashboard");
    expect(html).toContain('document.querySelector("[data-title-label]")');
    expect(html).not.toContain('document.querySelector("[data-title]")');
    expect(html).toContain(
      'toolInput.embed === false || toolInput.embed === "false"',
    );
    expect(html).toContain("--agent-native-shell-height: 560px");
    expect(html).toContain("--agent-native-viewport-height: 516px");
    expect(html).toContain("min-height: var(--agent-native-viewport-height)");
    expect(html).toContain("Math.min(");
    expect(html).toContain("defaultIntrinsicHeight");
    expect(html).toContain("Math.floor(nextHeight || defaultIntrinsicHeight)");
    expect(html).toContain("notifyHostHeightRepeatedly");
    expect(html).toContain("{ autoResize: false }");
    expect(html).toContain("openAiBridge.notifyIntrinsicHeight({ height })");
    expect(html).toContain("app.sendSizeChanged({ height })");
    expect(csp?.frameDomains).toEqual([MCP_APP_REQUEST_ORIGIN_CSP_SOURCE]);
    expect(csp?.resourceDomains).toContain(MCP_APP_REQUEST_ORIGIN_CSP_SOURCE);
    expect(csp?.resourceDomains).toContain("https://esm.sh");
    expect(csp?.connectDomains).toContain(MCP_APP_REQUEST_ORIGIN_CSP_SOURCE);
    expect(csp?.baseUriDomains).toEqual([MCP_APP_REQUEST_ORIGIN_CSP_SOURCE]);
  });

  it("writes child workspace credentials before running child config scripts", async () => {
    const resource = embedApp();
    const html = withStubResolver(
      typeof resource.html === "function"
        ? resource.html({ actionName: "open_app", appId: "demo" })
        : resource.html,
    );
    const functionSource = (name: string) => {
      const source = html.match(
        new RegExp(
          `    (?:async )?function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n    \\}\\n`,
        ),
      )?.[0];
      expect(source, name).toBeTruthy();
      return source as string;
    };
    const appConfigValue = {
      workspaceRuntime: true,
      workspaceAppPath: "/",
      workspaceAppMountPaths: ["/deck"],
      explicitRootPath: true,
      frameworkRoutePrefix: "/_platform",
    };
    const configScript = {
      textContent:
        "window.__AGENT_NATIVE_CONFIG__=Object.assign({},window.__AGENT_NATIVE_CONFIG__," +
        JSON.stringify(appConfigValue) +
        ");",
      getAttribute: () => null,
    };
    const parsed = {
      querySelector: () => configScript,
      querySelectorAll: () => [configScript],
      documentElement: {},
      head: {},
      body: {},
    };
    const windowObject: Record<string, unknown> = {
      history: { state: null, replaceState: vi.fn() },
    };
    const locationObject = {
      pathname: "/deck/_platform/auth/session",
      href: "https://app.example/deck/_platform/auth/session",
    };
    const stored = new Map<string, string>();
    const sessionStorageObject = {
      setItem: (key: string, value: string) => stored.set(key, value),
    };
    const order: string[] = [];
    const appOriginConfigForDocument = new Function(
      `${functionSource("appOriginConfigForDocument")}; return appOriginConfigForDocument;`,
    )() as (document: unknown) => Record<string, unknown>;
    const localPathFromUrl = (url: URL, includeToken: boolean) => {
      const next = new URL(url.href);
      if (!includeToken) next.searchParams.delete("__an_embed_token");
      return next.pathname + next.search + next.hash;
    };
    const embedConfigForAppUrl = new Function(
      "localPathFromUrl",
      "chatBridgeParam",
      `${functionSource("embedConfigForAppUrl")}; return embedConfigForAppUrl;`,
    )(localPathFromUrl, MCP_APP_CHAT_BRIDGE_QUERY_PARAM) as (
      appUrl: URL,
      appConfig: Record<string, unknown>,
    ) => Record<string, unknown>;
    const installRuntimeSource = functionSource("installExternalEmbedRuntime");
    expect(installRuntimeSource).toContain(
      "var resolveMcpAppEmbedBasePath = function(_mode",
    );
    const installRuntime = new Function(
      "window",
      "location",
      "sessionStorage",
      "installReactRefreshPreambleFallback",
      "fetch",
      "XMLHttpRequest",
      "EventSource",
      `${installRuntimeSource}; return installExternalEmbedRuntime;`,
    )(
      windowObject,
      locationObject,
      sessionStorageObject,
      () => {},
      undefined,
      undefined,
      undefined,
    ) as (config: Record<string, unknown>) => void;
    const installBeforeChildScript = (config: Record<string, unknown>) => {
      expect(windowObject.__AGENT_NATIVE_CONFIG__).toBeUndefined();
      order.push("install");
      installRuntime(config);
    };
    const mountTransplantedHtml = new Function(
      "DOMParser",
      "document",
      "rewriteRootRelativeHtmlUrls",
      "removeHtmlCspMeta",
      "appOriginConfigForDocument",
      "embedConfigForAppUrl",
      "installExternalEmbedRuntime",
      "copyDocumentElementAttributes",
      "importHeadChildrenWithBase",
      "importChildren",
      "installExternalOpenControl",
      "isRunnableClassicScript",
      "runClassicScript",
      "isModuleScript",
      "runModuleScriptAsClassic",
      `${functionSource("mountTransplantedHtml")}; return mountTransplantedHtml;`,
    )(
      class {
        parseFromString() {
          return parsed;
        }
      },
      { body: {} },
      (source: string) => source,
      (source: string) => source,
      appOriginConfigForDocument,
      embedConfigForAppUrl,
      installBeforeChildScript,
      () => {},
      () => {},
      () => {},
      () => {},
      () => true,
      (script: { textContent: string }) => {
        order.push("child-script");
        new Function("window", script.textContent)(windowObject);
      },
      () => false,
      () => {},
    ) as (source: string, appUrl: URL) => Promise<void>;

    const appUrl = new URL("https://app.example/deck/_platform/auth/session");
    appUrl.searchParams.set("__an_embed_token", "child-token");
    appUrl.searchParams.set(MCP_APP_CHAT_BRIDGE_QUERY_PARAM, "1");
    await mountTransplantedHtml("<html></html>", appUrl);

    expect(order).toEqual(["install", "child-script"]);
    expect(windowObject.__AGENT_NATIVE_CONFIG__).toEqual(appConfigValue);
    expect(stored.get(embedTokenStorageKey("/deck", true))).toBe("child-token");
    expect(stored.get(mcpChatBridgeStorageKey("/deck", true))).toBe(
      "child-token",
    );

    installRuntime({
      origin: "https://app.example",
      target: "/reports/detail",
      token: "root-token",
      chatBridgeActive: true,
      appConfig: { workspaceRuntime: true, explicitRootPath: true },
    });

    expect(stored.get(embedTokenStorageKey("", true))).toBe("root-token");
    expect(stored.get(mcpChatBridgeStorageKey("", true))).toBe("root-token");
    expect(stored.has(embedTokenStorageKey("/reports", true))).toBe(false);

    const storedBeforeUnresolvedTarget = [...stored.entries()];
    installRuntime({
      origin: "https://app.example",
      target: "/reports/detail",
      token: "unresolved-token",
      chatBridgeActive: true,
      appConfig: {
        workspaceRuntime: true,
        workspaceAppMountPaths: ["/mail"],
      },
    });

    expect([...stored.entries()]).toEqual(storedBeforeUnresolvedTarget);
  });

  it("resolves transplanted link and script URLs against the app origin when the sandbox blocks <base>", () => {
    const resource = embedApp();
    const html =
      typeof resource.html === "function"
        ? resource.html({ actionName: "open_app", appId: "demo" })
        : resource.html;
    const source = html.match(
      /    function installBaseUrlFallback\(baseHref\) \{[\s\S]*?\n    \}\n/,
    )?.[0];
    expect(source).toBeTruthy();

    class FakeElement {
      attrs = new Map<string, string>();
      setAttribute(name: string, value: string) {
        this.attrs.set(name, value);
      }
    }
    class FakeLink extends FakeElement {
      private url = "";
      get href() {
        return this.url;
      }
      set href(value: string) {
        this.url = value;
      }
    }
    class FakeScript extends FakeElement {}
    class FakeImage extends FakeElement {}
    const baseHref = "https://app.example/crm/records/1";
    const install = (baseURI: string) =>
      new Function(
        "document",
        "Element",
        "HTMLLinkElement",
        "HTMLScriptElement",
        "HTMLImageElement",
        `${source}; return installBaseUrlFallback;`,
      )({ baseURI }, FakeElement, FakeLink, FakeScript, FakeImage) as (
        href: string,
      ) => void;

    const link = new FakeLink();
    install("https://sandbox.claudemcpcontent.example/")(baseHref);
    link.href = "/crm/assets/entry.client-abc.js";
    expect(link.href).toBe(
      "https://app.example/crm/assets/entry.client-abc.js",
    );
    link.href = "https://cdn.example/x.js";
    expect(link.href).toBe("https://cdn.example/x.js");
    const script = new FakeScript();
    script.setAttribute("src", "/crm/assets/manifest-abc.js");
    expect(script.attrs.get("src")).toBe(
      "https://app.example/crm/assets/manifest-abc.js",
    );
    script.setAttribute("data-x", "/untouched");
    expect(script.attrs.get("data-x")).toBe("/untouched");

    class AppliedElement {
      setAttribute() {}
    }
    class AppliedLink {
      private url = "";
      get href() {
        return this.url;
      }
      set href(value: string) {
        this.url = value;
      }
    }
    const nativeSetAttribute = AppliedElement.prototype.setAttribute;
    new Function(
      "document",
      "Element",
      "HTMLLinkElement",
      "HTMLScriptElement",
      "HTMLImageElement",
      `${source}; return installBaseUrlFallback;`,
    )(
      { baseURI: baseHref },
      AppliedElement,
      AppliedLink,
      FakeScript,
      FakeImage,
    )(baseHref);
    expect(AppliedElement.prototype.setAttribute).toBe(nativeSetAttribute);
    const applied = new AppliedLink();
    applied.href = "/crm/a.js";
    expect(applied.href).toBe("/crm/a.js");
  });

  it("forwards transplanted workspace credentials only within the target mount", async () => {
    const resource = embedApp();
    const html = withStubResolver(
      typeof resource.html === "function"
        ? resource.html({ actionName: "open_app", appId: "demo" })
        : resource.html,
    );
    const installRuntimeSource = html.match(
      /    function installExternalEmbedRuntime\(config\) \{[\s\S]*?\n    \}\n/,
    )?.[0];
    expect(installRuntimeSource).toBeTruthy();
    const runtimeSource = installRuntimeSource as string;
    expect(runtimeSource).toContain(
      "var resolveMcpAppEmbedBasePath = function(_mode",
    );

    const locationObject = {
      href: "https://host.example/deck/reports",
      origin: "https://host.example",
      pathname: "/deck/reports",
      search: "",
    };
    const announced: string[] = [];
    const windowObject: Record<string, unknown> = {
      dispatchEvent: (event: Event) => announced.push(event.type),
      location: locationObject,
      history: {
        state: null,
        replaceState: (_state: unknown, _title: string, path: string) => {
          const next = new URL(path, locationObject.href);
          locationObject.href = next.href;
          locationObject.origin = next.origin;
          locationObject.pathname = next.pathname;
          locationObject.search = next.search;
        },
      },
    };
    const forwarded: Array<{ input: unknown; init?: RequestInit }> = [];
    const fetch = vi.fn(async (input: unknown, init?: RequestInit) => {
      forwarded.push({ input, init });
      return new Response("ok");
    });
    const eventSourceUrls: string[] = [];
    function MockEventSource(this: { url: string }, url: string) {
      this.url = url;
      eventSourceUrls.push(url);
    }
    class MockXMLHttpRequest {
      headers = new Map<string, string>();
      url = "";

      open(_method: string, url: string) {
        this.url = url;
      }

      send() {}

      setRequestHeader(name: string, value: string) {
        this.headers.set(name.toLowerCase(), value);
      }
    }
    const appended: Array<{ hasAttribute: (n: string) => boolean }> = [];
    const fakeDocument = {
      head: {
        appendChild(node: { hasAttribute: (n: string) => boolean }) {
          appended.push(node);
          return node;
        },
      },
    };
    const sessionStorageObject = { setItem: vi.fn() };
    const installRuntime = new Function(
      "window",
      "location",
      "sessionStorage",
      "installReactRefreshPreambleFallback",
      "fetch",
      "XMLHttpRequest",
      "EventSource",
      "document",
      `${runtimeSource}; return installExternalEmbedRuntime;`,
    )(
      windowObject,
      locationObject,
      sessionStorageObject,
      () => {},
      fetch,
      MockXMLHttpRequest,
      MockEventSource,
      fakeDocument,
    ) as (config: Record<string, unknown>) => void;

    installRuntime({
      origin: "https://app.example",
      target: "/deck/reports",
      token: "deck-token",
      embedTokenParam: "__an_embed_token",
      embedTargetHeader: "X-Agent-Native-Embed-Target",
      appConfig: {
        workspaceRuntime: true,
        workspaceAppMountPaths: ["/deck", "/mail"],
      },
    });

    // The app reads its session again over the runtime's fetch.
    expect(announced).toEqual([FETCH_TRANSPORT_CHANGED_EVENT]);
    const installedFetch = windowObject.fetch as (
      input: string | Request,
      init?: RequestInit,
    ) => Promise<Response>;
    // On the target's mount its reads are signed: a transport of their own.
    const signedTransport = fetchTransport(installedFetch as typeof fetch);
    expect(typeof signedTransport).toBe("object");
    await installedFetch(
      new Request("https://host.example/deck/_agent-native/actions/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: "draft-1" }),
      }),
    );
    const requestWrite = forwarded.pop();
    expect(requestWrite?.input).toBe(
      "https://app.example/deck/_agent-native/actions/save",
    );
    expect(requestWrite?.init?.method).toBe("POST");
    expect(requestWrite?.init?.body).toBeInstanceOf(ArrayBuffer);
    expect(
      new TextDecoder().decode(requestWrite?.init?.body as ArrayBuffer),
    ).toBe('{"id":"draft-1"}');
    expect(new Headers(requestWrite?.init?.headers).get("Authorization")).toBe(
      "Bearer deck-token",
    );

    await installedFetch(
      new Request("https://host.example/deck/_agent-native/actions/read"),
    );
    const requestRead = forwarded.pop();
    expect(requestRead?.init?.method).toBe("GET");
    expect(requestRead?.init).not.toHaveProperty("body");

    await installedFetch(
      new Request("https://host.example/deck/_agent-native/actions/read", {
        cache: "no-store",
        integrity: "sha256-abc",
        referrerPolicy: "no-referrer",
      }),
    );
    expect(forwarded.pop()?.init).toMatchObject({
      cache: "no-store",
      integrity: "sha256-abc",
      referrerPolicy: "no-referrer",
    });

    const spent = new Request(
      "https://host.example/deck/_agent-native/actions/save",
      { method: "POST", body: "old" },
    );
    await spent.text();
    await installedFetch(spent, { body: "new" });
    const replaced = forwarded.pop();
    expect(replaced?.init?.method).toBe("POST");
    expect(replaced?.init?.body).toBe("new");

    await installedFetch("/deck/_agent-native/actions/action");
    const sameMountHeaders = new Headers(forwarded[0]?.init?.headers);
    expect(sameMountHeaders.get("Authorization")).toBe("Bearer deck-token");
    expect(sameMountHeaders.get("X-Agent-Native-Embed-Target")).toBe(
      "/deck/reports",
    );

    await installedFetch("/deck/assets/auth-client.js?__an_build=abc123");
    const staticAssetHeaders = new Headers(forwarded.pop()?.init?.headers);
    expect(staticAssetHeaders.get("Authorization")).toBeNull();
    expect(staticAssetHeaders.get("X-Agent-Native-Embed-Target")).toBeNull();

    await installedFetch("/deck/api/assets/logo.png");
    const apiAssetHeaders = new Headers(forwarded.pop()?.init?.headers);
    expect(apiAssetHeaders.get("Authorization")).toBe("Bearer deck-token");
    expect(apiAssetHeaders.get("X-Agent-Native-Embed-Target")).toBe(
      "/deck/reports",
    );

    const sameMountXhr = new MockXMLHttpRequest();
    sameMountXhr.open("GET", "/deck/_agent-native/actions/action");
    sameMountXhr.send();
    expect(sameMountXhr.headers.get("authorization")).toBe("Bearer deck-token");
    expect(sameMountXhr.headers.get("x-agent-native-embed-target")).toBe(
      "/deck/reports",
    );

    fetch.mockResolvedValueOnce(new Response("", { status: 503 }));
    await installedFetch("/deck/_agent-native/auth/session");

    const installedEventSource = windowObject.EventSource as (
      url: string,
    ) => unknown;
    installedEventSource("/deck/_agent-native/events");
    expect(
      new URL(eventSourceUrls[0] as string).searchParams.get(
        "__an_embed_token",
      ),
    ).toBe("deck-token");

    await installedFetch("/mail/_agent-native/actions/action");
    const siblingRequestHeaders = new Headers(forwarded[1]?.init?.headers);
    expect(siblingRequestHeaders.has("Authorization")).toBe(false);
    expect(siblingRequestHeaders.has("X-Agent-Native-Embed-Target")).toBe(
      false,
    );

    const siblingRequestXhr = new MockXMLHttpRequest();
    siblingRequestXhr.open("GET", "/mail/_agent-native/actions/action");
    siblingRequestXhr.send();
    expect(siblingRequestXhr.headers.has("authorization")).toBe(false);
    expect(siblingRequestXhr.headers.has("x-agent-native-embed-target")).toBe(
      false,
    );

    installedEventSource("/mail/_agent-native/events");
    expect(
      new URL(eventSourceUrls[1] as string).searchParams.has(
        "__an_embed_token",
      ),
    ).toBe(false);

    const stylesheet = {
      nodeName: "LINK",
      rel: "stylesheet",
      href: "https://host.example/mail/assets/route-abc123.css",
      attrs: new Map([["crossorigin", ""]]),
      getAttribute(name: string) {
        return this.attrs.get(name) ?? null;
      },
      hasAttribute(name: string) {
        return this.attrs.has(name);
      },
      removeAttribute(name: string) {
        this.attrs.delete(name);
      },
    };
    const credentialed = {
      ...stylesheet,
      attrs: new Map([
        ["crossorigin", "use-credentials"],
        ["integrity", "sha384-x"],
      ]),
    };
    fakeDocument.head.appendChild(credentialed as never);
    expect(credentialed.attrs.has("crossorigin")).toBe(true);
    fakeDocument.head.appendChild(stylesheet as never);
    expect(appended).toContain(stylesheet);
    expect(stylesheet.hasAttribute("crossorigin")).toBe(false);

    locationObject.pathname = "/mail/settings";
    locationObject.href = "https://host.example/mail/settings";
    locationObject.search = "";

    await installedFetch("/api/action");
    const siblingMountHeaders = new Headers(forwarded[2]?.init?.headers);
    expect(siblingMountHeaders.has("Authorization")).toBe(false);
    expect(siblingMountHeaders.has("X-Agent-Native-Embed-Target")).toBe(false);

    const siblingMountXhr = new MockXMLHttpRequest();
    siblingMountXhr.open("GET", "/api/action");
    siblingMountXhr.send();
    expect(siblingMountXhr.headers.has("authorization")).toBe(false);
    expect(siblingMountXhr.headers.has("x-agent-native-embed-target")).toBe(
      false,
    );

    installedEventSource("/_agent-native/events");
    expect(
      new URL(eventSourceUrls[2] as string).searchParams.has(
        "__an_embed_token",
      ),
    ).toBe(false);

    // read_view reports these: the host shows no console for the panel.
    fetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(
      installedFetch("/mail/_agent-native/auth/session"),
    ).rejects.toThrow("Failed to fetch");
    fetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: "Approve this call first.",
          errorCode: "approval_required",
        }),
        { status: 409 },
      ),
    );
    await installedFetch("/mail/_agent-native/actions/x", { method: "post" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(windowObject.__agentNativeEmbedRequestFailures).toEqual([
      "GET /deck/_agent-native/auth/session HTTP 503",
      "GET /mail/_agent-native/auth/session failed: Failed to fetch (sent without the panel session)",
      "POST /mail/_agent-native/actions/x HTTP 409 approval_required: Approve this call first. (sent without the panel session)",
    ]);

    // Off the target's mount its reads go out unsigned, still without
    // cookies: neither the signed transport nor the page's.
    const unsignedTransport = fetchTransport(installedFetch as typeof fetch);
    expect(unsignedTransport).not.toBe(signedTransport);
    expect(unsignedTransport).not.toBe(fetch);
    expect(typeof unsignedTransport).toBe("object");

    locationObject.pathname = "/deck/reports";
    locationObject.href = "https://host.example/deck/reports";
    expect(fetchTransport(installedFetch as typeof fetch)).toBe(
      signedTransport,
    );

    // A token the app attached itself is named when it is not the panel's.
    fetch.mockResolvedValueOnce(new Response("{}", { status: 403 }));
    await installedFetch("/deck/_agent-native/actions/y", {
      method: "POST",
      headers: { Authorization: "Bearer another-session" },
    });
    expect(windowObject.__agentNativeEmbedRequestFailures.at(-1)).toBe(
      "POST /deck/_agent-native/actions/y HTTP 403 (sent with a session other than the panel's)",
    );
  });

  it("tells a blocked tab from an opened one", () => {
    const resource = embedApp({ title: "Dashboard" });
    const html =
      typeof resource.html === "function"
        ? resource.html({ actionName: "open_app", appId: "mail" })
        : resource.html;
    const source = html.match(
      /    function openBlankTab\(url\) \{[\s\S]*?\n    \}\n/,
    )?.[0];
    expect(source).toBeTruthy();
    const open = vi.fn();
    const openBlankTab = new Function(
      "window",
      `${source} return openBlankTab;`,
    )({ open }) as (url: string) => boolean;

    const tab = { opener: {} };
    open.mockReturnValueOnce(tab);
    expect(openBlankTab("https://app.example/x")).toBe(true);
    expect(tab.opener).toBeNull();
    expect(open).toHaveBeenCalledWith("https://app.example/x", "_blank");

    open.mockReturnValueOnce(null);
    expect(openBlankTab("https://app.example/x")).toBe(false);
  });

  it("renews a session in place through the host, within its attempts", async () => {
    const resource = embedApp({ title: "Dashboard" });
    const html =
      typeof resource.html === "function"
        ? resource.html({ actionName: "open_app", appId: "mail" })
        : resource.html;
    const source = html.match(
      /    async function renewTransplantedEmbedSession\(\) \{[\s\S]*?\n    \}\n/,
    )?.[0];
    expect(source).toBeTruthy();
    expect(html).toContain(
      `window[${JSON.stringify(EMBED_SESSION_RENEWAL_WINDOW_KEY)}] =`,
    );

    const makeRenew = (
      args: Record<string, unknown>,
      data: Record<string, unknown> | Error,
    ) => {
      const callTool = vi.fn(async () => {
        if (data instanceof Error) throw data;
        return data;
      });
      const argsFor = vi.fn((..._params: unknown[]) => args);
      const renew = new Function(
        "embedSessionArgsFor",
        "callEmbedSessionTool",
        "parseToolResult",
        `let embedSessionRefreshAttempts = 0;
         const maxEmbedSessionRefreshAttempts = 2;
         const openStartUrl = "/start";
         const openUrl = "/open";
         const activeEmbedSessionTicket = "ticket";
         ${source}
         return renewTransplantedEmbedSession;`,
      )(argsFor, callTool, (value: unknown) => value) as () => Promise<boolean>;
      return { renew, callTool, argsFor };
    };

    const scoped = { sourceTicket: "ticket", renewInPlace: true };
    const renewed = makeRenew(scoped, { renewed: true });
    await expect(renewed.renew()).resolves.toBe(true);
    await expect(renewed.renew()).resolves.toBe(true);
    await expect(renewed.renew()).resolves.toBe(true);
    expect(renewed.callTool).toHaveBeenCalledTimes(3);
    expect(renewed.callTool).toHaveBeenCalledWith(scoped);
    // It renews the session in use, not the one the tool result first opened.
    expect(renewed.argsFor).toHaveBeenCalledWith("/start", true, "ticket");

    const refused = makeRenew(scoped, { renewed: false });
    await expect(refused.renew()).resolves.toBe(false);
    await expect(refused.renew()).resolves.toBe(false);
    await expect(refused.renew()).resolves.toBe(false);
    expect(refused.callTool).toHaveBeenCalledTimes(2);

    const failed = makeRenew(scoped, new Error("host refused"));
    await expect(failed.renew()).resolves.toBe(false);

    const unscoped = makeRenew({ url: "/open" }, { renewed: true });
    await expect(unscoped.renew()).resolves.toBe(false);
    expect(unscoped.callTool).not.toHaveBeenCalled();
  });

  it("prefers canonical metadata when legacy open-link fields conflict", () => {
    const resource = embedApp({ title: "Dashboard" });
    const html =
      typeof resource.html === "function"
        ? resource.html({ actionName: "open_app", appId: "analytics" })
        : resource.html;
    const openLinkSource = html.match(
      /(function openLinkFrom\(params, data\) \{[\s\S]*?\n    \})\n\n    function embedStartUrlFrom/,
    )?.[1];
    expect(openLinkSource).toBeDefined();

    const openLinkFrom = new Function(
      "toolResultMeta",
      "openLinkWebUrlFrom",
      "firstNonEmbedStartUrl",
      "isEmbedStartUrl",
      `${openLinkSource}; return openLinkFrom;`,
    )(
      (params: unknown) => {
        if (!params || typeof params !== "object" || Array.isArray(params)) {
          return {};
        }
        const meta = (params as { _meta?: unknown })._meta;
        return meta && typeof meta === "object" && !Array.isArray(meta)
          ? meta
          : {};
      },
      (value: unknown) => {
        if (!value || typeof value !== "object" || Array.isArray(value)) {
          return "";
        }
        const webUrl = (value as { webUrl?: unknown }).webUrl;
        return typeof webUrl === "string" ? webUrl : "";
      },
      (values: unknown[]) =>
        values.find(
          (value) =>
            typeof value === "string" &&
            value.length > 0 &&
            !value.includes("/_agent-native/embed/start"),
        ) ?? "",
      (value: string) => value.includes("/_agent-native/embed/start"),
    ) as (params: unknown, data: unknown) => string;

    expect(
      openLinkFrom(
        {
          _meta: {
            "agent-native/openLink": {
              webUrl: "https://canonical.example/target",
            },
          },
        },
        {
          embedTargetPath: "https://legacy.example/embed-target",
          deepLinkUrl: "https://legacy.example/deep-link-url",
          deepLink: "https://legacy.example/deep-link",
          openLink: { webUrl: "https://legacy.example/structured" },
          openUrl: "https://legacy.example/open-url",
          url: "https://legacy.example/url",
        },
      ),
    ).toBe("https://canonical.example/target");
  });

  it("never picks the hidden-embed-URL placeholder as the open link", () => {
    const resource = embedApp({ title: "Dashboard" });
    const html =
      typeof resource.html === "function"
        ? resource.html({ actionName: "open_app", appId: "analytics" })
        : resource.html;
    const hiddenEmbedUrl = html.match(/const hiddenEmbedUrl = ("[^"]*");/)?.[1];
    expect(hiddenEmbedUrl).toBe(JSON.stringify(HIDDEN_EMBED_URL));
    const pickerSource = html.match(
      /(function firstNonEmbedStartUrl\(values\) \{[\s\S]*?\n    \})/,
    )?.[1];
    expect(pickerSource).toBeDefined();

    const webUrlSource = html.match(
      /(function webUrl\(value\) \{[\s\S]*?\n    \})/,
    )?.[1];
    const firstNonEmbedStartUrl = new Function(
      "hiddenEmbedUrl",
      "isEmbedStartUrl",
      `${webUrlSource}; ${pickerSource}; return firstNonEmbedStartUrl;`,
    )(HIDDEN_EMBED_URL, (value: string) =>
      value.includes("/_agent-native/embed/start"),
    ) as (values: unknown[]) => string;

    expect(
      firstNonEmbedStartUrl([
        "",
        HIDDEN_EMBED_URL,
        "/_agent-native/embed/start?ticket=x",
        "/inbox/thread-1",
      ]),
    ).toBe("/inbox/thread-1");
    expect(firstNonEmbedStartUrl([HIDDEN_EMBED_URL])).toBe("");
    expect(
      firstNonEmbedStartUrl([
        "javascript:alert(1)",
        "file:///etc/hosts",
        "https://app.example.test/inbox",
      ]),
    ).toBe("https://app.example.test/inbox");
    expect(firstNonEmbedStartUrl(["javascript:alert(1)"])).toBe("");
  });

  it("asks the host to open only http and https links", async () => {
    const resource = embedApp({ title: "Dashboard" });
    const html =
      typeof resource.html === "function"
        ? resource.html({ actionName: "open_app", appId: "analytics" })
        : resource.html;
    const source = ["function webUrl", "async function openHostLink"].map(
      (name) =>
        html.slice(
          html.indexOf(`    ${name}(`),
          html.indexOf("\n    }\n", html.indexOf(`    ${name}(`)) + 7,
        ),
    );
    const opened: string[] = [];
    const openHostLink = new Function(
      "openAiBridge",
      "app",
      "openBlankTab",
      `${source.join("\n")}; return openHostLink;`,
    )(null, {
      openLink: async ({ url }: { url: string }) => {
        opened.push(url);
        return {};
      },
    }) as (data: { url: string }) => Promise<unknown>;

    await openHostLink({ url: "https://accounts.example.test/oauth" });
    for (const url of [
      "javascript:alert(1)",
      "file:///etc/hosts",
      "https://app.example.test@other.example.test/",
      "https://app.example.test\\x",
      `https://app.example.test/${"a".repeat(8192)}`,
    ]) {
      expect(await openHostLink({ url })).toEqual({ isError: true });
    }
    expect(opened).toEqual(["https://accounts.example.test/oauth"]);
  });

  it("leaves dev runtime module URLs untokenized in transplanted app documents", () => {
    const resource = embedApp({ title: "Assets" });
    const html =
      typeof resource.html === "function"
        ? resource.html({ actionName: "open-asset-picker", appId: "assets" })
        : resource.html;

    expect(html).toContain("function isEmbedRuntimeModulePath(pathname)");
    expect(html).toContain(
      "@(?:id|vite|fs|react-refresh)|app|node_modules|packages|src",
    );
    expect(html).toContain("function appendEmbedParamsToAppUrl(url, config)");
    expect(html).toContain(
      "if (isEmbedRuntimeModulePath(url.pathname)) return url;",
    );
    expect(html).toContain(
      "return appendEmbedParamsToAppUrl(url, config).toString();",
    );
    expect(html).toContain("appendEmbedParamsToAppUrl(url, config);");
  });

  it("retains nested iframe mode as an explicit diagnostic fallback", async () => {
    const resource = embedApp({
      title: "Dashboard",
      frameDomains: ["https://analytics.example.com"],
    });
    const html =
      typeof resource.html === "function"
        ? resource.html({ actionName: "open_app", appId: "analytics" })
        : resource.html;
    const csp =
      typeof resource.csp === "function"
        ? await resource.csp({ actionName: "open_app", catalogMode: "app" })
        : resource.csp;

    expect(html).toContain('document.createElement("iframe")');
    expect(html).toContain("renderFrameFallback");
    expect(html).toContain("function clearFallbackOverlay");
    expect(html).toContain("function renderFallbackOverlay");
    expect(html).toContain(".fallback-overlay");
    expect(html).toContain("data-fallback-overlay");
    expect(html).toContain('frame.addEventListener("error"');
    expect(html).toContain("openFallbackExternal");
    expect(html).toContain("let url = withChatBridgeParam(openUrl)");
    expect(html).toContain("const buttonUrl = openUrl");
    expect(html).toContain("fallbackOpen.disabled = !openUrl");
    expect(html).toContain(
      '(openUrl ? \'<a class="fallback-url" href="\' + esc(openUrl)',
    );
    expect(html).not.toContain(
      "if (!url) url = withChatBridgeParam(openStartUrl)",
    );
    expect(html).not.toContain("const buttonUrl = openUrl || openStartUrl");
    expect(html).toContain("appFrameLoadTimer");
    expect(html).toContain("startFrameReadyTimer(frame)");
    expect(html).toContain(
      'function embedSessionArgsFor(\n      value,\n      renewInPlace = false,\n      renewalSourceTicket = "",\n    )',
    );
    expect(html).toContain("rememberActiveEmbedSessionTicket(src)");
    expect(html).toContain("? { path: value, chrome }");
    expect(html).toContain(
      "callEmbedSessionTool(embedSessionArgsFor(embedUrl))",
    );
    expect(html).toContain("function shouldDirectRenderKnownAppRoute(src)");
    expect(html).toContain(
      "if (shouldDirectRenderKnownAppRoute(embedUrl) && canUseCookies())",
    );
    expect(html).toContain("const embedUrl = withChatBridgeParam(launchUrl)");
    expect(html).toContain(
      'url.pathname.endsWith("/_agent-native/embed/start")',
    );
    expect(html).toContain("callEmbedSessionTool(embedSessionArgsFor(url))");
    expect(html).toContain("frameReadyMessageDelays");
    expect(html).toContain("[0, 200, 500, 1500, 3000, 7000, 15000, 30000]");
    expect(html).toContain("const frameReadyTimeoutMs = 45000");
    expect(html).toContain("const frameLoadTimeoutMs = 45000");
    expect(html).toContain("}, frameReadyTimeoutMs)");
    expect(html).toContain("}, frameLoadTimeoutMs)");
    expect(html).toContain("function notifyOuterMcpAppReady()");
    expect(html).toContain(
      'window.parent.postMessage({ type: "agentNative.embeddedAppReady" }, "*")',
    );
    expect(html).toContain('mode === "iframe" || mode === "nested"');
    expect(html).toContain('render.frame === "iframe"');
    expect(html).toContain('"agentNative.frameOrigin"');
    expect(html).toContain('"agentNative.embeddedAppReady"');
    expect(csp?.connectDomains).toContain("https://analytics.example.com");
    expect(csp?.frameDomains).toEqual([
      MCP_APP_REQUEST_ORIGIN_CSP_SOURCE,
      "https://analytics.example.com",
    ]);
  });

  it("loads the remote fallback module lazily", () => {
    const resource = embedApp({ title: "Mail" });
    const html =
      typeof resource.html === "function"
        ? resource.html({ actionName: "manage-draft", appId: "mail" })
        : resource.html;

    expect(html).toContain(
      'await import("https://esm.sh/@modelcontextprotocol',
    );
    expect(html).not.toContain('import { App } from "https://esm.sh');
  });

  it("gives ChatGPT's bridge longer to appear", () => {
    const resource = embedApp({ title: "Mail" });
    const html =
      typeof resource.html === "function"
        ? resource.html({ actionName: "manage-draft", appId: "mail" })
        : resource.html;

    expect(html).toContain("chatGptOpenAiBridgeWaitMs = 5000");
    expect(html).toContain(
      'new URLSearchParams(window.location.search).get("app") === "chatgpt"',
    );
    expect(html).toContain("web-sandbox\\.oaiusercontent\\.com");
    expect(html).toContain("openAiBridgePollMs = 50");
  });

  it("omits the remote bridge fallback and esm.sh CSP origin for directory mode", async () => {
    const resource = embedApp({ title: "Directory widget" });
    const context = {
      actionName: "create-deck",
      catalogMode: "directory" as const,
    };
    const html =
      typeof resource.html === "function"
        ? resource.html(context)
        : resource.html;
    const csp =
      typeof resource.csp === "function"
        ? await resource.csp(context)
        : resource.csp;

    expect(html).not.toContain("startMcpAppsBridge");
    expect(html).not.toContain("https://esm.sh");
    expect(html).not.toContain(
      'frame.allow = "clipboard-read; clipboard-write";',
    );
    expect(html.endsWith("</body>\n</html>")).toBe(true);
    expect(csp?.connectDomains).not.toContain("https://esm.sh");
    expect(csp?.resourceDomains).not.toContain("https://esm.sh");
  });

  it("renews directory widget sessions from saved widget metadata without embedStart", () => {
    const resource = embedApp({ title: "Directory widget" });
    const html =
      typeof resource.html === "function"
        ? resource.html({
            actionName: "create-document",
            appId: "content",
            catalogMode: "directory",
            startToolName: "create_embed_session",
          })
        : resource.html;

    const metaFunctions = html.match(
      /(function metadataRecord\(value\) \{[\s\S]*?\n    \})\n\n    (function toolResultMeta\(params\) \{[\s\S]*?\n    \})/,
    );
    expect(metaFunctions).toBeDefined();
    const toolResultMeta = new Function(
      "metadataRecord",
      `${metaFunctions?.[1]}; ${metaFunctions?.[2]}; return toolResultMeta;`,
    )((value: unknown) => {
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        return null;
      }
      const meta = (value as { _meta?: unknown })._meta;
      return meta && typeof meta === "object" && !Array.isArray(meta)
        ? meta
        : null;
    }) as (params: unknown) => Record<string, unknown>;
    const normalizedMetadata = toolResultMeta({
      _meta: {
        status: "complete",
        call_tool_result: { structuredContent: { id: "document-1" } },
        mcp_tool_result: {
          content: [{ type: "text", text: "Document opened." }],
          _meta: {
            "agent-native/widgetSource": { sourceTicket: "saved-ticket" },
          },
        },
      },
    });

    const functions = html.match(
      /(function embedTicketFromStartUrl\(value\) \{[\s\S]*?\n    \})\n\n    (function rememberActiveEmbedSessionTicket\(value\) \{[\s\S]*?\n    \})\n\n    (function embedSessionArgsFor\([\s\S]*?\n    \})/,
    );
    expect(functions).toBeDefined();
    const {
      embedSessionArgsFor,
      rememberActiveEmbedSessionTicket,
      activeTicket,
    } = new Function(
      "window",
      "body",
      "toolInput",
      "toolResponseMetadata",
      "objectValue",
      "openStartUrl",
      `let activeEmbedSessionTicket = ""; ${functions?.[1]}; ${functions?.[2]}; ${functions?.[3]}; return { embedSessionArgsFor, rememberActiveEmbedSessionTicket, activeTicket: () => activeEmbedSessionTicket };`,
    )(
      { location: { href: "https://content.agent-native.com/" } },
      { dataset: { catalogMode: "directory" } },
      { chrome: "full" },
      normalizedMetadata,
      (value: unknown) =>
        value && typeof value === "object" && !Array.isArray(value)
          ? value
          : {},
      "",
    ) as {
      embedSessionArgsFor: (
        value: string,
        renewInPlace?: boolean,
        renewalSourceTicket?: string,
      ) => Record<string, unknown>;
      rememberActiveEmbedSessionTicket: (value: string) => void;
      activeTicket: () => string;
    };

    expect(embedSessionArgsFor("/page/document-1")).toEqual({
      sourceTicket: "saved-ticket",
    });
    expect(embedSessionArgsFor("/page/document-1")).not.toHaveProperty(
      "toolOutput",
    );
    expect(() => embedSessionArgsFor("/page/document-1", true)).toThrow(
      "The active widget session ticket is unavailable.",
    );
    rememberActiveEmbedSessionTicket(
      "https://content.agent-native.com/_agent-native/embed/start?ticket=mounted-ticket",
    );
    expect(activeTicket()).toBe("mounted-ticket");
    expect(embedSessionArgsFor("/page/document-1")).toEqual({
      sourceTicket: "saved-ticket",
    });
    expect(
      embedSessionArgsFor("/page/document-1", true, activeTicket()),
    ).toEqual({
      sourceTicket: "mounted-ticket",
      renewInPlace: true,
    });

    expect(html).toContain('data-start-tool="create_embed_session"');
    expect(html).toContain('data-catalog-mode="directory"');
    expect(html).toContain('toolResponseMetadata["agent-native/widgetSource"]');
    expect(html).toContain("widgetSource.sourceTicket");
    expect(html).toContain(
      "const result = await callEmbedSessionTool(embedSessionArgsFor(embedUrl))",
    );
    expect(html).toContain("openStartUrl || openUrl");
  });

  it("renders the shared MCP App document without trailing characters", () => {
    const resource = embedApp({ title: "MCP widget" });
    const html =
      typeof resource.html === "function"
        ? resource.html({ actionName: "create-deck", appId: "slides" })
        : resource.html;

    expect(html.endsWith("</body>\n</html>")).toBe(true);
  });

  it("uses the configured launcher label for compact directory cards", () => {
    const resource = embedApp({ title: "Deck", openLabel: "Open deck" });
    const html =
      typeof resource.html === "function"
        ? resource.html({
            actionName: "create-deck",
            appId: "slides",
            catalogMode: "directory",
          })
        : resource.html;

    expect(html).toContain('data-open-label="Open deck"');
    expect(html).toContain(
      'openButton.textContent = body.dataset.openLabel || "Open in app";',
    );
    expect(html).not.toContain('? "Open"');
  });

  it("allows full-app embeds to request a 900px canvas", () => {
    const resource = embedApp({ height: 900 });
    const html =
      typeof resource.html === "function"
        ? resource.html({ actionName: "open_app", appId: "analytics" })
        : resource.html;

    expect(html).toContain("--agent-native-shell-height: 900px");
    expect(html).toContain("--agent-native-viewport-height: 856px");
  });

  describe("host-owned frame sizing", () => {
    const htmlFor = (catalogMode?: "directory" | "app") => {
      const resource = embedApp({ title: "Widget" });
      return typeof resource.html === "function"
        ? resource.html({
            actionName: "open_app",
            appId: "slides",
            catalogMode,
          })
        : resource.html;
    };

    it("fills a host-owned frame with CSS and skips intrinsic height reports", () => {
      const html = htmlFor("directory");
      const attribute = `html[${MCP_APP_HOST_FILL_ATTRIBUTE}]`;

      expect(html).toContain(`${attribute} .shell {`);
      expect(html).toContain("height: 100vh; height: 100dvh;");
      expect(html).toContain(`${attribute} .bar { display: none; }`);
      expect(html).toContain("height: 100% !important");
      expect(html).toContain(
        "if (applyHostFillMode() && !compactInline) return;",
      );
      expect(html).toContain('appFrame.style.height = "";');
    });

    it("keeps embed error reports under the app's mounted base path", async () => {
      const html = htmlFor("directory");
      const embedReportUrls = html.match(
        /    function embedReportUrls\(\) \{[\s\S]*?\n    \}\n/,
      )?.[0];
      const reportEmbedError = html.match(
        /    function reportEmbedError\(stage, message, detail, status\) \{[\s\S]*?\n    \}\n/,
      )?.[0];
      expect(embedReportUrls).toBeTruthy();
      expect(reportEmbedError).toBeTruthy();

      const fetch = vi.fn(async () => ({ ok: true, status: 204 }));
      const report = new Function(
        "openStartUrl",
        "openUrl",
        "lastFrameSrc",
        "window",
        "navigator",
        "fetch",
        "renderModeSource",
        "openAiBridge",
        "app",
        `const reportedEmbedErrorKeys = new Set();
        let embedErrorReportCount = 0;
        ${embedReportUrls}
        ${reportEmbedError}
        return reportEmbedError;`,
      )(
        "https://demo-user:demo-pass@app.example.com/crm/_agent-native/embed/start?ticket=secret#private-fragment",
        "https://app.example.com/crm/records/123",
        "",
        {
          location: {
            href: "https://sandbox.example/",
            hostname: "sandbox.example",
          },
        },
        { userAgent: "test" },
        fetch,
        () => ({ mode: "transplant" }),
        null,
        null,
      ) as (
        stage: string,
        message: string,
        detail?: string,
        status?: number,
      ) => void;

      report("transplant-fetch", "request failed", "CORS blocked", 403);

      await vi.waitFor(() =>
        expect(fetch).toHaveBeenCalledWith(
          "https://app.example.com/crm/_agent-native/mcp/embed-error",
          expect.objectContaining({ method: "POST", credentials: "omit" }),
        ),
      );
      const postBody = JSON.parse(fetch.mock.calls[0][1].body as string);
      expect(postBody.url).toBe("https://app.example.com");
      expect(JSON.stringify(postBody)).not.toContain("/crm/");
      expect(JSON.stringify(postBody)).not.toContain("ticket");
      expect(JSON.stringify(postBody)).not.toContain("private-fragment");
      expect(JSON.stringify(postBody)).not.toContain("demo-user");
      expect(JSON.stringify(postBody)).not.toContain("demo-pass");
    });

    it("uses the origin route when an ordinary mounted URL gives no known mount", async () => {
      const html = htmlFor("directory");
      const embedReportUrls = html.match(
        /    function embedReportUrls\(\) \{[\s\S]*?\n    \}\n/,
      )?.[0];
      const reportEmbedError = html.match(
        /    function reportEmbedError\(stage, message, detail, status\) \{[\s\S]*?\n    \}\n/,
      )?.[0];
      expect(embedReportUrls).toBeTruthy();
      expect(reportEmbedError).toBeTruthy();

      const fetch = vi.fn(async () => ({ status: 204 }));
      const report = new Function(
        "openStartUrl",
        "openUrl",
        "lastFrameSrc",
        "window",
        "navigator",
        "fetch",
        "renderModeSource",
        "openAiBridge",
        "app",
        `const reportedEmbedErrorKeys = new Set();
        let embedErrorReportCount = 0;
        ${embedReportUrls}
        ${reportEmbedError}
        return reportEmbedError;`,
      )(
        "",
        "https://demo-user:demo-pass@app.example.com/crm/private-record-id-123/token-abc?secret=1#details",
        "",
        {
          location: {
            href: "https://sandbox.example/",
            hostname: "sandbox.example",
          },
        },
        { userAgent: "test" },
        fetch,
        () => ({ mode: "transplant" }),
        null,
        null,
      ) as (stage: string, message: string) => void;

      report("frame-load", "request failed");

      await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
      expect(fetch).toHaveBeenCalledWith(
        "https://app.example.com/_agent-native/mcp/embed-error",
        expect.objectContaining({ method: "POST", credentials: "omit" }),
      );
      const postBody = JSON.parse(fetch.mock.calls[0][1].body as string);
      expect(postBody.url).toBe("https://app.example.com");
      expect(JSON.stringify(postBody)).not.toContain("/crm/");
      expect(JSON.stringify(postBody)).not.toContain("private-record-id-123");
      expect(JSON.stringify(postBody)).not.toContain("token-abc");
      expect(JSON.stringify(postBody)).not.toContain("demo-user");
      expect(JSON.stringify(postBody)).not.toContain("demo-pass");
    });

    it("does not retry fallback requests under private path prefixes", async () => {
      const html = htmlFor("directory");
      const embedReportUrls = html.match(
        /    function embedReportUrls\(\) \{[\s\S]*?\n    \}\n/,
      )?.[0];
      const reportEmbedError = html.match(
        /    function reportEmbedError\(stage, message, detail, status\) \{[\s\S]*?\n    \}\n/,
      )?.[0];
      expect(embedReportUrls).toBeTruthy();
      expect(reportEmbedError).toBeTruthy();

      const fetch = vi.fn().mockResolvedValueOnce({ status: 404 });
      const report = new Function(
        "openStartUrl",
        "openUrl",
        "lastFrameSrc",
        "window",
        "navigator",
        "fetch",
        "renderModeSource",
        "openAiBridge",
        "app",
        `const reportedEmbedErrorKeys = new Set();
        let embedErrorReportCount = 0;
        ${embedReportUrls}
        ${reportEmbedError}
        return reportEmbedError;`,
      )(
        "",
        "https://app.example.com/records/private-record-id-456/token-xyz?secret=1#details",
        "",
        {
          location: {
            href: "https://sandbox.example/",
            hostname: "sandbox.example",
          },
        },
        { userAgent: "test" },
        fetch,
        () => ({ mode: "transplant" }),
        null,
        null,
      ) as (stage: string, message: string) => void;

      report("frame-load", "request failed");

      await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
      expect(fetch).toHaveBeenCalledWith(
        "https://app.example.com/_agent-native/mcp/embed-error",
        expect.objectContaining({ method: "POST", credentials: "omit" }),
      );
      expect(JSON.stringify(fetch.mock.calls)).not.toContain(
        "private-record-id-456",
      );
      expect(JSON.stringify(fetch.mock.calls)).not.toContain("token-xyz");
    });

    it("keeps one fill rule across the shell and the app document", () => {
      const html = htmlFor("directory");
      const source = html.match(
        /function hostFillsContainer\(context\) \{[\s\S]*?\n    \}\n/,
      )?.[0];
      expect(source).toBeTruthy();
      const objectValue = (value: unknown) =>
        value && typeof value === "object" && !Array.isArray(value)
          ? value
          : {};
      const shellFill = new Function(
        "objectValue",
        `${source}; return hostFillsContainer;`,
      )(objectValue) as (context: unknown) => boolean;

      const cases: Array<[unknown, boolean]> = [
        [undefined, false],
        [{}, false],
        [{ displayMode: "inline" }, false],
        [
          { displayMode: "inline", containerDimensions: { maxHeight: 360 } },
          false,
        ],
        [{ displayMode: "fullscreen" }, true],
        [{ displayMode: "pip" }, true],
        [{ displayMode: "inline", containerDimensions: { height: 860 } }, true],
        [{ containerDimensions: { height: 0 } }, false],
        [{ containerDimensions: { height: "860" } }, false],
        [{ containerDimensions: { height: Number.POSITIVE_INFINITY } }, false],
      ];
      for (const [context, expected] of cases) {
        expect(shellFill(context), JSON.stringify(context)).toBe(expected);
        expect(mcpAppHostFillsContainer(context), JSON.stringify(context)).toBe(
          expected,
        );
      }
    });

    describe("a directory widget in a host pane that does not measure it", () => {
      // The shell is a plain script in an HTML document, so the tests run the
      // shell's own functions over a host context the way Codex shapes it.
      const objectValue = (value: unknown) =>
        value && typeof value === "object" && !Array.isArray(value)
          ? value
          : {};
      const finiteNumber = (value: unknown) =>
        typeof value === "number" && Number.isFinite(value) && value > 0
          ? value
          : null;
      const functionSource = (html: string, name: string) => {
        const source = html.match(
          new RegExp(
            `    (?:async )?function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n    \\}\\n`,
          ),
        )?.[0];
        expect(source, name).toBeTruthy();
        return source as string;
      };
      const codexInline = {
        displayMode: "inline",
        availableDisplayModes: ["inline"],
        containerDimensions: { maxHeight: 360, maxWidth: 568 },
      };

      const renewalHarness = (options: {
        catalogMode?: "directory" | "app";
        frame: { contentWindow: object; src?: string };
        documentState: { loadGeneration: number };
        callEmbedSessionTool: ReturnType<typeof vi.fn>;
        sendToAppFrame: ReturnType<typeof vi.fn>;
      }) => {
        const html = htmlFor(options.catalogMode ?? "directory");
        const source = functionSource(html, "renewExpiredEmbedSession");
        return new Function(
          "appFrame",
          "body",
          "openUrl",
          "openStartUrl",
          "activeEmbedSessionTicket",
          "embedSessionRefreshAttempts",
          "maxEmbedSessionRefreshAttempts",
          "callEmbedSessionTool",
          "embedSessionArgsFor",
          "parseToolResult",
          "sendToAppFrame",
          "appFrameTargetOrigin",
          "withChatBridgeParam",
          "appFrameDocumentState",
          "window",
          "isEmbedStartUrl",
          "clearFrameReadyTimer",
          "clearFrameLoadTimer",
          "frameLoadTimeoutMs",
          "setTimeout",
          "renderFrameFallback",
          "appFrameReady",
          "appFrameLoadTimer",
          "lastFrameSrc",
          "objectValue",
          "toolResponseMetadata",
          `${source}; return { renewExpiredEmbedSession, state: () => ({ openStartUrl, appFrameReady, appFrameLoadTimer, lastFrameSrc }) };`,
        )(
          options.frame,
          { dataset: { catalogMode: options.catalogMode ?? "directory" } },
          "https://app.example/slides/deck-1",
          "https://app.example/_agent-native/embed/start?ticket=old",
          "mounted-current-ticket",
          0,
          2,
          options.callEmbedSessionTool,
          (_url: string, renewInPlace = false, renewalSourceTicket = "") => ({
            sourceTicket: renewalSourceTicket || "old-source",
            ...(renewInPlace ? { renewInPlace: true } : {}),
          }),
          (result: unknown) => result,
          options.sendToAppFrame,
          () => "https://app.example",
          (url: string) => url,
          options.documentState,
          { location: { href: "https://wrapper.example/" } },
          (url: string) =>
            new URL(url).pathname === "/_agent-native/embed/start",
          vi.fn(),
          vi.fn(),
          45_000,
          vi.fn(() => 123),
          vi.fn(),
          true,
          null,
          "https://app.example/_agent-native/embed/start?ticket=old",
          objectValue,
          { "agent-native/widgetSource": { sourceTicket: "old-source" } },
        ) as {
          renewExpiredEmbedSession: (
            requestId: string,
            currentFrame: unknown,
            loadGeneration: number,
          ) => Promise<void>;
          state: () => Record<string, unknown>;
        };
      };

      it.each(["directory", "app"] as const)(
        "renews a %s write session in place to preserve pending editor state",
        async (catalogMode) => {
          const frame = {
            contentWindow: {},
            src: "https://app.example/design/d1",
          };
          const documentState = { loadGeneration: 3 };
          const sendToAppFrame = vi.fn();
          const callEmbedSessionTool = vi.fn(async () => ({
            renewed: true,
            expiresAt: Date.now() + 60_000,
          }));
          const harness = renewalHarness({
            catalogMode,
            frame,
            documentState,
            callEmbedSessionTool,
            sendToAppFrame,
          });

          await harness.renewExpiredEmbedSession("renew-1", frame, 3);

          expect(callEmbedSessionTool).toHaveBeenCalledWith({
            sourceTicket: "mounted-current-ticket",
            renewInPlace: true,
          });
          expect(frame.src).toBe("https://app.example/design/d1");
          expect(sendToAppFrame).toHaveBeenCalledWith({
            type: "agentNative.embedSessionRenewed",
            data: {
              requestId: "renew-1",
              ok: true,
            },
          });
          expect(JSON.stringify(sendToAppFrame.mock.calls)).not.toContain(
            "startUrl",
          );
          expect(JSON.stringify(sendToAppFrame.mock.calls)).not.toContain(
            "ticket=",
          );
          expect(harness.state()).toMatchObject({
            openStartUrl:
              "https://app.example/_agent-native/embed/start?ticket=old",
            appFrameReady: true,
          });
        },
      );

      it("does not acknowledge a renewal after the app document navigates", async () => {
        const frame = {
          contentWindow: {},
          src: "https://app.example/design/d1",
        };
        const documentState = { loadGeneration: 3 };
        const sendToAppFrame = vi.fn();
        let finishMint!: (result: { renewed: true; expiresAt: number }) => void;
        const callEmbedSessionTool = vi.fn(
          () =>
            new Promise<{ renewed: true; expiresAt: number }>((resolve) => {
              finishMint = resolve;
            }),
        );
        const harness = renewalHarness({
          frame,
          documentState,
          callEmbedSessionTool,
          sendToAppFrame,
        });
        const pendingRenewal = harness.renewExpiredEmbedSession(
          "renew-1",
          frame,
          documentState.loadGeneration,
        );
        documentState.loadGeneration += 1;
        finishMint({ renewed: true, expiresAt: Date.now() + 60_000 });
        await pendingRenewal;

        expect(frame.src).toBe("https://app.example/design/d1");
        expect(sendToAppFrame).not.toHaveBeenCalled();
      });

      it("does not acknowledge an in-place renewal unless the server confirms it", async () => {
        const frame = {
          contentWindow: {},
          src: "https://app.example/design/d1",
        };
        const documentState = { loadGeneration: 3 };
        const sendToAppFrame = vi.fn();
        const callEmbedSessionTool = vi.fn(async () => ({
          startUrl:
            "https://attacker.example/_agent-native/embed/start?ticket=secret",
        }));
        const harness = renewalHarness({
          frame,
          documentState,
          callEmbedSessionTool,
          sendToAppFrame,
        });

        await harness.renewExpiredEmbedSession("renew-1", frame, 3);

        expect(frame.src).toBe("https://app.example/design/d1");
        expect(sendToAppFrame).toHaveBeenCalledWith({
          type: "agentNative.embedSessionRenewed",
          data: { requestId: "renew-1", ok: false },
        });
      });

      it("targets opaque directory frames with non-secret bridge messages", () => {
        const html = htmlFor("directory");
        const frame = {
          contentWindow: { postMessage: vi.fn() },
          src: "https://attacker.example/changed-document",
        };
        const sendToAppFrame = new Function(
          "body",
          "appFrame",
          "openStartUrl",
          "openUrl",
          "window",
          `${functionSource(html, "appFrameTargetOrigin")}
${functionSource(html, "sendToAppFrame")}
return sendToAppFrame;`,
        )(
          { dataset: { catalogMode: "directory" } },
          frame,
          "https://app.example/_agent-native/embed/start?ticket=source",
          "https://app.example/design/d1",
          { location: { href: "https://wrapper.example/" } },
        ) as (message: unknown) => void;

        sendToAppFrame({ type: "agentNative.embedSessionRenewed" });

        expect(frame.contentWindow.postMessage).toHaveBeenCalledWith(
          { type: "agentNative.embedSessionRenewed" },
          "*",
        );
      });

      it("accepts opaque and configured app frame origins", () => {
        const html = htmlFor("directory");
        const isTrustedAppFrameOrigin = new Function(
          "body",
          "openStartUrl",
          "openUrl",
          "window",
          `${functionSource(html, "appFrameTargetOrigin")}
${functionSource(html, "isTrustedAppFrameOrigin")}
return isTrustedAppFrameOrigin;`,
        )(
          { dataset: { catalogMode: "directory" } },
          "https://app.example/_agent-native/embed/start?ticket=source",
          "https://app.example/design/d1",
          { location: { href: "https://wrapper.example/" } },
        ) as (origin: string) => boolean;

        expect(isTrustedAppFrameOrigin("https://app.example")).toBe(true);
        expect(isTrustedAppFrameOrigin("https://attacker.example")).toBe(false);
        expect(isTrustedAppFrameOrigin("null")).toBe(true);
      });

      function paneFillHeightFor(
        html: string,
        context: unknown,
        screen: { availHeight?: unknown } | undefined,
        defaultIntrinsicHeight = 680,
      ) {
        return new Function(
          "objectValue",
          "finiteNumber",
          "window",
          "defaultIntrinsicHeight",
          "paneFillMaxHeight",
          `${functionSource(html, "contextMaxHeight")}
${functionSource(html, "paneFillHeight")}
return paneFillHeight;`,
        )(
          objectValue,
          finiteNumber,
          { screen },
          defaultIntrinsicHeight,
          MCP_APP_PANE_FILL_MAX_HEIGHT,
        )(context) as number;
      }

      it("reports the pane-filling height of the viewer's screen, never a content size", () => {
        const html = htmlFor("directory");

        // A Codex pane is taller than its 360px maxHeight hint and than the
        // 680px the shell was configured with.
        expect(paneFillHeightFor(html, codexInline, { availHeight: 860 })).toBe(
          860,
        );
        expect(
          paneFillHeightFor(html, codexInline, { availHeight: 1415 }),
        ).toBe(1415);
        // Reporting the content (a short document, a short deck) would be the
        // 360px hint at most, which is what left the gray bar.
        expect(
          paneFillHeightFor(html, codexInline, { availHeight: 860 }),
        ).toBeGreaterThan(codexInline.containerDimensions.maxHeight);
      });

      it("falls back to the configured height without a readable screen and caps a huge one", () => {
        const html = htmlFor("directory");

        expect(paneFillHeightFor(html, codexInline, undefined)).toBe(680);
        expect(
          paneFillHeightFor(html, codexInline, { availHeight: "tall" }),
        ).toBe(680);
        expect(
          paneFillHeightFor(html, codexInline, { availHeight: 9000 }),
        ).toBe(MCP_APP_PANE_FILL_MAX_HEIGHT);
      });

      it("does not push the frame past a pane shorter than the configured height", () => {
        expect(
          paneFillHeightFor(
            htmlFor("directory"),
            codexInline,
            { availHeight: 860 },
            900,
          ),
        ).toBe(860);
      });

      it("uses a host maxHeight larger than the screen", () => {
        expect(
          paneFillHeightFor(
            htmlFor("directory"),
            { containerDimensions: { maxHeight: 1200 } },
            { availHeight: 800 },
          ),
        ).toBe(1200);
      });

      it("reports the pane height to the host instead of the app's content height", () => {
        const html = htmlFor("directory");
        const reported: Array<{ height: number }> = [];
        const notifyHostHeight = new Function(
          "fillsPane",
          "updateDirectoryWidgetLayout",
          "isCompactDirectoryWidget",
          "applyHostFillMode",
          "paneFillHeight",
          "hostState",
          "applyIntrinsicHeight",
          "visibleIntrinsicHeight",
          "openAiBridge",
          "app",
          "console",
          `${functionSource(html, "notifyHostHeight")}; return notifyHostHeight;`,
        )(
          true,
          () => false,
          () => false,
          () => false,
          () => 860,
          () => ({ context: codexInline }),
          () => {
            throw new Error("a directory widget must not size from content");
          },
          () => 300,
          null,
          {
            sendSizeChanged: (size: { height: number }) => reported.push(size),
          },
          { warn: () => {} },
        ) as () => void;

        notifyHostHeight();
        notifyHostHeight();

        expect(reported).toEqual([{ height: 860 }, { height: 860 }]);
      });

      it("reports a compact inline launcher height of 56px", () => {
        const reported: Array<{ height: number }> = [];
        const notifyHostHeight = new Function(
          "fillsPane",
          "updateDirectoryWidgetLayout",
          "isCompactDirectoryWidget",
          "applyHostFillMode",
          "openAiBridge",
          "app",
          "console",
          `${functionSource(htmlFor("directory"), "notifyHostHeight")}; return notifyHostHeight;`,
        )(
          true,
          () => true,
          () => true,
          () => false,
          null,
          {
            sendSizeChanged: (size: { height: number }) => reported.push(size),
          },
          { warn: () => {} },
        ) as () => void;

        notifyHostHeight();

        expect(reported).toEqual([{ height: 56 }]);
      });

      it("keeps the compact inline row at 56px when the host reports a fixed height", () => {
        const reported: Array<{ height: number }> = [];
        const notifyHostHeight = new Function(
          "fillsPane",
          "updateDirectoryWidgetLayout",
          "isCompactDirectoryWidget",
          "applyHostFillMode",
          "openAiBridge",
          "app",
          "console",
          `${functionSource(htmlFor("directory"), "notifyHostHeight")}; return notifyHostHeight;`,
        )(
          true,
          () => true,
          () => true,
          () => true,
          null,
          {
            sendSizeChanged: (size: { height: number }) => reported.push(size),
          },
          { warn: () => {} },
        ) as () => void;

        notifyHostHeight();

        expect(reported).toEqual([{ height: 56 }]);
      });

      it("never reports a height while the host owns the frame", () => {
        const reported: unknown[] = [];
        const notifyHostHeight = new Function(
          "fillsPane",
          "updateDirectoryWidgetLayout",
          "isCompactDirectoryWidget",
          "applyHostFillMode",
          "app",
          `${functionSource(htmlFor("directory"), "notifyHostHeight")}; return notifyHostHeight;`,
        )(
          true,
          () => false,
          () => false,
          () => true,
          {
            sendSizeChanged: (size: unknown) => reported.push(size),
          },
        ) as () => void;

        notifyHostHeight();

        expect(reported).toEqual([]);
      });

      it("starts directory widgets as a compact launcher and keeps app mode content-sized", () => {
        const html = htmlFor("directory");

        expect(html).toContain('<html lang="en">');
        expect(html).not.toContain(
          `<html lang="en" ${MCP_APP_HOST_FILL_ATTRIBUTE}="1">`,
        );
        expect(html).toContain('data-widget-mode="inline"');
        expect(html).toContain(
          "height: 56px; min-height: 56px; max-height: 56px",
        );
        expect(html).toContain(
          'data-catalog-mode="directory"][data-widget-mode="inline"] .stage { display: none; }',
        );
        expect(htmlFor("app")).toContain('<html lang="en">');
        expect(htmlFor("app")).toContain("const fillsPane = false;");
      });

      it("tells the app the frame has a fixed height so it lifts its card clamp", () => {
        const html = htmlFor("directory");
        const hostStateForApp = new Function(
          "objectValue",
          "fillsPane",
          "hostState",
          "isCompactDirectoryWidget",
          "hostFillsContainer",
          "paneFillHeight",
          `${functionSource(html, "hostStateForApp")}; return hostStateForApp;`,
        )(
          objectValue,
          true,
          () => ({ context: codexInline, version: "codex" }),
          () => false,
          mcpAppHostFillsContainer,
          () => 860,
        )() as { context: unknown; version: string };

        expect(hostStateForApp.version).toBe("codex");
        expect(hostStateForApp.context).toMatchObject({
          displayMode: "inline",
          containerDimensions: { maxHeight: 360, maxWidth: 568, height: 860 },
        });
        expect(mcpAppHostFillsContainer(hostStateForApp.context)).toBe(true);
        expect(mcpAppHostFillsContainer(codexInline)).toBe(false);
      });

      it("requests fullscreen when Open is clicked before the host reports a display mode", async () => {
        const html = htmlFor("directory");
        const requested: string[] = [];
        const calls: string[] = [];
        let context: Record<string, unknown> = {};
        const openDirectoryWidget = new Function(
          "hostState",
          "supportedDisplayMode",
          "requestHostDisplayMode",
          "updateDirectoryWidgetLayout",
          "notifyHostHeight",
          "launchEmbed",
          "openHostLink",
          `let directoryWidgetOpenRequested = false;
${functionSource(html, "openDirectoryWidget")}
return { openDirectoryWidget, isOpen: () => directoryWidgetOpenRequested };`,
        )(
          () => ({ context }),
          () => true,
          async (mode: string) => {
            requested.push(mode);
            context = { displayMode: mode };
            return { mode };
          },
          () => calls.push("layout"),
          () => calls.push("height"),
          async () => calls.push("embed"),
          async () => calls.push("external"),
        ) as {
          openDirectoryWidget: (url: string) => Promise<void>;
          isOpen: () => boolean;
        };

        await openDirectoryWidget.openDirectoryWidget(
          "https://design.example/design/1",
        );

        expect(requested).toEqual(["fullscreen"]);
        expect(calls).toContain("embed");
        expect(calls).not.toContain("external");
        expect(openDirectoryWidget.isOpen()).toBe(true);
      });

      it("opens the editor in-pane when the host keeps the widget inline", async () => {
        const html = htmlFor("directory");
        const requested: string[] = [];
        const calls: string[] = [];
        const openDirectoryWidget = new Function(
          "hostState",
          "supportedDisplayMode",
          "requestHostDisplayMode",
          "updateDirectoryWidgetLayout",
          "notifyHostHeight",
          "launchEmbed",
          "openHostLink",
          `let directoryWidgetOpenRequested = false;
${functionSource(html, "openDirectoryWidget")}
return { openDirectoryWidget, isOpen: () => directoryWidgetOpenRequested };`,
        )(
          () => ({ context: { displayMode: "inline" } }),
          () => true,
          async (mode: string) => {
            requested.push(mode);
            return { mode: "inline" };
          },
          () => calls.push("layout"),
          () => calls.push("height"),
          async () => calls.push("embed"),
          async () => calls.push("external"),
        ) as {
          openDirectoryWidget: (url: string) => Promise<void>;
          isOpen: () => boolean;
        };

        await openDirectoryWidget.openDirectoryWidget(
          "https://design.example/design/1",
        );

        expect(requested).toEqual(["fullscreen"]);
        expect(calls).toContain("height");
        expect(calls).not.toContain("external");
        expect(calls).toContain("embed");
        expect(openDirectoryWidget.isOpen()).toBe(true);
      });

      it("launches the app in the pane when fullscreen is unavailable", async () => {
        const html = htmlFor("directory");
        const calls: string[] = [];
        const body = { dataset: { widgetMode: "inline" } };
        const openDirectoryWidget = new Function(
          "fillsPane",
          "hostState",
          "body",
          "supportedDisplayMode",
          "requestHostDisplayMode",
          "notifyHostHeight",
          "openStartUrl",
          "openUrl",
          "wantsEmbed",
          "shouldSelfNavigateToApp",
          "setMessage",
          "withChatBridgeParam",
          "isEmbedStartUrl",
          "shouldTransplantAppDocument",
          "shouldRenderControlledAppFrame",
          "renderFrame",
          `let directoryWidgetOpenRequested = false;
let lastHostDisplayMode = "";
let startedFor = "";
let spentStartUrl = "";
let appFrame = null;
const toolResponseMetadata = {};
${functionSource(html, "objectValue")}
${functionSource(html, "finiteNumber")}
${functionSource(html, "liveEmbedStartUrl")}
${functionSource(html, "updateDirectoryWidgetLayout")}
${functionSource(html, "isCompactDirectoryWidget")}
${functionSource(html, "openDirectoryWidget")}
${functionSource(html, "launchEmbed")}
return {
  openDirectoryWidget,
  isOpen: () => directoryWidgetOpenRequested,
  widgetMode: () => body.dataset.widgetMode
};`,
        )(
          true,
          () => ({ context: { displayMode: "inline" } }),
          body,
          () => false,
          async () => calls.push("request"),
          () => calls.push("height"),
          "https://design.example/design/1",
          "",
          () => true,
          () => {
            calls.push("launch");
            return true;
          },
          (message: string) => calls.push(message),
          (url: string) => url,
          () => true,
          () => false,
          () => true,
          (url: string) => calls.push(`frame:${url}`),
        ) as {
          openDirectoryWidget: () => Promise<void>;
          isOpen: () => boolean;
          widgetMode: () => string;
        };

        await openDirectoryWidget.openDirectoryWidget();

        expect(calls).toContain("height");
        expect(calls).not.toContain("request");
        expect(calls).toContain("launch");
        expect(calls).toContain("frame:https://design.example/design/1");
        expect(openDirectoryWidget.isOpen()).toBe(true);
        expect(openDirectoryWidget.widgetMode()).toBe("pane");
      });

      it("restores the compact transcript row when the host returns from fullscreen", () => {
        const html = htmlFor("directory");
        const body = { dataset: { widgetMode: "pane" } };
        const restored = new Function(
          "fillsPane",
          "hostState",
          "body",
          `let directoryWidgetOpenRequested = true;
let lastHostDisplayMode = "fullscreen";
${functionSource(html, "updateDirectoryWidgetLayout")}
updateDirectoryWidgetLayout();
return { mode: body.dataset.widgetMode, openRequested: directoryWidgetOpenRequested };`,
        )(true, () => ({ context: { displayMode: "inline" } }), body) as {
          mode: string;
          openRequested: boolean;
        };

        expect(restored).toEqual({ mode: "inline", openRequested: false });
      });

      it("mounts the widget when the native host expands an existing result", () => {
        const html = htmlFor("directory");
        const body = { dataset: { widgetMode: "inline" } };
        const context = { displayMode: "fullscreen" };
        const updateDirectoryWidgetLayout = new Function(
          "fillsPane",
          "hostState",
          "body",
          `let directoryWidgetOpenRequested = false;
let lastHostDisplayMode = "inline";
${functionSource(html, "updateDirectoryWidgetLayout")}
return updateDirectoryWidgetLayout;`,
        )(true, () => ({ context }), body) as () => boolean;
        const isCompactDirectoryWidget = new Function(
          "fillsPane",
          "body",
          `${functionSource(html, "isCompactDirectoryWidget")}; return isCompactDirectoryWidget;`,
        )(true, body) as () => boolean;
        const calls: string[] = [];
        const handleHostContextChanged = new Function(
          "fillsPane",
          "updateDirectoryWidgetLayout",
          "updateDisplayButton",
          "notifyHostHeight",
          "sendHostContext",
          "isCompactDirectoryWidget",
          "openStartUrl",
          "openUrl",
          "launchEmbed",
          `${functionSource(html, "handleHostContextChanged")}; return handleHostContextChanged;`,
        )(
          true,
          updateDirectoryWidgetLayout,
          () => calls.push("display"),
          () => calls.push("height"),
          () => calls.push("context"),
          isCompactDirectoryWidget,
          "/_agent-native/embed/start?ticket=ready",
          "/design/design-123",
          () => calls.push("embed"),
        ) as () => void;
        const nativeBridge = {
          onhostcontextchanged: () => handleHostContextChanged(),
        };

        nativeBridge.onhostcontextchanged();

        expect(body.dataset.widgetMode).toBe("pane");
        expect(calls).toEqual(["display", "height", "context", "embed"]);
      });

      it("does not try to launch before a tool result provides an app URL", () => {
        const html = htmlFor("directory");
        const body = { dataset: { widgetMode: "inline" } };
        const updateDirectoryWidgetLayout = new Function(
          "fillsPane",
          "hostState",
          "body",
          `let directoryWidgetOpenRequested = false;
let lastHostDisplayMode = "inline";
${functionSource(html, "updateDirectoryWidgetLayout")}
return updateDirectoryWidgetLayout;`,
        )(
          true,
          () => ({ context: { displayMode: "fullscreen" } }),
          body,
        ) as () => boolean;
        const isCompactDirectoryWidget = new Function(
          "fillsPane",
          "body",
          `${functionSource(html, "isCompactDirectoryWidget")}; return isCompactDirectoryWidget;`,
        )(true, body) as () => boolean;
        let embedLaunchCount = 0;
        const handleHostContextChanged = new Function(
          "fillsPane",
          "updateDirectoryWidgetLayout",
          "updateDisplayButton",
          "notifyHostHeight",
          "sendHostContext",
          "isCompactDirectoryWidget",
          "openStartUrl",
          "openUrl",
          "launchEmbed",
          `${functionSource(html, "handleHostContextChanged")}; return handleHostContextChanged;`,
        )(
          true,
          updateDirectoryWidgetLayout,
          () => {},
          () => {},
          () => {},
          isCompactDirectoryWidget,
          "",
          "",
          () => embedLaunchCount++,
        ) as () => void;

        handleHostContextChanged();

        expect(body.dataset.widgetMode).toBe("pane");
        expect(embedLaunchCount).toBe(0);
      });

      describe("asking for fullscreen", () => {
        function shellFullscreen(options: {
          displayMode?: string;
          modes: string[];
          reject?: boolean;
        }) {
          const html = htmlFor("directory");
          const requested: string[] = [];
          const body = `${html.match(/    let fullscreenRequested = false;\n/)?.[0]}
${functionSource(html, "requestFullscreenOnFirstInteraction")}
return requestFullscreenOnFirstInteraction;`;
          const request = new Function(
            "fillsPane",
            "hostState",
            "supportedDisplayMode",
            "requestHostDisplayMode",
            "console",
            body,
          )(
            true,
            () => ({ context: { displayMode: options.displayMode } }),
            (mode: string) => options.modes.includes(mode),
            (mode: string) => {
              requested.push(mode);
              return options.reject
                ? Promise.reject(new Error("refused"))
                : Promise.resolve({});
            },
            { warn: () => {} },
          ) as () => void;
          return { request, requested };
        }

        it("asks once for fullscreen when the host offers it", () => {
          const { request, requested } = shellFullscreen({
            displayMode: "inline",
            modes: ["inline", "fullscreen"],
          });

          request();
          request();

          expect(requested).toEqual(["fullscreen"]);
        });

        it("does not ask again after a host refuses", async () => {
          const { request, requested } = shellFullscreen({
            displayMode: "inline",
            modes: ["inline", "fullscreen"],
            reject: true,
          });

          request();
          await Promise.resolve();
          request();

          expect(requested).toEqual(["fullscreen"]);
        });

        it("does not ask a host that only offers inline, or one already past inline", () => {
          const inlineOnly = shellFullscreen({
            displayMode: "inline",
            modes: ["inline"],
          });
          inlineOnly.request();
          const alreadyFullscreen = shellFullscreen({
            displayMode: "fullscreen",
            modes: ["inline", "fullscreen"],
          });
          alreadyFullscreen.request();

          expect(inlineOnly.requested).toEqual([]);
          expect(alreadyFullscreen.requested).toEqual([]);
        });
      });
    });

    it("merges partial host context without discarding initialization metadata", () => {
      const html = htmlFor("directory");

      expect(html).toContain(
        "objectValue(nextHostContext.hostContext || nextHostContext.context || nextHostContext)",
      );
      expect(html).toContain("if (replace) hostContext = nextHostContext;");
      expect(html).toContain(
        "const merged = { ...hostContextFields, ...fields };",
      );
      expect(html).toContain(
        "...objectValue(hostContextFields.containerDimensions)",
      );
      expect(html).toContain("setHostContext(params, false);");

      const source = html.match(
        /function setHostContext\(payload, replace\) \{[\s\S]*?\n      \}/,
      )?.[0];
      expect(source).toBeTruthy();
      const objectValue = (value: unknown) =>
        value && typeof value === "object" && !Array.isArray(value)
          ? value
          : {};
      const bridge = new Function(
        "objectValue",
        `let hostContext = {}; let hostContextFields = {}; ${source}; return {
          update(payload, replace) { setHostContext(payload, replace); },
          getContext() { return hostContextFields; },
          getCapabilities() { return hostContext.capabilities || { tools: true, messaging: true }; },
          getVersion() { return hostContext.protocolVersion || "mcp-apps-postmessage"; },
        };`,
      )(objectValue) as {
        update(payload: unknown, replace: boolean): void;
        getContext(): Record<string, unknown>;
        getCapabilities(): Record<string, unknown>;
        getVersion(): string;
      };

      bridge.update(
        {
          capabilities: { tools: { listChanged: true }, messaging: {} },
          protocolVersion: "2026-01-26",
          hostContext: {
            displayMode: "inline",
            containerDimensions: { height: 860 },
          },
        },
        true,
      );
      expect(bridge.getCapabilities()).toEqual({
        tools: { listChanged: true },
        messaging: {},
      });
      expect(bridge.getVersion()).toBe("2026-01-26");

      bridge.update(
        { hostContext: { containerDimensions: { width: 420 } } },
        false,
      );
      expect(bridge.getContext()).toMatchObject({
        displayMode: "inline",
        containerDimensions: { width: 420, height: 860 },
      });
      expect(bridge.getCapabilities()).toEqual({
        tools: { listChanged: true },
        messaging: {},
      });
      expect(bridge.getVersion()).toBe("2026-01-26");
    });
  });

  describe("app tools on the open view", () => {
    const viewToolsFor = (options: {
      href: string;
      pageHelper?: unknown;
      frameSrc?: string;
      modelContext?: unknown;
      app?: unknown;
      windowListeners?: Record<string, Array<(event: unknown) => void>>;
    }) => {
      const resource = embedApp({ title: "Mail" });
      const html =
        typeof resource.html === "function"
          ? resource.html({ actionName: "open_app", appId: "mail" })
          : resource.html;
      const source = html.match(
        /const readViewToolName = [\s\S]*?(?=\n    function createNativeMcpAppsBridge\(\))/,
      )?.[0];
      expect(source).toBeTruthy();
      const { window } = parseHTML(
        "<html><head><title>Inbox</title></head><body><main>Invoice from Acme   due Friday</main></body></html>",
      );
      const pushed: Array<{ state: unknown; url: string }> = [];
      const popstates: unknown[] = [];
      const windowListeners: Record<
        string,
        Array<(event: unknown) => void>
      > = options.windowListeners ?? {};
      const fakeWindow = {
        location: { href: options.href },
        history: {
          state: { usr: null, key: "a", idx: 3 },
          pushState(state: unknown, _title: string, url: string) {
            pushed.push({ state, url });
            this.state = state;
          },
        },
        dispatchEvent(event: { type: string }) {
          popstates.push(event.type);
          return true;
        },
        getSelection: () => "",
        __agentNativeWebMcp: options.pageHelper,
        addEventListener(type: string, listener: (event: unknown) => void) {
          (windowListeners[type] ??= []).push(listener);
        },
      };
      const objectValue = (value: unknown) =>
        value && typeof value === "object" && !Array.isArray(value)
          ? value
          : {};
      const localPathFromUrl = (url: URL) =>
        url.pathname + url.search + url.hash;
      class FakePopStateEvent {
        constructor(readonly type: string) {}
      }
      if (options.modelContext) {
        Object.assign(window.document, { modelContext: options.modelContext });
      }
      const appFrame = options.frameSrc ? { src: options.frameSrc } : null;
      return new Function(
        "window",
        "document",
        "objectValue",
        "localPathFromUrl",
        "PopStateEvent",
        "appFrame",
        "lastFrameSrc",
        "app",
        `${source}; return { listViewTools, callViewTool, watchPageTools };`,
      )(
        fakeWindow,
        window.document,
        objectValue,
        localPathFromUrl,
        FakePopStateEvent,
        appFrame,
        "https://labs.example.com/_agent-native/embed/start?t=1",
        options.app ?? null,
      ) as {
        watchPageTools(): void;
        listViewTools(): Promise<Array<{ name: string }>>;
        callViewTool(params: unknown): Promise<{
          isError?: boolean;
          content: Array<{ text: string }>;
          structuredContent?: Record<string, unknown>;
        }>;
      } & { pushed: typeof pushed; popstates: typeof popstates };
    };

    it("lists read and navigate tools plus the page's own tools", async () => {
      const pageHelper = {
        tools: async () => [
          {
            name: "select_thread",
            description: "Select a thread",
            required: ["id"],
            readOnly: false,
          },
        ],
        describe: async () => ({
          name: "select_thread",
          description: "Select a thread in the list",
          inputSchema: {
            type: "object",
            properties: { id: { type: "string" } },
            required: ["id"],
          },
        }),
        call: async (name: string, args: unknown) => ({
          id: "1",
          state: "done",
          ok: true,
          tool: name,
          attempts: 1,
          result: { selected: args },
        }),
      };
      const tools = viewToolsFor({
        href: "https://labs.example.com/mail/inbox",
        pageHelper,
      });

      const listed = await tools.listViewTools();
      expect(listed.map((tool) => tool.name)).toEqual([
        "read_view",
        "navigate_view",
        "select_thread",
      ]);
      expect(listed[2]).toMatchObject({
        description: "Select a thread in the list",
        inputSchema: { required: ["id"] },
      });

      const called = await tools.callViewTool({
        name: "select_thread",
        arguments: { id: "t1" },
      });
      expect(called.isError).toBeUndefined();
      expect(called.structuredContent).toEqual({ selected: { id: "t1" } });
    });

    it("calls a page tool on the origin it was listed from", async () => {
      const calls: unknown[] = [];
      const tools = viewToolsFor({
        href: "https://labs.example.com/mail/inbox",
        pageHelper: {
          tools: async () => [
            { name: "archive", origin: "https://labs.example.com" },
            { name: "archive", origin: "https://widgets.example.com" },
          ],
          call: async (name: string, _args: unknown, options: unknown) => {
            calls.push(options);
            return { state: "done", ok: true, tool: name, result: "ok" };
          },
        },
      });

      const listed = await tools.listViewTools();
      expect(listed.filter((tool) => tool.name === "archive")).toHaveLength(1);
      await tools.callViewTool({ name: "archive", arguments: {} });
      expect(calls).toEqual([
        { waitMs: 40000, origin: "https://labs.example.com" },
      ]);
    });

    it("re-announces its tools once the page registers them", async () => {
      vi.useFakeTimers();
      try {
        let notified = 0;
        const listeners: Array<() => void> = [];
        const tools = viewToolsFor({
          href: "https://labs.example.com/mail/inbox",
          app: { sendToolListChanged: () => notified++ },
          modelContext: {
            addEventListener: (_type: string, listener: () => void) =>
              listeners.push(listener),
          },
        });

        tools.watchPageTools();
        expect(notified).toBe(1);
        expect(listeners).toHaveLength(1);

        listeners[0]!();
        await vi.advanceTimersByTimeAsync(300);
        expect(notified).toBe(2);
      } finally {
        vi.useRealTimers();
      }
    });

    it("reads what the open page shows", async () => {
      const tools = viewToolsFor({
        href: "https://labs.example.com/mail/inbox?q=acme",
      });
      const read = await tools.callViewTool({ name: "read_view" });
      expect(read.structuredContent).toEqual({
        path: "/mail/inbox?q=acme",
        title: "Inbox",
        visibleText: "Invoice from Acme due Friday",
      });
    });

    it("reports why the open page failed to load", async () => {
      const windowListeners: Record<
        string,
        Array<(event: unknown) => void>
      > = {};
      const tools = viewToolsFor({
        href: "https://labs.example.com/mail/inbox",
        windowListeners,
      });
      windowListeners.unhandledrejection![0]!({
        reason: new Error("Failed to fetch dynamically imported module"),
      });
      const read = await tools.callViewTool({ name: "read_view" });
      expect(read.structuredContent).toMatchObject({
        errors: ["Failed to fetch dynamically imported module"],
      });
    });

    it("moves the transplanted app in place and refuses other origins", async () => {
      const tools = viewToolsFor({
        href: "https://labs.example.com/mail/inbox",
      });
      const moved = await tools.callViewTool({
        name: "navigate_view",
        arguments: { path: "/mail/inbox?q=invoice" },
      });
      expect(moved.structuredContent).toEqual({
        path: "/mail/inbox?q=invoice",
      });

      for (const path of ["//evil.example/x", "https://evil.example/x", ""]) {
        const refused = await tools.callViewTool({
          name: "navigate_view",
          arguments: { path },
        });
        expect(refused.isError).toBe(true);
      }
    });

    it("leaves a nested app frame where its session started", async () => {
      const tools = viewToolsFor({
        href: "https://sandbox.example/shell",
        frameSrc: "https://labs.example.com/calendar/week",
      });
      const moved = await tools.callViewTool({
        name: "navigate_view",
        arguments: { path: "/calendar/event/e1" },
      });
      expect(moved.isError).toBe(true);
      expect(moved.content[0]?.text).toContain("nested frame");
      const read = await tools.callViewTool({ name: "read_view" });
      expect(read.isError).toBe(true);
      expect(read.content[0]?.text).toContain("nested frame");
      expect(await tools.listViewTools()).toEqual([]);
    });

    it("tells the host its tool list changed when a nested frame mounts", () => {
      const resource = embedApp({ title: "Mail" });
      const html =
        typeof resource.html === "function"
          ? resource.html({ actionName: "open_app", appId: "mail" })
          : resource.html;
      const renderFrameSource = html.match(
        /    function renderFrame\([^)]*\) \{[\s\S]*?\n    \}\n/,
      )?.[0];
      expect(renderFrameSource).toBeTruthy();
      let notified = 0;
      const mount = new Function(
        "document",
        "body",
        "stage",
        "notifyViewToolsChanged",
        `let appFrame = null;
let appFrameReady = true;
let lastFrameSrc = "";
let appFrameLoadTimer = null;
const appFrameDocumentState = { loadGeneration: 0 };
const frameLoadTimeoutMs = 1000;
const noop = () => {};
const rememberActiveEmbedSessionTicket = noop;
const clearFrameReadyTimer = noop;
const clearFrameLoadTimer = noop;
const notifyHostHeight = noop;
const renderFrameFallback = noop;
const setTimeout = () => 0;
${renderFrameSource}
return (src) => { renderFrame(src); return appFrame; };`,
      )(
        { createElement: () => ({ addEventListener() {} }) },
        { dataset: {} },
        { replaceChildren() {} },
        () => notified++,
      ) as (src: string) => { src: string } | null;

      const frame = mount("https://labs.example.com/calendar/week");
      expect(frame?.src).toBe("https://labs.example.com/calendar/week");
      expect(notified).toBe(1);
    });

    it("asks Claude to open the view in its side panel", () => {
      const resource = embedApp({ title: "Mail" });
      expect(resource._meta).toEqual({
        ui: { preferredDisplayMode: "fullscreen" },
      });
    });

    it("keeps a piece inline in the chat instead of asking for the side panel", () => {
      const resource = embedApp({ title: "Clip", display: "inline" });
      expect(resource._meta).toBeUndefined();
      expect(resource.requiresEmbedSession).toBe(true);
    });

    it("sizes a piece to its content in a directory host, never the launcher", () => {
      const render = (display: "fullscreen" | "inline") => {
        const resource = embedApp({ title: "Clip", display, height: 480 });
        return typeof resource.html === "function"
          ? resource.html({
              actionName: "show-recording",
              catalogMode: "directory",
            })
          : resource.html;
      };

      const piece = render("inline");
      expect(piece).toContain('data-widget-mode="content"');
      expect(piece).toContain("const fillsPane = false;");
      expect(piece).toContain("--agent-native-shell-height: 480px;");

      const wholeApp = render("fullscreen");
      expect(wholeApp).toContain('data-widget-mode="inline"');
      expect(wholeApp).toContain("const fillsPane = true;");
    });
  });

  it("provides a local MCP App payload fixture for renderer tests", async () => {
    const fixture = await createLocalMcpAppEmbedHarness({
      actionName: "open_app",
      appId: "analytics",
      openUrl: "http://localhost:5173/dashboard",
      title: "Analytics",
    });

    expect(fixture.payload).toMatchObject({
      serverId: "local-fixture",
      toolName: "open_app",
      originalToolName: "open_app",
      resourceUri: "ui://local-fixture/open_app",
      toolInput: { embed: true },
      resource: {
        uri: "ui://local-fixture/open_app",
        text: fixture.html,
        _meta: {
          ui: {
            prefersBorder: false,
            csp: {
              resourceDomains: [
                "https://esm.sh",
                MCP_APP_REQUEST_ORIGIN_CSP_SOURCE,
              ],
              connectDomains: [
                "https://esm.sh",
                MCP_APP_REQUEST_ORIGIN_CSP_SOURCE,
              ],
              baseUriDomains: [MCP_APP_REQUEST_ORIGIN_CSP_SOURCE],
            },
          },
        },
      },
    });
    expect(fixture.payload.toolResult).toMatchObject({
      structuredContent: { url: "http://localhost:5173/dashboard" },
      _meta: {
        "agent-native/openLink": {
          webUrl: "http://localhost:5173/dashboard",
        },
      },
    });
    expect(fixture.messages.frameOrigin).toEqual({
      type: "agentNative.frameOrigin",
      origin: "http://localhost:5173",
    });
    expect(fixture.messages.submitChat).toEqual({
      type: "agentNative.submitChat",
      data: {
        context: "Selected dashboard: Analytics",
        message: "Summarize this dashboard",
        submit: true,
      },
    });
  });

  it("keeps the local fixture aligned with the wrapper bridge contract", async () => {
    const fixture = await createLocalMcpAppEmbedHarness();

    expect(fixture.html).toContain("app.connect()");
    expect(fixture.html).toContain("app.callServerTool");
    expect(fixture.html).toContain("app.openLink");
    expect(fixture.html).toContain('rpcRequest("ui/open-link"');
    expect(fixture.html).toContain("app.updateModelContext");
    expect(fixture.html).toContain("app.requestDisplayMode");
    expect(fixture.html).toContain("app.sendMessage");
    expect(fixture.html).toContain('"openai:set_globals"');
    expect(fixture.html).toContain("openAiBridge.callTool(startTool, args)");
    expect(fixture.html).toContain("openAiBridge.openExternal");
    expect(fixture.html).toContain("openAiBridge.setOpenInAppUrl");
    expect(fixture.html).toContain("openAiBridge.sendFollowUpMessage");
    expect(fixture.html).toContain("function openAiFollowUpPrompt(chat)");
    expect(fixture.html).toContain(
      "if (context || chat.structuredContent !== undefined) return null;",
    );
    expect(fixture.html).toContain("prompt: fallbackPrompt");
    expect(fixture.html).toContain("let hostChatQueue = Promise.resolve();");
    expect(fixture.html).toContain("const result = hostChatQueue.then(() => {");
    expect(fixture.html).toContain("return sendHostChatNow(chat, request);");
    expect(fixture.html).toContain(
      "function sendHostChatNow(chat, hostChatRequest)",
    );
    expect(fixture.html).toContain("MCP host rejected model context update.");
    expect(fixture.html).not.toContain(
      'context.trim() + "\\\\n\\\\n" + message',
    );
    expect(fixture.html).toContain('"agentNative.frameOrigin"');
    expect(fixture.html).toContain('"agentNative.embeddedAppReady"');
    expect(fixture.html).toContain("notifyOuterMcpAppReady()");
    expect(fixture.html).toContain('"agentNative.submitChat"');
    expect(fixture.html).toContain('"agentNative.mcpHostContext"');
    expect(fixture.html).toContain('"agentNative.mcpHost.updateModelContext"');
    expect(fixture.html).toContain('"agentNative.mcpHost.openLink"');
    expect(fixture.html).toContain('"agentNative.mcpHost.requestDisplayMode"');
    expect(fixture.html).toContain('"agentNative.mcpHost.response"');
    expect(fixture.html).toContain("event.source !== appFrame.contentWindow");
    expect(fixture.html).toContain(
      'url.searchParams.set(chatBridgeParam, "1")',
    );
    expect(fixture.html).toContain("Open this app in its own tab");
    expect(fixture.html).toContain("App did not load");
    expect(fixture.html).toContain("use the URL below");
    expect(fixture.html).toContain("name: startTool");
    expect(fixture.html).toContain("arguments: args");
  });

  it("preserves host outcomes and prevents timed out wrapper chats from replaying", async () => {
    const { html } = await createLocalMcpAppEmbedHarness();

    expect(html).toContain("pending.resolve(message.result);");
    expect(html).toContain("code: message.error.code");
    expect(html).toContain("error.code = message.error.code;");
    expect(html).toContain("return await app.updateModelContext(params);");
    expect(html).toContain(
      "if (contextResult && (contextResult.isError === true || contextResult.ok === false))",
    );
    expect(html).toContain(
      '(!audience.includes("assistant") || !audience.includes("user"))',
    );
    expect(html).toContain('message.type === "agentNative.cancelChat"');
    expect(html).toContain('if (request.state === "queued")');
    const sendHostChatNow = html.indexOf(
      "async function sendHostChatNow(chat, hostChatRequest)",
    );
    const hostConnect = html.indexOf(
      "await ensureHostAppConnected();",
      sendHostChatNow,
    );
    const cancellationCheck = html.indexOf(
      "if (hostChatRequest && hostChatRequest.cancelled)",
      hostConnect,
    );
    const sending = html.indexOf(
      'hostChatRequest.state = "sending"',
      cancellationCheck,
    );
    expect(hostConnect).toBeGreaterThan(sendHostChatNow);
    expect(cancellationCheck).toBeGreaterThan(hostConnect);
    expect(sending).toBeGreaterThan(cancellationCheck);
    const modelContextStart = html.indexOf("const modelContext = {");
    const contextResultStart = html.indexOf(
      "const contextResult = await updateHostModelContext(modelContext)",
      modelContextStart,
    );
    expect(html.slice(modelContextStart, contextResultStart)).toContain(
      "...requestModePayload",
    );
    expect(html).toContain(
      "const methodNotFound = err && Number(err.code) === -32601;",
    );
    expect(html).toContain("if (methodNotFound) {");
    expect(html).toContain(
      'typeof openAiBridge.sendFollowUpMessage === "function"',
    );
    expect(html).toContain("notSubmitted: true");
    const methodNotFoundStart = html.indexOf(
      "if (methodNotFound) {",
      sendHostChatNow,
    );
    expect(
      html.indexOf("notSubmitted: true", methodNotFoundStart),
    ).toBeGreaterThan(methodNotFoundStart);
  });
});

const WIDGET_APP_ORIGIN = "https://slides.agent-native.com";
const WIDGET_SPENT_START = `${WIDGET_APP_ORIGIN}/_agent-native/embed/start?ticket=spent-ticket`;
const WIDGET_RENEWED_START = `${WIDGET_APP_ORIGIN}/_agent-native/embed/start?ticket=renewed-ticket`;
const WIDGET_CHAT_BRIDGE = "__an_mcp_chat_bridge=1";

/**
 * Runs the real directory shell script against a linkedom document and a
 * ChatGPT-style `window.openai` bridge that replays a persisted tool result.
 */
async function mountRestoredWidget(
  callTool: (name: string, args: Record<string, unknown>) => Promise<unknown>,
  catalogMode: "directory" | "app" = "directory",
  nested = false,
) {
  const resource = embedApp({ title: "Slides" });
  const html =
    typeof resource.html === "function"
      ? resource.html({
          actionName: "create-deck",
          appId: "slides",
          catalogMode,
          startToolName: "create_embed_session",
        })
      : resource.html;
  const { document } = parseHTML(html);
  const script = document.querySelector("script")?.textContent ?? "";

  const createElement = document.createElement.bind(document);
  document.createElement = ((tag: string) => {
    const element = createElement(tag);
    if (tag === "iframe") {
      Object.defineProperty(element, "contentWindow", {
        value: { postMessage: vi.fn() },
      });
    }
    return element;
  }) as typeof document.createElement;

  const listeners = new Map<string, Array<(event: unknown) => void>>();
  const bridge = {
    toolInput: {},
    toolOutput: { id: "deck-1" },
    toolResponseMetadata: {
      "agent-native/embedStart": { startUrl: WIDGET_SPENT_START },
      "agent-native/openLink": {
        label: "Deck",
        webUrl: `${WIDGET_APP_ORIGIN}/deck/deck-1`,
      },
      "agent-native/widgetSource": {
        toolName: "create-deck",
        sourceTicket: "spent-ticket",
      },
    },
    displayMode: "fullscreen",
    theme: "light",
    locale: "en-US",
    maxHeight: 800,
    callTool: vi.fn(callTool),
    notifyIntrinsicHeight: nested ? undefined : vi.fn(),
    requestDisplayMode: vi.fn(),
    setOpenInAppUrl: vi.fn(),
  };
  const host = "slides-agent-native-com.web-sandbox.oaiusercontent.com";
  const hostEvents = new EventTarget();
  const parent = { postMessage: vi.fn() };
  const bridgeGlobalsListeners: Array<() => void> = [];
  const bridgeWindow: Record<string, unknown> = {
    openai: bridge,
    addEventListener: (type: string, listener: () => void) => {
      bridgeGlobalsListeners.push(listener);
      hostEvents.addEventListener(type, listener);
    },
    removeEventListener: hostEvents.removeEventListener.bind(hostEvents),
  };
  const addWindowListener = (
    type: string,
    listener: (event: unknown) => void,
  ) => {
    const registered = listeners.get(type) ?? [];
    if (!registered.includes(listener))
      listeners.set(type, [...registered, listener]);
  };
  const removeWindowListener = (
    type: string,
    listener: (event: unknown) => void,
  ) => {
    listeners.set(
      type,
      (listeners.get(type) ?? []).filter(
        (registered) => registered !== listener,
      ),
    );
  };
  const win = {
    openai: nested ? undefined : bridge,
    parent: nested ? { ...parent, parent: bridgeWindow } : parent,
    location: { href: `https://${host}/`, hostname: host, search: "" },
    screen: { availHeight: 900 },
    addEventListener: addWindowListener,
    removeEventListener: removeWindowListener,
    setTimeout,
    clearTimeout,
    requestAnimationFrame: (run: () => void) => setTimeout(run, 0),
    visualViewport: null,
  };
  const dispatch = (type: string, event: Record<string, unknown> = {}) => {
    for (const listener of listeners.get(type) ?? []) listener(event);
  };
  const flush = async () => {
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(0);
  };

  new Function(
    "window",
    "document",
    "navigator",
    "fetch",
    "setTimeout",
    "clearTimeout",
    "requestAnimationFrame",
    script,
  )(
    win,
    document,
    { userAgent: "ChatGPT" },
    vi.fn(async () => ({ ok: true })),
    setTimeout,
    clearTimeout,
    win.requestAnimationFrame,
  );
  await flush();

  const stage = document.querySelector("[data-stage]")!;
  return {
    bridge,
    bridgeWindow,
    widgetWindow: win,
    bridgeListeners: bridgeGlobalsListeners,
    windowListenerCount: (type: string) => listeners.get(type)?.length ?? 0,
    fireWindowGlobals: async () => {
      dispatch("openai:set_globals");
      await flush();
    },
    // Runs the registered openai:set_globals handler directly so a throw reaches the test.
    fireBridgeGlobals: () => {
      for (const listener of bridgeGlobalsListeners) listener();
    },
    hostMessages: (win.parent as { postMessage: typeof parent.postMessage })
      .postMessage,
    respondToHost: async (id: number, result: Record<string, unknown>) => {
      dispatch("message", {
        source: win.parent,
        data: { jsonrpc: "2.0", id, result },
      });
      await flush();
    },
    stageText: () => stage.textContent ?? "",
    widgetMode: () => document.body.dataset.widgetMode,
    frame: () =>
      stage.querySelector("iframe") as
        | (HTMLIFrameElement & { src: string })
        | null,
    // What the server's expiry page does from inside the mounted app frame.
    postExpiredFrom: async (origin: string) => {
      const frame = stage.querySelector("iframe") as HTMLIFrameElement & {
        src: string;
        contentWindow: unknown;
      };
      dispatch("message", {
        data: {
          type: "agentNative.embedSessionExpired",
          embedStartUrl: frame.src,
        },
        origin,
        source: frame.contentWindow,
      });
      await flush();
    },
    resync: async (displayMode: string) => {
      bridge.displayMode = displayMode;
      if (nested) {
        hostEvents.dispatchEvent(new Event("openai:set_globals"));
      } else {
        dispatch("openai:set_globals");
      }
      await flush();
    },
  };
}

it("loads the ChatGPT tool result and follows globals from an ancestor iframe", async () => {
  vi.useFakeTimers();
  try {
    const shell = await mountRestoredWidget(
      async () => ({}),
      "directory",
      true,
    );
    expect(shell.frame()?.src).toBe(
      `${WIDGET_SPENT_START}&${WIDGET_CHAT_BRIDGE}`,
    );
    expect(shell.bridge.setOpenInAppUrl).toHaveBeenCalledWith({
      href: `${WIDGET_APP_ORIGIN}/deck/deck-1`,
    });
    await shell.resync("inline");
    expect(shell.widgetMode()).toBe("inline");
    await shell.resync("fullscreen");
    expect(shell.widgetMode()).toBe("pane");
    expect(shell.frame()?.src).toBe(
      `${WIDGET_SPENT_START}&${WIDGET_CHAT_BRIDGE}`,
    );
  } finally {
    vi.useRealTimers();
  }
});

const crossOriginAccessError = () =>
  Object.assign(
    new Error("Blocked a frame from accessing a cross-origin frame."),
    {
      name: "SecurityError",
    },
  );

const blockCrossOrigin = (
  frame: Record<string, unknown>,
  props: string[],
  error: () => Error = crossOriginAccessError,
) => {
  for (const prop of props) {
    Object.defineProperty(frame, prop, {
      configurable: true,
      get: () => {
        throw error();
      },
    });
  }
};

describe("ChatGPT bridge listener migration across cross-origin ancestors", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("attaches to the new ancestor when the previous bridge window turned cross-origin before cleanup", async () => {
    const shell = await mountRestoredWidget(
      async () => ({}),
      "directory",
      true,
    );
    const [handler] = shell.bridgeListeners;
    expect(handler).toBeTypeOf("function");
    const outer = {
      openai: shell.bridge,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    shell.bridgeWindow.parent = outer;
    // The old window navigated cross-origin after `openai` was read.
    shell.bridgeWindow.openai = undefined;
    blockCrossOrigin(shell.bridgeWindow, ["removeEventListener"]);

    expect(() => shell.fireBridgeGlobals()).not.toThrow();
    expect(outer.addEventListener).toHaveBeenCalledTimes(1);
    expect(outer.addEventListener).toHaveBeenCalledWith(
      "openai:set_globals",
      handler,
      { passive: true },
    );

    // The migration is recorded: a later read does not register again.
    expect(() => shell.fireBridgeGlobals()).not.toThrow();
    expect(outer.addEventListener).toHaveBeenCalledTimes(1);
  });

  it("rethrows non-SecurityError failures while migrating the listener", async () => {
    const shell = await mountRestoredWidget(
      async () => ({}),
      "directory",
      true,
    );
    const outer = {
      openai: shell.bridge,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    shell.bridgeWindow.parent = outer;
    shell.bridgeWindow.openai = undefined;
    blockCrossOrigin(
      shell.bridgeWindow,
      ["removeEventListener"],
      () => new TypeError("unrelated"),
    );

    expect(() => shell.fireBridgeGlobals()).toThrow("unrelated");
  });

  it("reattaches the listener to the widget window after its tracked ancestor becomes cross-origin", async () => {
    const shell = await mountRestoredWidget(
      async () => ({}),
      "directory",
      true,
    );
    const outerListeners: Array<() => void> = [];
    const outer = {
      openai: shell.bridge,
      addEventListener: vi.fn((_type, listener: () => void) => {
        outerListeners.push(listener);
      }),
      removeEventListener: vi.fn(),
    };
    shell.bridgeWindow.parent = outer;
    shell.bridgeWindow.openai = undefined;
    shell.fireBridgeGlobals();
    expect(outer.addEventListener).toHaveBeenCalledTimes(1);
    expect(shell.windowListenerCount("openai:set_globals")).toBe(0);

    blockCrossOrigin(outer, ["openai"]);
    expect(() => outerListeners[0]()).not.toThrow();
    shell.widgetWindow.openai = shell.bridge;
    expect(() => outerListeners[0]()).not.toThrow();
    expect(shell.windowListenerCount("openai:set_globals")).toBe(1);

    shell.bridge.displayMode = "inline";
    await shell.fireWindowGlobals();
    expect(shell.widgetMode()).toBe("inline");
  });

  it("moves the listener to the outer bridge window and removes it from the same-origin previous window", async () => {
    const shell = await mountRestoredWidget(
      async () => ({}),
      "directory",
      true,
    );
    const [handler] = shell.bridgeListeners;
    const outer = {
      openai: shell.bridge,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    shell.bridgeWindow.parent = outer;
    shell.bridgeWindow.openai = undefined;
    const bridgeRemove = vi.fn();
    shell.bridgeWindow.removeEventListener = bridgeRemove;

    shell.fireBridgeGlobals();
    expect(outer.addEventListener).toHaveBeenCalledWith(
      "openai:set_globals",
      handler,
      { passive: true },
    );
    expect(bridgeRemove).toHaveBeenCalledWith("openai:set_globals", handler);
  });
});

it("initializes the MCP Apps host while the ChatGPT bridge is active", async () => {
  vi.useFakeTimers();
  try {
    const shell = await mountRestoredWidget(async () => ({}));
    const messages = () =>
      shell.hostMessages.mock.calls.map(([message]) => message);
    expect(shell.frame()?.src).toBe(
      `${WIDGET_SPENT_START}&${WIDGET_CHAT_BRIDGE}`,
    );
    const initialize = messages().find(
      (message) => message.method === "ui/initialize",
    );
    expect(initialize).toEqual(
      expect.objectContaining({ jsonrpc: "2.0", id: expect.any(Number) }),
    );
    await shell.resync("inline");
    expect(shell.bridge.notifyIntrinsicHeight).toHaveBeenCalledWith({
      height: 56,
    });
    expect(messages().map((message) => message.method)).not.toContain(
      "ui/notifications/size-changed",
    );

    await shell.respondToHost(initialize.id, {
      protocolVersion: "2026-01-26",
      hostContext: { displayMode: "inline" },
    });
    expect(messages().filter((message) => message.jsonrpc === "2.0")).toEqual([
      initialize,
      {
        jsonrpc: "2.0",
        method: "ui/notifications/initialized",
        params: {},
      },
      {
        jsonrpc: "2.0",
        method: "notifications/tools/list_changed",
        params: {},
      },
      {
        jsonrpc: "2.0",
        method: "ui/notifications/size-changed",
        params: { height: 56 },
      },
    ]);
  } finally {
    vi.useRealTimers();
  }
});

describe.each(["directory", "app"] as const)(
  "embedApp %s widget restored after a chat reload",
  (catalogMode) => {
    const mountRestoredDirectoryWidget = (
      callTool: Parameters<typeof mountRestoredWidget>[0],
    ) => mountRestoredWidget(callTool, catalogMode);
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    const renewed = async () => ({
      structuredContent: {
        startUrl: WIDGET_RENEWED_START,
        targetPath: "/deck/deck-1",
        expiresAt: Date.now() + 15 * 60 * 1000,
      },
    });

    it.each([WIDGET_APP_ORIGIN, "null"])(
      "renews from the persisted source ticket when the spent start URL answers with the expiry page (origin %s)",
      async (origin) => {
        const shell = await mountRestoredDirectoryWidget(renewed);

        expect(shell.frame()?.src).toBe(
          `${WIDGET_SPENT_START}&${WIDGET_CHAT_BRIDGE}`,
        );
        expect(shell.bridge.callTool).not.toHaveBeenCalled();

        await shell.postExpiredFrom(origin);

        expect(shell.bridge.callTool).toHaveBeenCalledTimes(1);
        expect(shell.bridge.callTool).toHaveBeenCalledWith(
          "create_embed_session",
          { sourceTicket: "spent-ticket" },
        );
        expect(shell.frame()?.src).toBe(
          `${WIDGET_RENEWED_START}&${WIDGET_CHAT_BRIDGE}`,
        );
      },
    );

    it("renews from a start URL the server sends in _meta", async () => {
      const shell = await mountRestoredDirectoryWidget(async () => ({
        structuredContent: {
          targetPath: "/deck/deck-1",
          expiresAt: Date.now() + 15 * 60 * 1000,
        },
        _meta: {
          "agent-native/embedStart": { startUrl: WIDGET_RENEWED_START },
        },
      }));

      await shell.postExpiredFrom(WIDGET_APP_ORIGIN);

      expect(shell.bridge.callTool).toHaveBeenCalledTimes(1);
      expect(shell.frame()?.src).toBe(
        `${WIDGET_RENEWED_START}&${WIDGET_CHAT_BRIDGE}`,
      );
    });

    it("does not replay the spent start URL when the host re-syncs after recovery", async () => {
      const shell = await mountRestoredDirectoryWidget(renewed);
      await shell.postExpiredFrom(WIDGET_APP_ORIGIN);

      await shell.resync("pip");

      expect(shell.bridge.callTool).toHaveBeenCalledTimes(1);
      expect(shell.frame()?.src).toBe(
        `${WIDGET_RENEWED_START}&${WIDGET_CHAT_BRIDGE}`,
      );
    });

    it("stops at the refresh cap and says so when every renewed session also expires", async () => {
      const shell = await mountRestoredDirectoryWidget(renewed);

      await shell.postExpiredFrom(WIDGET_APP_ORIGIN);
      await shell.postExpiredFrom(WIDGET_APP_ORIGIN);
      await shell.postExpiredFrom(WIDGET_APP_ORIGIN);

      expect(shell.bridge.callTool).toHaveBeenCalledTimes(2);
      expect(shell.stageText()).toContain("Reopen the app");
    });

    it("shows the server's refusal instead of a blank or stale frame", async () => {
      const shell = await mountRestoredDirectoryWidget(async () => ({
        isError: true,
        content: [
          {
            type: "text",
            text: "Error: Embed session ticket creation was revoked by logout.",
          },
        ],
      }));

      await shell.postExpiredFrom(WIDGET_APP_ORIGIN);

      expect(shell.stageText()).toContain("App did not load");
      expect(shell.stageText()).toContain("revoked by logout");
      expect(shell.frame()).toBeNull();
    });
  },
);

interface LocalMcpAppEmbedHarnessOptions {
  actionName?: string;
  appId?: string;
  openUrl?: string;
  title?: string;
}

async function createLocalMcpAppEmbedHarness({
  actionName = "open_app",
  appId = "demo",
  openUrl = "http://localhost:5173/app",
  title = "Demo app",
}: LocalMcpAppEmbedHarnessOptions = {}) {
  const resource = embedApp({ title });
  const context = { actionName, appId, catalogMode: "app" as const };
  const html = renderMcpAppResourceHtml(resource, context);
  const csp =
    typeof resource.csp === "function"
      ? await resource.csp(context)
      : resource.csp;

  const payload: AgentMcpAppPayload = {
    serverId: "local-fixture",
    toolName: actionName,
    originalToolName: actionName,
    resourceUri: `ui://local-fixture/${actionName}`,
    toolInput: { embed: true },
    toolResult: {
      structuredContent: { url: openUrl, label: title },
      _meta: { "agent-native/openLink": { webUrl: openUrl } },
    },
    tool: {
      name: actionName,
      title,
      description: "Local MCP App embed fixture",
      inputSchema: { type: "object", properties: {} },
    },
    resource: {
      uri: `ui://local-fixture/${actionName}`,
      mimeType: "text/html+skybridge",
      text: html,
      _meta: {
        ui: {
          ...(csp ? { csp } : {}),
          prefersBorder: resource.prefersBorder,
        },
      },
    },
  };

  return {
    html,
    payload,
    messages: {
      frameOrigin: {
        type: "agentNative.frameOrigin",
        origin: new URL(openUrl).origin,
      },
      submitChat: {
        type: "agentNative.submitChat",
        data: {
          context: `Selected dashboard: ${title}`,
          message: "Summarize this dashboard",
          submit: true,
        },
      },
    },
  };
}

function renderMcpAppResourceHtml(
  resource: ActionMcpAppResourceConfig,
  context: { actionName: string; appId: string },
): string {
  return typeof resource.html === "function"
    ? resource.html(context)
    : resource.html;
}

describe("ChatGPT widget init window", () => {
  it("signals the host it is ready without waiting for ui/initialize", async () => {
    vi.useFakeTimers();
    try {
      const shell = await mountRestoredWidget(async () => ({}));
      const readySignals = () =>
        shell.hostMessages.mock.calls.filter(
          (call: unknown[]) =>
            (call[0] as { type?: string } | undefined)?.type ===
            "agentNative.embeddedAppReady",
        ).length;
      await vi.advanceTimersByTimeAsync(1000);
      expect(readySignals()).toBeGreaterThan(0);
      expect(shell.frame()).not.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

const VIEW_APP_ORIGIN = "https://content.agent-native.com";
const VIEW_OPEN_URL = `${VIEW_APP_ORIGIN}/_agent-native/open?app=content&view=editor&documentId=doc-1`;
const VIEW_START = `${VIEW_APP_ORIGIN}/_agent-native/embed/start?ticket=first-ticket`;
const VIEW_MINTED_START = `${VIEW_APP_ORIGIN}/_agent-native/embed/start?ticket=minted-ticket`;

async function mountMcpAppsHostView({
  callTool,
  expiresAt,
  sandboxed,
}: {
  callTool: (args: Record<string, unknown>) => Promise<unknown>;
  expiresAt?: number;
  sandboxed: boolean;
}) {
  const resource = embedApp({ title: "Content" });
  const html =
    typeof resource.html === "function"
      ? resource.html({
          actionName: "open_app",
          appId: "content",
          catalogMode: "app",
        })
      : resource.html;
  const { document } = parseHTML(html);
  const script = document.querySelector("script")?.textContent ?? "";
  if (sandboxed) {
    Object.defineProperty(document, "cookie", {
      get(): string {
        throw new DOMException(
          "The document is sandboxed and lacks the 'allow-same-origin' flag.",
          "SecurityError",
        );
      },
    });
  }

  const createElement = document.createElement.bind(document);
  document.createElement = ((tag: string) => {
    const element = createElement(tag);
    if (tag === "iframe") {
      Object.defineProperty(element, "contentWindow", {
        value: { postMessage: vi.fn() },
      });
    }
    return element;
  }) as typeof document.createElement;

  const toolResult = {
    content: [{ type: "text", text: "Opened Content" }],
    structuredContent: { app: "content", url: VIEW_OPEN_URL },
    _meta: {
      "agent-native/embedStart": {
        startUrl: VIEW_START,
        ...(expiresAt === undefined ? {} : { expiresAt }),
      },
      "agent-native/openLink": {
        label: "Open content",
        webUrl: VIEW_OPEN_URL,
      },
    },
  };
  const listeners = new Map<string, Array<(event: unknown) => void>>();
  const dispatch = (type: string, event: Record<string, unknown>) => {
    for (const listener of listeners.get(type) ?? []) listener(event);
  };
  const toolCalls: Array<{ name: string; arguments: Record<string, unknown> }> =
    [];
  const parent = {
    postMessage: vi.fn(
      (message: {
        jsonrpc?: string;
        id?: number;
        method?: string;
        params?: { name: string; arguments: Record<string, unknown> };
      }) => {
        if (message.jsonrpc !== "2.0" || message.id === undefined) return;
        const fromHost = (data: Record<string, unknown>) =>
          setTimeout(
            () =>
              dispatch("message", {
                source: parent,
                data: { jsonrpc: "2.0", ...data },
              }),
            0,
          );
        if (message.method === "ui/initialize") {
          fromHost({
            id: message.id,
            result: {
              protocolVersion: "2026-01-26",
              hostContext: { displayMode: "inline" },
            },
          });
          fromHost({
            method: "ui/notifications/tool-result",
            params: toolResult,
          });
          return;
        }
        if (message.method === "tools/call" && message.params) {
          toolCalls.push(message.params);
          callTool(message.params.arguments).then(
            (result) => fromHost({ id: message.id, result }),
            (err: Error) =>
              fromHost({
                id: message.id,
                error: { code: -32000, message: err.message },
              }),
          );
        }
      },
    ),
  };
  const win = {
    parent,
    location: {
      href: "https://view-host.example/",
      hostname: "view-host.example",
      search: "",
    },
    screen: { availHeight: 900 },
    addEventListener: (type: string, listener: (event: unknown) => void) => {
      listeners.set(type, [...(listeners.get(type) ?? []), listener]);
    },
    removeEventListener: vi.fn(),
    setTimeout,
    clearTimeout,
    requestAnimationFrame: (run: () => void) => setTimeout(run, 0),
    visualViewport: null,
  };
  const flush = async () => {
    for (let round = 0; round < 10; round += 1) {
      await vi.advanceTimersByTimeAsync(100);
    }
  };

  new Function(
    "window",
    "document",
    "navigator",
    "fetch",
    "setTimeout",
    "clearTimeout",
    "requestAnimationFrame",
    script,
  )(
    win,
    document,
    { userAgent: "T3 Code" },
    vi.fn(async () => ({ ok: true })),
    setTimeout,
    clearTimeout,
    win.requestAnimationFrame,
  );
  await flush();

  const stage = document.querySelector("[data-stage]");
  if (!stage) throw new Error("The view has no stage.");
  const frame = () =>
    stage.querySelector("iframe") as
      | (HTMLIFrameElement & { src: string; contentWindow: unknown })
      | null;
  return {
    toolCalls,
    frame,
    stageText: () => stage.textContent,
    postExpired: async () => {
      const current = frame();
      if (!current) throw new Error("The view has no app frame.");
      dispatch("message", {
        data: {
          type: "agentNative.embedSessionExpired",
          embedStartUrl: current.src,
        },
        origin: VIEW_APP_ORIGIN,
        source: current.contentWindow,
      });
      await flush();
    },
  };
}

describe("embedApp under an MCP Apps host such as T3 Code", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const minted = async () => ({
    content: [{ type: "text", text: "Embed session ready." }],
    structuredContent: { expiresAt: Date.now() + 5 * 60 * 1000 },
    _meta: { "agent-native/embedStart": { startUrl: VIEW_MINTED_START } },
  });
  const refused = async () => {
    throw new Error("Declined by the user.");
  };

  it("opens a start link that is still live without calling the host", async () => {
    const view = await mountMcpAppsHostView({
      callTool: minted,
      expiresAt: Date.now() + 60_000,
      sandboxed: true,
    });

    expect(view.toolCalls).toEqual([]);
    expect(view.frame()?.src).toBe(`${VIEW_START}&${WIDGET_CHAT_BRIDGE}`);
  });

  it("mints a fresh session instead of opening a start link past its expiry", async () => {
    const view = await mountMcpAppsHostView({
      callTool: minted,
      expiresAt: Date.now() - 1,
      sandboxed: true,
    });

    expect(view.toolCalls).toEqual([
      {
        name: "create_embed_session",
        arguments: {
          url: `${VIEW_OPEN_URL}&${WIDGET_CHAT_BRIDGE}`,
          chrome: "full",
        },
      },
    ]);
    expect(view.frame()?.src).toBe(
      `${VIEW_MINTED_START}&${WIDGET_CHAT_BRIDGE}`,
    );
  });

  it("mints a fresh session when the start link answers with the expiry page", async () => {
    const view = await mountMcpAppsHostView({
      callTool: minted,
      sandboxed: true,
    });
    expect(view.frame()?.src).toBe(`${VIEW_START}&${WIDGET_CHAT_BRIDGE}`);

    await view.postExpired();

    expect(view.toolCalls).toHaveLength(1);
    expect(view.frame()?.src).toBe(
      `${VIEW_MINTED_START}&${WIDGET_CHAT_BRIDGE}`,
    );
  });

  it("says why instead of opening the signed-out app when a cookieless frame cannot mint", async () => {
    const view = await mountMcpAppsHostView({
      callTool: refused,
      expiresAt: Date.now() - 1,
      sandboxed: true,
    });

    expect(view.toolCalls).toHaveLength(1);
    expect(view.frame()).toBeNull();
    expect(view.stageText()).toContain("App did not load");
    expect(view.stageText()).toContain("Declined by the user.");
  });

  it("keeps loading the app route directly where the frame can use cookies", async () => {
    const view = await mountMcpAppsHostView({
      callTool: refused,
      expiresAt: Date.now() - 1,
      sandboxed: false,
    });

    expect(view.toolCalls).toEqual([]);
    expect(view.frame()?.src).toBe(`${VIEW_OPEN_URL}&${WIDGET_CHAT_BRIDGE}`);
  });
});
