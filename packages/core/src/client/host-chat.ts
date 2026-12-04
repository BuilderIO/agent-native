import { useSyncExternalStore } from "react";

import type { AgentChatAttachment } from "../agent/types.js";
import { parseBase64DataUrl } from "../shared/data-url.js";
import {
  isMcpAppWidgetEmbed,
  sendMcpAppHostMessage,
  useIsMcpAppWidgetEmbed,
  type McpAppModelContextContentPart,
} from "./mcp-app-host.js";

/**
 * The chat that surrounds an embedded app. When one is set the app has no chat
 * of its own: the shared chat UI renders nothing and every prompt goes to the
 * host through {@link submitToHostChat}.
 */
export type HostChat = "desktop" | "mcp-app";

/**
 * Set to `desktop` on `<html>` by the Agent-Native desktop when it attaches its
 * chat bridge to a workspace app pane, followed by
 * {@link HOST_CHAT_CHANGE_EVENT} on `window`.
 */
export const HOST_CHAT_ATTRIBUTE = "data-agent-native-host-chat";
export const HOST_CHAT_CHANGE_EVENT = "agentNative.hostChatChange";
/** Fired on `window` when a host did not take a prompt. */
export const HOST_CHAT_ERROR_EVENT = "agentNative.hostChatError";

const HOST_CHAT_STORAGE_KEY = "agent-native:host-chat";
const DESKTOP_SUBMIT_MESSAGE_TYPE = "agentNative.submitChat";
const DESKTOP_SUBMIT_RESULT_EVENT = "agentNative.chatSubmitResult";
// The desktop bridge answers within a frame of its console wake-up; a missing
// answer means no bridge is listening.
const DESKTOP_SUBMIT_TIMEOUT_MS = 5000;

export type HostChatFailureReason =
  | "host-unavailable"
  | "host-rejected"
  | "host-unconfirmed"
  | "draft-unsupported"
  | "attachments-unsupported"
  | (string & {});

export interface HostChatError {
  reason: HostChatFailureReason;
  /** True when the text reached the host but something with it did not. */
  partial: boolean;
}

export interface HostChatSubmission {
  message: string;
  context?: string;
  contextLabel?: string;
  submit?: boolean;
  images?: string[];
  attachments?: AgentChatAttachment[];
  mode?: "act" | "plan";
  background?: boolean;
  openSidebar?: boolean;
  submitMessageId?: string;
  tabId?: string;
}

export interface HostChatSubmitResult {
  delivered: boolean;
  reason?: HostChatFailureReason;
}

let desktopLatched = false;
const desktopListeners = new Set<() => void>();

function isTopLevelWindow(): boolean {
  try {
    return window.top === window;
  } catch {
    return false;
  }
}

function latchDesktop(): void {
  if (desktopLatched) return;
  desktopLatched = true;
  document.documentElement?.setAttribute(HOST_CHAT_ATTRIBUTE, "desktop");
  try {
    window.sessionStorage.setItem(HOST_CHAT_STORAGE_KEY, "desktop");
  } catch {
    // The attribute still holds for this document; a reload waits for the bridge again.
  }
  for (const listener of desktopListeners) listener();
}

// The desktop pane is a top-level webview. Its bridge marks the document after
// it loads, so the session copy is what lets a reload render without a chat
// from its first paint.
function isDesktopHostChat(): boolean {
  if (desktopLatched) return true;
  if (typeof window === "undefined" || !isTopLevelWindow()) return false;
  let stored = false;
  try {
    stored = window.sessionStorage.getItem(HOST_CHAT_STORAGE_KEY) === "desktop";
  } catch {
    stored = false;
  }
  if (
    stored ||
    document.documentElement?.getAttribute(HOST_CHAT_ATTRIBUTE) === "desktop"
  ) {
    latchDesktop();
  }
  return desktopLatched;
}

if (typeof window !== "undefined") {
  window.addEventListener(HOST_CHAT_CHANGE_EVENT, () => {
    isDesktopHostChat();
  });
}

export function getHostChat(): HostChat | null {
  if (typeof window === "undefined") return null;
  if (isMcpAppWidgetEmbed()) return "mcp-app";
  if (isDesktopHostChat()) return "desktop";
  return null;
}

export function isEmbeddedInHostChat(): boolean {
  return getHostChat() !== null;
}

function subscribeDesktop(listener: () => void): () => void {
  desktopListeners.add(listener);
  return () => {
    desktopListeners.delete(listener);
  };
}

export function useHostChat(): HostChat | null {
  const mcpApp = useIsMcpAppWidgetEmbed();
  const desktop = useSyncExternalStore(
    subscribeDesktop,
    isDesktopHostChat,
    () => false,
  );
  return mcpApp ? "mcp-app" : desktop ? "desktop" : null;
}

function reportHostChatError(error: HostChatError): void {
  window.dispatchEvent(
    new CustomEvent<HostChatError>(HOST_CHAT_ERROR_EVENT, { detail: error }),
  );
}

function fail(
  reason: HostChatFailureReason,
  options: { partial?: boolean } = {},
): HostChatSubmitResult {
  reportHostChatError({ reason, partial: options.partial === true });
  return { delivered: false, reason };
}

