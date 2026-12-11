import { appBasePath } from "@agent-native/core/client/api-path";
import { useT } from "@agent-native/core/client/i18n";
import { useMcpConnectIdentity } from "@agent-native/core/client/mcp-connect-identity";
import { mcpIntegrationLogo } from "@agent-native/core/client/resources/mcp-integration-logos";
import { buildConnectAgentPrompt } from "@agent-native/core/shared/mcp-connect-content";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
} from "@agent-native/toolkit/ui/base-ui/avatar";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { MenuItem } from "@agent-native/toolkit/ui/base-ui/menu";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { cn } from "@agent-native/toolkit/utils";
import { IconCheck, IconCopy, IconPlugConnected } from "@tabler/icons-react";
import {
  Component,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { toast } from "../agentkit/react/controls.js";
import { McpHostMark } from "../resources/McpAccessSettings.js";
import { useExternalAgentHost } from "./external-agent-host.js";

const PILL_DISC_SHADOW =
  "shadow-[0_0_5px_color-mix(in_srgb,black_30%,transparent)]";

const PILL_HOSTS = [
  { id: "claude", kind: "glyph", markClassName: "size-3" },
  { id: "cursor", kind: "avatar" },
  { id: "codex", kind: "glyph", markClassName: "size-[1.1rem]" },
  { id: "grok", kind: "avatar" },
] as const;
const COPIED_RESET_MS = 2200;

export type ConnectToYourAgentPillVariant = "hero" | "sidebar-empty";

/** Where the pill may appear: in every chat, or only on a home hero. */
export type ConnectToYourAgentScope = "everywhere" | "hero-only";

const ConnectToYourAgentScopeContext =
  createContext<ConnectToYourAgentScope>("everywhere");

export const ConnectToYourAgentScopeProvider =
  ConnectToYourAgentScopeContext.Provider;
export type ConnectToYourAgentCopyStatus = "idle" | "copied" | "error";

function currentBrowserPath(): string {
  if (typeof window === "undefined") return "/";
  const { pathname, search } = window.location;
  const basePath = appBasePath();
  const path =
    pathname === basePath || pathname.startsWith(`${basePath}/`)
      ? pathname.slice(basePath.length) || "/"
      : pathname;
  return `${path}${search}`;
}

function fallbackAppName(): string {
  if (typeof document === "undefined") return "";
  return document.title.trim();
}

function fallbackAppUrl(): string {
  if (typeof window === "undefined") return "";
  return `${window.location.origin}${appBasePath()}`;
}

export function useConnectToYourAgentEnabled(): boolean {
  return useExternalAgentHost() === null;
}

export function useCopyConnectAgentPrompt(options?: {
  notifyToast?: boolean;
  currentPath?: string;
}): {
  status: ConnectToYourAgentCopyStatus;
  copyPrompt: () => Promise<boolean>;
} {
  const t = useT();
  const identity = useMcpConnectIdentity();
  const identityData = identity.status === "ready" ? identity.identity : null;
  const [status, setStatus] = useState<ConnectToYourAgentCopyStatus>("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const copyPrompt = useCallback(async () => {
    const appUrl = identityData?.appUrl || fallbackAppUrl();
    if (!appUrl) {
      setStatus("error");
      return false;
    }
    const prompt = buildConnectAgentPrompt({
      appName: identityData?.appName || fallbackAppName(),
      appUrl,
      currentPath: options?.currentPath ?? currentBrowserPath(),
    });
    const copied = await writeClipboardText(prompt);
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
    }
    if (copied) {
      setStatus("copied");
      if (options?.notifyToast) {
        toast.success(t("agentChat.connectAgent.copiedToast"));
      }
    } else {
      setStatus("error");
      if (options?.notifyToast) {
        toast.error(t("agentChat.connectAgent.copyFailed"));
      }
    }
    timerRef.current = setTimeout(() => {
      setStatus("idle");
      timerRef.current = null;
    }, COPIED_RESET_MS);
    return copied;
  }, [
    identityData?.appName,
    identityData?.appUrl,
    options?.currentPath,
    options?.notifyToast,
    t,
  ]);

  return { status, copyPrompt };
}

export interface ConnectToYourAgentPillProps {
  variant?: ConnectToYourAgentPillVariant;
  currentPath?: string;
  className?: string;
}

