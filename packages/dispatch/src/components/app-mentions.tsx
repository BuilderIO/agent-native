import type { AgentThreadState } from "@agent-native/agentkit/client";
import { subscribeAgentChatComposerSubmit } from "@agent-native/core/client/agent-chat";
import { useT } from "@agent-native/core/client/i18n";
import {
  useAgentThreadSelector,
  type AgentUserMessageMentionsRenderInput,
} from "@agent-native/toolkit/app/agentkit/react";
import type { AgentChatHomeProps } from "@agent-native/toolkit/app/chat/AgentChatHome";
import {
  MentionChip,
  type MentionItem,
  type MentionMediaRenderer,
  type MentionPopoverOptions,
} from "@agent-native/toolkit/composer";
import { useCallback, useEffect, useMemo } from "react";

import { buildAppGroups } from "../lib/app-groups";
import { recordChatAppMark } from "../lib/chat-app-marks";
import type { WorkspaceAppSummary } from "../lib/workspace-apps";
import { AppMark } from "./app-mark";
import { useDispatchWorkspaceAppLauncher } from "./layout/Layout";

const APP_MENTION_ICON_PREFIX = "app:";
const APP_MENTION_TOKEN = /@\[[^\]|]+\|app:([a-z0-9][a-z0-9-]{0,63})\]/;
const APP_TOOL_NAMES = new Set(["ask_app", "call_app_action", "open_app"]);
const APP_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;
function isSubsequence(query: string, label: string): boolean {
  let at = 0;
  for (const char of label) {
    if (char === query[at]) at += 1;
    if (at === query.length) return true;
  }
  return false;
}

/**
 * The app items that match a query: names starting with it first, then names
 * holding its letters in order, each in the given (group, then catalogue)
 * order.
 */
export function rankAppMentionItems(
  items: MentionItem[],
  query: string,
): MentionItem[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return items;
  const letters = normalized.replace(/\s+/g, "");
  const prefix: MentionItem[] = [];
  const fuzzy: MentionItem[] = [];
  for (const item of items) {
    const label = item.label.toLowerCase();
    if (label.startsWith(normalized)) prefix.push(item);
    else if (isSubsequence(letters, label.replace(/\s+/g, "")))
      fuzzy.push(item);
  }
  return [...prefix, ...fuzzy];
}

function urlOrigin(url: string | null | undefined): string | null {
  return url && URL.canParse(url) ? new URL(url).origin : null;
}

/**
 * Whether a default-search item is the A2A agent of an app the @ list already
 * shows as an app. Tagging an app never calls it over A2A, so only the app row
 * stays. Matched by app id or by the app's URL origin.
 */
export function isListedAppAgent(
  item: MentionItem,
  apps: readonly Pick<WorkspaceAppSummary, "id" | "url">[],
): boolean {
  if (item.refType !== "agent") return false;
  const origin = urlOrigin(item.refPath);
  return apps.some(
    (app) =>
      app.id === item.refId ||
      (origin !== null && urlOrigin(app.url) === origin),
  );
}

/**
 * A tagged app is sent as `@[Name|app:<id>]`, so the agent, the sent bubble
 * and the chat list read the app id from the message text.
 */
export function appIdFromMentionIcon(icon: string | undefined): string | null {
  if (!icon?.startsWith(APP_MENTION_ICON_PREFIX)) return null;
  const id = icon.slice(APP_MENTION_ICON_PREFIX.length);
  return APP_ID_PATTERN.test(id) ? id : null;
}

/** The first app tagged in a sent message's text, or null. */
export function firstTaggedAppId(text: string): string | null {
  return APP_MENTION_TOKEN.exec(text)?.[1] ?? null;
}

/** The app a tool call works in, for the tools that take an `app` id. */
export function appIdFromToolCall(tool: {
  name: string;
  input?: unknown;
}): string | null {
  if (!APP_TOOL_NAMES.has(tool.name)) return null;
  const input = tool.input;
  if (!input || typeof input !== "object") return null;
  const app = (input as Record<string, unknown>).app;
  if (typeof app !== "string") return null;
  const id = app.trim().toLowerCase();
  return APP_ID_PATTERN.test(id) && id !== "dispatch" ? id : null;
}

/** Apps the turn answering `messageId` used, in the order its tools started. */
export function appsUsedByReplyTo(
  thread: AgentThreadState,
  messageId: string,
): string[] {
  const index = thread.messages.findIndex(
    (message) => message.id === messageId,
  );
  if (index < 0) return [];
  const after = thread.messages.slice(index + 1);
  const nextUser = after.findIndex((message) => message.role === "user");
  const turn = nextUser < 0 ? after : after.slice(0, nextUser);
  const messageIds = new Set(turn.map((message) => message.id));
  const runIds = new Set(
    Object.values(thread.runs)
      .filter(
        (run) => run.activeMessageId && messageIds.has(run.activeMessageId),
      )
      .map((run) => run.id),
  );
  if (nextUser < 0) for (const id of thread.activeRunIds) runIds.add(id);
  const apps: string[] = [];
  for (const tool of Object.values(thread.tools)) {
    const inTurn =
      (tool.messageId !== undefined && messageIds.has(tool.messageId)) ||
      (tool.runId !== undefined && runIds.has(tool.runId));
    if (!inTurn) continue;
    const app = appIdFromToolCall(tool);
    if (app && !apps.includes(app)) apps.push(app);
  }
  return apps;
}

