import {
  formatAgentChatContextItemsForPrompt,
  normalizeAgentComposerReference,
  requestAgentChatThreadOpen,
  sendToAgentChat,
  setAgentChatContextItem,
} from "@agent-native/core/client/agent-chat";
import { useVoiceProviderStatus } from "@agent-native/core/client/agent-chat";
import { SIDEBAR_STATE_CHANGE_EVENT } from "@agent-native/core/client/agent-chat";
import { trackEvent } from "@agent-native/core/client/analytics";
import {
  agentNativePath,
  appApiPath,
  appPath,
  frameworkRoutePrefix,
} from "@agent-native/core/client/api-path";
import { commercialSurfacesHidden } from "@agent-native/core/client/app-config";
import {
  readClientAppState,
  setClientAppState,
} from "@agent-native/core/client/application-state";
import { getBrowserTabId } from "@agent-native/core/client/hooks";
import {
  isTrustedBuilderMessage,
  isTrustedFrameMessage,
  tryDelegateBuildRequestToBuilder,
} from "@agent-native/core/client/host";
import { useHostChat } from "@agent-native/core/client/host-chat";
import { useFormatters, useT } from "@agent-native/core/client/i18n";
import { useOrg } from "@agent-native/core/client/org";
import {
  isMcpIntegrationCatalogAvailable,
  useCreateMcpServer,
} from "@agent-native/core/client/resources";
import {
  allowsMcpIntegrationPersonalScope,
  getDefaultMcpIntegrations,
  mcpIntegrationHostnameMatches,
  supportsMcpIntegrationOrganizationScope,
} from "@agent-native/core/client/resources/mcp-integration-catalog";
import { buildSettingsRoute } from "@agent-native/core/navigation";
import {
  FRAMEWORK_INTERNAL_ROUTE_PREFIX,
  matchesPathPrefix,
  toPublicFrameworkPath,
} from "@agent-native/core/shared/framework-route-prefix";
import { applyVoiceContextReplacements } from "@agent-native/core/voice";
import {
  ComposerRuntimeAdaptersProvider,
  type ComposerRuntimeAdapters,
} from "@agent-native/toolkit/composer/runtime-adapters";
import { useMemo, type ReactNode } from "react";
import { Link } from "react-router";

import { McpIntegrationDialogDeferred } from "../../resources/McpIntegrationDialogDeferred.js";
import { DeferredBuilderConnectPopover } from "../../settings/deferred-builder-connect-popover.js";
import { useBuilderConnectFlow } from "../../settings/useBuilderStatus.js";
import { BuilderSetupCard, BuilderSetupContent } from "../chat/run-recovery.js";
import { AssistantUiStaleIndexErrorBoundary } from "./assistant-ui-recovery.js";
import { coreComposerModelAdapters } from "./model-runtime-adapters.js";
import { useWorkspaceComposerMenu } from "./use-workspace-composer-menu.js";

const REALTIME_VOICE_REQUEST_SOURCE = "realtime-voice";

function resolveComposerPath(path: string): string {
  const pathname = path.split(/[?#]/, 1)[0] ?? path;
  if (matchesPathPrefix(pathname, FRAMEWORK_INTERNAL_ROUTE_PREFIX)) {
    return agentNativePath(path);
  }
  if (matchesPathPrefix(pathname, "/api")) return appApiPath(path);
  return appPath(
    toPublicFrameworkPath(path, { publicPrefix: frameworkRoutePrefix() }),
  );
}

function subscribeSidebarState(
  listener: (detail: { open?: boolean } | undefined) => void,
): () => void {
  if (typeof window === "undefined") return () => {};
  const handleStateChange = (event: Event) => {
    listener((event as CustomEvent<{ open?: boolean } | undefined>).detail);
  };
  window.addEventListener(SIDEBAR_STATE_CHANGE_EVENT, handleStateChange);
  return () =>
    window.removeEventListener(SIDEBAR_STATE_CHANGE_EVENT, handleStateChange);
}

type CoreComposerRuntimeAdapters = Omit<ComposerRuntimeAdapters, "translate">;

function ProviderSettingsLink() {
  const t = useT();
  return (
    <Link
      to={buildSettingsRoute("model")}
      className="font-medium underline underline-offset-2"
    >
      {t("agentChat.settingsShell.page.model")}
    </Link>
  );
}

function useComposerHostChat(): boolean {
  return useHostChat() !== null;
}

export const coreComposerAdapters: CoreComposerRuntimeAdapters = {
  resolvePath: resolveComposerPath,
  models: {
    ...coreComposerModelAdapters,
    BuilderSetupCard,
    BuilderSetupContent,
    ProviderSettingsLink,
  },
  agentChat: {
    sendToAgentChat,
    useHostChat: useComposerHostChat,
    setContextItem: setAgentChatContextItem,
    requestThreadOpen: requestAgentChatThreadOpen,
    formatContextItems: (items) =>
      items ? formatAgentChatContextItemsForPrompt(items) : "",
    normalizeReference: normalizeAgentComposerReference,
    StaleIndexBoundary: AssistantUiStaleIndexErrorBoundary,
  },
  builder: {
    useConnectFlow: useBuilderConnectFlow,
    BuilderConnectPopover: DeferredBuilderConnectPopover,
    creditsOffered: () => !commercialSurfacesHidden(),
    tryDelegateBuildRequest: tryDelegateBuildRequestToBuilder,
    isTrustedBuilderMessage,
    isTrustedFrameMessage,
  },
  resources: {
    useWorkspaceMenu: useWorkspaceComposerMenu,
    useOrg,
    isMcpIntegrationAvailable: isMcpIntegrationCatalogAvailable,
    getIntegrationPromptPresets: () =>
      getDefaultMcpIntegrations().map((integration) => ({
        name: integration.name,
        aliases: [
          integration.id,
          ...(integration.aliases ?? []),
          ...(integration.brandAliases ?? []),
          ...(integration.promptAliases ?? []),
        ],
        keywords: integration.keywords,
        matchesHostname: (hostname) =>
          mcpIntegrationHostnameMatches(integration, hostname),
        personal: allowsMcpIntegrationPersonalScope(integration),
        workspace: supportsMcpIntegrationOrganizationScope(integration),
      })),
    useCreateMcpServer,
    McpIntegrationDialog: McpIntegrationDialogDeferred,
  },
  voice: {
    useProviderStatus: useVoiceProviderStatus,
    getBrowserTabId,
    readAppState: readClientAppState,
    setAppState: (key, value) =>
      setClientAppState(key, value, {
        requestSource: REALTIME_VOICE_REQUEST_SOURCE,
      }),
    subscribeSidebarState,
    applyContextReplacements: applyVoiceContextReplacements,
    trackEvent,
  },
};

export function CoreComposerRuntimeProvider({
  children,
}: {
  children: ReactNode;
}) {
  const translate = useT();
  const formatters = useFormatters();
  const formatNumber = useMemo(
    () => formatters.formatNumber.bind(formatters),
    [formatters],
  );
  const adapters = useMemo(
    () => ({ ...coreComposerAdapters, formatNumber, translate }),
    [formatNumber, translate],
  );
  return (
    <ComposerRuntimeAdaptersProvider adapters={adapters}>
      {children}
    </ComposerRuntimeAdaptersProvider>
  );
}