function dispatchChatRunning(isRunning: boolean, tabId?: string): void {
  window.dispatchEvent(
    new CustomEvent("agentNative.chatRunning", {
      detail: { isRunning, ...(tabId ? { tabId } : {}) },
    }),
  );
}

function submitToDesktop(
  submission: HostChatSubmission,
): Promise<HostChatSubmitResult> {
  const submitMessageId =
    submission.submitMessageId ??
    `submit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return new Promise((resolve) => {
    let timer: number | undefined;
    const onResult = (event: Event) => {
      const detail = (
        event as CustomEvent<
          HostChatSubmitResult & {
            submitMessageId?: string;
          }
        >
      ).detail;
      if (detail?.submitMessageId !== submitMessageId) return;
      window.removeEventListener(DESKTOP_SUBMIT_RESULT_EVENT, onResult);
      window.clearTimeout(timer);
      resolve(
        detail.delivered
          ? { delivered: true }
          : fail(detail.reason || "host-rejected"),
      );
    };
    window.addEventListener(DESKTOP_SUBMIT_RESULT_EVENT, onResult);
    timer = window.setTimeout(() => {
      window.removeEventListener(DESKTOP_SUBMIT_RESULT_EVENT, onResult);
      resolve(fail("host-unavailable"));
    }, DESKTOP_SUBMIT_TIMEOUT_MS);
    window.postMessage(
      {
        type: DESKTOP_SUBMIT_MESSAGE_TYPE,
        data: {
          message: submission.message,
          ...(submission.context ? { context: submission.context } : {}),
          ...(submission.contextLabel
            ? { contextLabel: submission.contextLabel }
            : {}),
          submit: submission.submit !== false,
          ...(submission.background ? { background: true } : {}),
          ...(submission.openSidebar === false ? { openSidebar: false } : {}),
          ...(submission.tabId ? { tabId: submission.tabId } : {}),
          submitMessageId,
        },
      },
      window.location.origin,
    );
  });
}

function imagePart(
  mimeType: string,
  data: string,
): McpAppModelContextContentPart | null {
  const type = mimeType.toLowerCase() === "image/jpg" ? "image/jpeg" : mimeType;
  if (!/^image\/(png|jpeg|gif|webp)$/i.test(type) || !data) return null;
  return { type: "image", data, mimeType: type.toLowerCase() };
}

function mcpAppContent(
  submission: HostChatSubmission,
): McpAppModelContextContentPart[] | null {
  const content: McpAppModelContextContentPart[] = [
    { type: "text", text: submission.message },
  ];
  for (const image of submission.images ?? []) {
    const parsed = parseBase64DataUrl(image);
    const part = parsed ? imagePart(parsed.mediaType, parsed.data) : null;
    if (!part) return null;
    content.push(part);
  }
  for (const attachment of submission.attachments ?? []) {
    if (attachment.displayOnly) continue;
    if (attachment.type === "text" && typeof attachment.text === "string") {
      content.push({
        type: "text",
        text: `Attachment: ${attachment.name}\n${attachment.text}`,
      });
      continue;
    }
    if (attachment.type !== "image" || !attachment.data) return null;
    const parsed = attachment.data.startsWith("data:")
      ? parseBase64DataUrl(attachment.data)
      : { mediaType: attachment.contentType ?? "", data: attachment.data };
    const part = parsed ? imagePart(parsed.mediaType, parsed.data) : null;
    if (!part) return null;
    content.push(part);
  }
  return content;
}

async function submitToMcpApp(
  submission: HostChatSubmission,
): Promise<HostChatSubmitResult> {
  // MCP Apps has `ui/message`, which the host answers with a turn, and no way
  // to stage a draft in its composer.
  if (submission.submit === false) return fail("draft-unsupported");
  const content = mcpAppContent(submission);
  if (!content) return fail("attachments-unsupported");
  const sent = sendMcpAppHostMessage({
    message: submission.message,
    context: submission.context,
    content,
    ...(submission.mode
      ? { mode: submission.mode, requestMode: submission.mode }
      : {}),
  });
  try {
    const delivered = sent === false ? false : await sent;
    if (delivered === true) return { delivered: true };
    return fail(delivered === null ? "host-unconfirmed" : "host-unavailable");
  } finally {
    dispatchChatRunning(false, submission.tabId);
  }
}

/**
 * Hand a prompt to the chat that surrounds this app. The only path a prompt
 * takes while {@link getHostChat} is set; a failure is reported through
 * {@link HOST_CHAT_ERROR_EVENT} so the app can show it, never retried in an
 * in-app chat.
 */
export async function submitToHostChat(
  submission: HostChatSubmission,
): Promise<HostChatSubmitResult> {
  const host = getHostChat();
  if (!host) return fail("host-unavailable");
  // Opening the chat with nothing in it is a no-op: the host chat is already there.
  if (!submission.message.trim()) return { delivered: false, reason: "empty" };
  if (host === "mcp-app") return submitToMcpApp(submission);
  const hasAttachments = Boolean(
    submission.images?.length ||
    submission.attachments?.some((attachment) => !attachment.displayOnly),
  );
  const result = await submitToDesktop(submission);
  if (result.delivered && hasAttachments) {
    reportHostChatError({ reason: "attachments-unsupported", partial: true });
  }
  return result;
}