function SentAppChip({
  app,
}: {
  app: Pick<WorkspaceAppSummary, "id" | "name" | "icon">;
}) {
  return (
    <span className="dispatch-sent-app-chip">
      <AppMark id={app.id} name={app.name} icon={app.icon} size="sm" />
      <span>{app.name}</span>
    </span>
  );
}

function SentMessageApps({
  input,
  appsById,
}: {
  input: AgentUserMessageMentionsRenderInput;
  appsById: ReadonlyMap<string, WorkspaceAppSummary>;
}) {
  const used = useAgentThreadSelector(
    (thread) => appsUsedByReplyTo(thread, input.messageId).join(","),
    Object.is,
    input.threadId,
  );
  const tagged: string[] = [];
  const others = [];
  for (const mention of input.mentions) {
    const id = appIdFromMentionIcon(mention.icon);
    if (id) {
      if (!tagged.includes(id)) tagged.push(id);
    } else {
      others.push(mention);
    }
  }
  const appIds = [
    ...tagged,
    ...(used ? used.split(",") : []).filter((id) => !tagged.includes(id)),
  ];
  const taggedNames = new Map(
    input.mentions.flatMap((mention) => {
      const id = appIdFromMentionIcon(mention.icon);
      return id ? [[id, mention.label] as const] : [];
    }),
  );
  if (!appIds.length && !others.length) return null;
  return (
    <>
      {appIds.map((id) => (
        <SentAppChip
          key={id}
          app={appsById.get(id) ?? { id, name: taggedNames.get(id) ?? id }}
        />
      ))}
      {others.map((mention) => (
        <MentionChip
          key={`${mention.label}\0${mention.icon}`}
          className="mx-0"
          label={mention.label}
          icon={mention.icon}
        />
      ))}
    </>
  );
}

/**
 * Composer and transcript props for @-tagging apps: Apps as the first @
 * section beside the default search, app marks on rows, chips and sent
 * messages, and the chat's icon recorded from the first tagged app.
 */
export function useDispatchAppMentionProps(): Pick<
  AgentChatHomeProps,
  | "composerMentionItems"
  | "composerMentionPopoverOptions"
  | "renderMentionMedia"
  | "userMessageMentionPlacement"
  | "renderUserMessageMentions"
> {
  const t = useT();
  const launcher = useDispatchWorkspaceAppLauncher();
  const apps = launcher?.workspaceApps;
  const appsById = useMemo(
    () => new Map((apps ?? []).map((app) => [app.id, app])),
    [apps],
  );

  const composerMentionItems = useMemo<MentionItem[]>(() => {
    const groups = buildAppGroups(
      (apps ?? []).filter((app) => !app.archived),
      { pinnedIds: [], orderedIds: [] },
      {
        pinned: "",
        workspace: t("mvpHome.groupWorkspace"),
        hosted: t("mvpHome.groupHosted"),
      },
    ).filter((group) => group.apps.length > 0);
    return groups.flatMap((group) =>
      group.apps.map((app) => ({
        id: `dispatch-app:${app.id}`,
        label: app.name,
        icon: `${APP_MENTION_ICON_PREFIX}${app.id}`,
        source: "dispatch-app",
        refType: "app",
        refId: app.id,
        section: groups.length > 1 ? group.label : t("mvpMentions.sectionApps"),
      })),
    );
  }, [apps, t]);

  const composerMentionPopoverOptions = useMemo<MentionPopoverOptions>(() => {
    const listed = composerMentionItems.flatMap((item) => {
      const app = item.refId ? appsById.get(item.refId) : undefined;
      return app ? [app] : [];
    });
    return {
      hostSectionsFirst: true,
      maxRowsPerSection: 7,
      showKeyHints: true,
      width: 300,
      matchItems: rankAppMentionItems,
      hideDefaultItem: (item) => isListedAppAgent(item, listed),
    };
  }, [appsById, composerMentionItems]);

  const renderMentionMedia = useCallback<MentionMediaRenderer>(
    ({ icon, size }) => {
      const id = appIdFromMentionIcon(icon);
      if (!id) return undefined;
      const app = appsById.get(id);
      return (
        <AppMark
          id={id}
          name={app?.name ?? id}
          icon={app?.icon}
          size={size === "sm" ? "sm" : size === "lg" ? "md" : "default"}
        />
      );
    },
    [appsById],
  );

  const renderUserMessageMentions = useCallback(
    (input: AgentUserMessageMentionsRenderInput) => (
      <SentMessageApps input={input} appsById={appsById} />
    ),
    [appsById],
  );

  useEffect(
    () =>
      subscribeAgentChatComposerSubmit((detail) => {
        if (detail.withdrawn || !detail.threadId) return;
        const appId = firstTaggedAppId(detail.text);
        if (!appId) return;
        recordChatAppMark(detail.threadId, appId).catch((error: unknown) => {
          console.error("[dispatch] could not record the chat's app", error);
        });
      }),
    [],
  );

  return {
    composerMentionItems,
    composerMentionPopoverOptions,
    renderMentionMedia,
    userMessageMentionPlacement: "above",
    renderUserMessageMentions,
  };
}
