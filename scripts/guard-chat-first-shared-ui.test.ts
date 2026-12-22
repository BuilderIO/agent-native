import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";

const root = resolve(import.meta.dirname, "..");
const homePath = "templates/chat/app/components/chat/ChatHomeRedirect.tsx";
const homeRoutePath = "templates/chat/app/routes/home.tsx";
// source-read-ok: fixture input for a guard whose subject is the source text.
const home = readFileSync(join(root, homePath), "utf8");
// source-read-ok: fixture input for a guard that enforces the route contract.
const homeRoute = readFileSync(join(root, homeRoutePath), "utf8");

function checkHome(source: string, routeSource = homeRoute) {
  const fixture = mkdtempSync(join(tmpdir(), "chat-ui-guard-"));
  try {
    for (const directory of ["packages/dispatch/src/components/layout"]) {
      mkdirSync(join(fixture, directory), { recursive: true });
    }
    for (const file of [
      homePath,
      homeRoutePath,
      "templates/chat/app/routes/chat._index.tsx",
      "templates/chat/app/components/layout/Sidebar.tsx",
      "templates/chat/app/components/layout/Layout.tsx",
      "templates/chat/app/components/chat/ChatRouteContent.tsx",
      "templates/chat/app/routes/chat.$threadId.tsx",
      "templates/chat/app/root.tsx",
      "templates/chat/app/components/ui/toolkit-provider.tsx",
    ]) {
      mkdirSync(dirname(join(fixture, file)), { recursive: true });
      writeFileSync(
        join(fixture, file),
        // source-read-ok: copies the real contract files into the guard fixture.
        file === homePath
          ? source
          : file === homeRoutePath
            ? routeSource
            : readFileSync(join(root, file), "utf8"), // source-read-ok: copies contract source into the guard fixture.
      );
    }
    return spawnSync(
      process.execPath,
      [
        "--import",
        import.meta.resolve("tsx"),
        join(root, "scripts/guard-chat-first-shared-ui.ts"),
      ],
      { cwd: fixture, encoding: "utf8" },
    );
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
}

test("accepts the mount-aware durable Chat home handoff", () => {
  const result = checkHome(home);
  assert.equal(result.status, 0, result.stderr);
});

test("accepts a basename-aware React Router replacement", () => {
  const result = checkHome(
    'import { useNavigate } from "react-router";\n' +
      home.replace(
        "window.location.replace(appPath(chatThreadPath(threadId)));",
        "navigate(chatThreadPath(threadId), { replace: true });",
      ),
  );
  assert.equal(result.status, 0, result.stderr);
});

test("requires /home to show the landing page in every build", () => {
  const devOnlyRoute = homeRoute.replace(
    "return <HomePage />;",
    "return import.meta.env.DEV ? <HomePage /> : <ChatHomeRedirect />;",
  );
  const result = checkHome(home, devOnlyRoute);
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /getting-started page in every build/);
});

test("rejects a full-page handoff that escapes the app mount", () => {
  const result = checkHome(
    home.replace(
      "appPathFromLocalRoute(chatThreadPath(threadId))",
      "chatThreadPath(threadId)",
    ),
  );
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /new-chat entry must route a pending thread/);
});

test("requires the shared appPath helper and durable handoff marker", () => {
  for (const missing of [
    'import { appPathFromLocalRoute } from "@agent-native/core/client/api-path";',
    'markAgentChatHomeHandoff("chat");',
  ]) {
    const result = checkHome(home.replace(missing, ""));
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /new-chat entry must route a pending thread/);
  }
});

// oracle-change(packages/desktop-app/native/chrome-host/config.test.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/native/chrome-host/framing.test.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/native/chrome-host/installer.test.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/shared/app-registry.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/shared/chat-first-mcp.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/shared/code-agent-readiness.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/shared/design-preview-headers.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/shared/design-preview-placement.test.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/shared/design-preview-protocol.test.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/shared/desktop-shortcuts.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/shared/environment-lane.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/shared/external-navigation.test.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/shared/local-app-intent.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/shared/multi-frontier-ipc.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/shared/quick-prompt.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/shared/subscription-status.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/app-store.apps.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/app-store.local-apps.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/app-store.privacy.test.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/browser-control/bridge.test.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/browser-control/native-host.test.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/claude-subscription.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/cli-status-cache.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/code-agent-persistence-guard.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/code-agent-prompt-attachments.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/code-agent-runner.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/code-agent-scheduler.test.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/code-agent-transcript-window.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/code-agent-worktree-reclaim.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/code-agent-worktree-registry.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/code-agent-worktrees.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/codex-login-launcher.test.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/codex-subscription.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/computer-control/broker.test.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/computer-control/helper-client.test.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/computer-control/mcp-server.test.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/computer-control/permissions.test.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/computer-control/screen-observer.test.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/computer-control/setup.test.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/content-files-webview-access.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/content-files/file-handles.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/content-files/grant-ids.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/content-files/grant-store.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/content-files/local-identity.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/cookie-header.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/desktop-browser-screenshot.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/desktop-build-config.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/desktop-identity.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/desktop-navigation-shortcuts.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/desktop-packaged-imports.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/desktop-startup.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/desktop-surface-mcp.test.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/embedded-auth-ui.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/environment-navigation.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/host-extensions.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/ipc/apps.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/ipc/chat-first-mcp.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/ipc/code-agents.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/ipc/desktop-chat.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/ipc/multi-frontier.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/ipc/update-policy.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/ipc/updates.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/ipc/window.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/local-app-prompt.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/local-app-servers.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/main-shell-handoff.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/mcp-oauth-navigation.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/multi-frontier-app-integration.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/multi-frontier-coordinator.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/multi-frontier-helper-runtime.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/multi-frontier-host.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/multi-frontier-manager.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/multi-frontier-orchestrator.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/multi-frontier-runtime.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/multi-frontier-settings-store.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/oauth-popup-close.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/oauth-session.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/privacy-regressions.test.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/quick-prompt.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/run-title.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/webview-background-throttling.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/webview-navigation.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/window-drag.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/window-state.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/main/workspace-apps.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/native-host/browser-control-host-policy.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/preload/index.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/preload/webview-chat.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/App.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/components/AppSettings.chat-persist.spec.tsx): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/components/AppWebview.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/components/CodeAgentsHub.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/components/CodeProviderSettings.spec.tsx): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/components/DesktopAppChatShell.chat-persist.spec.tsx): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/components/DesktopAppChatShell.relay.spec.tsx): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/components/DesktopAppChatShell.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/components/DesktopChatFirstSurfaceMenu.spec.tsx): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/components/DesktopIdentityGate.spec.tsx): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/components/DesktopTerminalSurface.spec.tsx): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/components/MultiFrontierWorkspace.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/components/OnboardingHostSlot.spec.tsx): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/components/PinnedWebviewFrame.spec.tsx): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/components/QuickPromptOverlay.spec.tsx): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/components/RendererErrorBoundary.spec.tsx): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/components/UpdateIndicator.spec.tsx): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/components/multi-frontier-telemetry.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/components/webview-refresh.test.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/lib/desktop-chat-preferences.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/lib/desktop-chat-relay.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/lib/desktop-local-agent-runtime.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/lib/desktop-terminal-preferences.spec.ts): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/main.quick-prompt.spec.tsx): deleted with retired packages/desktop-app package
// oracle-change(packages/desktop-app/src/renderer/window-controls.settings-dom.spec.ts): deleted with retired packages/desktop-app package
