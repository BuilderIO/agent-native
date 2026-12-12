import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { readTemplateScope } from "../../vitest.template-scope.js";
import { workspaceRoot as ROOT } from "../../vitest.workspace-root.js";

const scope = readTemplateScope();

const PAGE_CHAT_TEMPLATES = [
  "assets",
  "analytics",
  "brain",
  "forms",
  "plan",
  "crm",
] as const;

const REQUIRE_ACTIVE_HANDOFF: Record<
  (typeof PAGE_CHAT_TEMPLATES)[number],
  boolean
> = {
  chat: true,
  assets: true,
  analytics: true,
  brain: true,
  forms: true,
  plan: true,
  crm: false,
};

function readTemplateFile(template: string, relativePath: string): string {
  return fs.readFileSync(
    path.join(ROOT, "templates", template, relativePath),
    "utf-8",
  );
}

describe("page-chat handoff defaults", () => {
  it.for(PAGE_CHAT_TEMPLATES)(
    "%s keeps full-page chat and AgentSidebar on the shared morph contract",
    (template, { skip }) => {
      scope.skipExcluded(template, skip);
      const layout = readTemplateFile(
        template,
        template === "crm"
          ? "app/components/layout/CrmLayout.tsx"
          : "app/components/layout/Layout.tsx",
      );

      expect(layout).toContain("useAgentChatHomeHandoff");
      expect(layout).toContain("useAgentChatHomeHandoffLinks");
      expect(layout).toContain("isAgentChatHomeHandoffActive");
      expect(layout).toContain("chatViewTransition");
      expect(layout).toContain("chatViewTransitionHandoff");
      expect(layout).toContain(
        `requireActiveHandoff: ${REQUIRE_ACTIVE_HANDOFF[template]}`,
      );
    },
  );

  it("route-controls the Assets chat thread: create is blank, thread routes own their id", ({
    skip,
  }) => {
    scope.skipExcluded("assets", skip);
    const route = readTemplateFile("assets", "app/routes/home.tsx");
    expect(route).toContain("routeThreadId: threadId ?? null");
    expect(route).toContain("getPath: chatThreadPath");
    expect(route).toContain("threadUrlSync={threadUrlSync}");
    expect(route).not.toContain("const threadUrlSync = threadId");
  });

  it("keeps the starter home and routes the new-chat entry to AgentKit Chat", ({
    skip,
  }) => {
    scope.skipExcluded("chat", skip);
    const route = readTemplateFile("chat", "app/routes/home.tsx");
    // source-read-ok: verifies the exported template keeps the new-chat route wired to its durable handoff.
    const newChatRoute = readTemplateFile("chat", "app/routes/chat._index.tsx");
    // source-read-ok: verifies the production route's durable handoff wiring.
    const redirect = readTemplateFile(
      "chat",
      "app/components/chat/ChatHomeRedirect.tsx",
    );
    const chatSurface = readTemplateFile(
      "chat",
      "app/components/chat/ChatRouteContent.tsx",
    );
    expect(route).toContain("<HomePage />");
    expect(newChatRoute).toContain("ChatHomeRedirect");
    expect(redirect).toContain('markAgentChatHomeHandoff("chat")');
    expect(redirect).toContain("getChatHomeThreadId");
    const usesClientNavigate =
      redirect.includes("useNavigate") &&
      /navigate\(\s*`\/chat\/\$\{encodeURIComponent\(threadId\)\}`,\s*\{\s*replace:\s*true,?\s*\}\s*\)/s.test(
        redirect,
      );
    const usesDurableHardNavigation =
      redirect.includes(
        'import { appPath } from "@agent-native/core/client/api-path";',
      ) &&
      redirect.includes(
        "window.location.replace(appPath(chatThreadPath(threadId)));",
      );
    const usesLocalRouteHardNavigation =
      redirect.includes(
        'import { appPathFromLocalRoute } from "@agent-native/core/client/api-path";',
      ) &&
      redirect.includes(
        "window.location.replace(appPathFromLocalRoute(chatThreadPath(threadId)));",
      );
    expect(
      usesClientNavigate ||
        usesDurableHardNavigation ||
        usesLocalRouteHardNavigation,
    ).toBe(true);
    expect(redirect).toContain("return null;");
    expect(redirect).toContain("useState(");
    expect(chatSurface).toContain("AgentKitRoot");
    expect(chatSurface).toContain("AgentKitChat");
  });

  it("does not force Plan's page chat to start a fresh thread", ({ skip }) => {
    scope.skipExcluded("plan", skip);
    const page = readTemplateFile("plan", "app/pages/PlanChatPage.tsx");
    expect(page).not.toContain("restoreActiveThread={false}");
  });
});