function PillAvatarArt({ id }: { id: string }) {
  if (id === "cursor") {
    return (
      <>
        <img
          src={mcpIntegrationLogo("cursor-avatar-dark")}
          alt=""
          className="size-full object-cover dark:hidden"
        />
        <img
          src={mcpIntegrationLogo("cursor-avatar-light")}
          alt=""
          className="hidden size-full object-cover dark:block"
        />
      </>
    );
  }
  return (
    <img
      src={mcpIntegrationLogo(id)}
      alt=""
      className="size-full scale-125 object-cover dark:invert"
    />
  );
}

function ConnectToYourAgentPillInner({
  variant = "hero",
  currentPath,
  className,
}: ConnectToYourAgentPillProps) {
  const enabled = useConnectToYourAgentEnabled();
  const scope = useContext(ConnectToYourAgentScopeContext);
  const t = useT();
  const { status, copyPrompt } = useCopyConnectAgentPrompt(
    currentPath === undefined ? undefined : { currentPath },
  );

  if (!enabled || (scope === "hero-only" && variant !== "hero")) return null;

  const label =
    status === "copied"
      ? t("agentChat.connectAgent.copiedLabel")
      : status === "error"
        ? t("agentChat.connectAgent.copyFailed")
        : t("agentChat.connectAgent.pillLabel");

  return (
    <div
      className={cn(
        "flex justify-center",
        variant === "hero" ? "mt-3" : "mt-1",
        className,
      )}
      data-connect-to-your-agent-pill={variant}
    >
      <Button
        variant="outline"
        color="gray"
        highContrast
        size="lg"
        className="gap-2 shadow-[inset_0_0_0_1px_var(--line-default)]"
        radius="full"
        onClick={() => {
          void copyPrompt();
        }}
        aria-label={t("agentChat.connectAgent.pillAriaLabel")}
        data-copy-status={status}
      >
        <AvatarGroup
          aria-hidden="true"
          className="[--avatar-group-overlap:calc(var(--space-2)*-1)] [--avatar-group-ring:transparent]"
        >
          {PILL_HOSTS.map((host) => (
            <Avatar key={host.id}>
              {host.kind === "glyph" ? (
                <AvatarFallback
                  // guard:allow-raw-color — the host marks are drawn for a white disc in either theme
                  style={{ backgroundColor: "#ffffff" }}
                  className={PILL_DISC_SHADOW}
                >
                  <McpHostMark
                    id={host.id}
                    className={host.markClassName}
                    onWhite
                  />
                </AvatarFallback>
              ) : (
                <AvatarFallback
                  className={`overflow-hidden ${PILL_DISC_SHADOW}`}
                >
                  <PillAvatarArt id={host.id} />
                </AvatarFallback>
              )}
            </Avatar>
          ))}
        </AvatarGroup>
        <span className="grid">
          <Text
            as="span"
            textStyle="label-large-strong"
            className="button-label invisible col-start-1 row-start-1"
            aria-hidden="true"
          >
            {t("agentChat.connectAgent.pillLabel")}
          </Text>
          <Text
            as="span"
            textStyle="label-large-strong"
            className="button-label col-start-1 row-start-1"
          >
            {label}
          </Text>
        </span>
        {status === "copied" ? (
          <IconCheck aria-hidden="true" />
        ) : (
          <IconCopy aria-hidden="true" />
        )}
      </Button>
      <span role="status" className="sr-only">
        {status === "idle" ? "" : label}
      </span>
    </div>
  );
}

class ConnectToYourAgentBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  override state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  override render(): ReactNode {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

export function ConnectToYourAgentPill(props: ConnectToYourAgentPillProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  if (!mounted) return null;
  return (
    <ConnectToYourAgentBoundary>
      <ConnectToYourAgentPillInner {...props} />
    </ConnectToYourAgentBoundary>
  );
}

function ConnectToYourAgentMenuItemInner() {
  const enabled = useConnectToYourAgentEnabled();
  const t = useT();
  const { copyPrompt } = useCopyConnectAgentPrompt({ notifyToast: true });

  if (!enabled) return null;

  return (
    <MenuItem
      data-connect-to-your-agent-menu-item=""
      onClick={() => {
        void copyPrompt();
      }}
    >
      <IconPlugConnected
        size={14}
        stroke={1.75}
        className="shrink-0 text-fg-muted"
        aria-hidden="true"
      />
      <span>{t("agentChat.connectAgent.menuItem")}</span>
    </MenuItem>
  );
}

export function ConnectToYourAgentMenuItem() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  if (!mounted) return null;
  return (
    <ConnectToYourAgentBoundary>
      <ConnectToYourAgentMenuItemInner />
    </ConnectToYourAgentBoundary>
  );
}
