import { appBasePath } from "@agent-native/core/client/api-path";
import { useT } from "@agent-native/core/client/i18n";
import { useMcpConnectIdentity } from "@agent-native/core/client/mcp-connect-identity";
import { buildConnectAgentPrompt } from "@agent-native/core/shared/mcp-connect-content";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import { DropdownMenuItem } from "@agent-native/toolkit/ui/dropdown-menu";
import { cn } from "@agent-native/toolkit/utils";
import { IconCheck, IconCopy, IconPlugConnected } from "@tabler/icons-react";
import {
  Component,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { toast } from "../agentkit/react/controls.js";
import { McpHostMark } from "../resources/McpAccessSettings.js";
import { useExternalAgentHost } from "./external-agent-host.js";

const PILL_HOST_LOGOS = ["claude", "chatgpt", "cursor"] as const;
const COPIED_RESET_MS = 2200;

export type ConnectToYourAgentPillVariant = "hero" | "sidebar-empty";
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

function ConnectToYourAgentPillInner({
  variant = "hero",
  currentPath,
  className,
}: ConnectToYourAgentPillProps) {
  const enabled = useConnectToYourAgentEnabled();
  const t = useT();
  const { status, copyPrompt } = useCopyConnectAgentPrompt(
    currentPath === undefined ? undefined : { currentPath },
  );

  if (!enabled) return null;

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
        variant === "hero" ? "mt-3.5" : "mt-1",
        className,
      )}
      data-connect-to-your-agent-pill={variant}
    >
      <button
        type="button"
        onClick={() => {
          void copyPrompt();
        }}
        aria-label={t("agentChat.connectAgent.pillAriaLabel")}
        data-copy-status={status}
        className={cn(
          "group inline-flex h-8 max-w-full cursor-pointer items-center gap-2 rounded-full border border-border/70 bg-card/70 ps-1.5 pe-3 text-xs font-medium text-foreground/90 shadow-xs backdrop-blur-sm transition-all duration-150",
          "hover:border-border hover:bg-accent/60 hover:text-foreground",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
          "active:scale-[0.985]",
        )}
      >
        <span
          className="flex shrink-0 items-center -space-x-1.5 rtl:space-x-reverse"
          aria-hidden="true"
        >
          {PILL_HOST_LOGOS.map((hostId) => (
            <span
              key={hostId}
              className="flex size-5 items-center justify-center rounded-full border border-border/60 bg-background ring-1 ring-card"
            >
              <McpHostMark id={hostId} className="size-3" />
            </span>
          ))}
        </span>
        <span className="truncate tracking-[-0.01em]" aria-live="polite">
          {label}
        </span>
        {status === "copied" ? (
          <IconCheck
            size={13}
            stroke={2}
            className="shrink-0 text-foreground"
            aria-hidden="true"
          />
        ) : (
          <IconCopy
            size={13}
            stroke={1.75}
            className="shrink-0 text-muted-foreground transition-colors group-hover:text-foreground"
            aria-hidden="true"
          />
        )}
      </button>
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
    <DropdownMenuItem
      data-connect-to-your-agent-menu-item=""
      onSelect={() => {
        void copyPrompt();
      }}
    >
      <IconPlugConnected
        size={14}
        stroke={1.75}
        className="shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <span>{t("agentChat.connectAgent.menuItem")}</span>
    </DropdownMenuItem>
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
