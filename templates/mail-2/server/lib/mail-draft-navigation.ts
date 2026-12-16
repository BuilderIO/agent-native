import {
  readAppState,
  resolveCurrentRequestStateTab,
  withAuthorizedAgentNavigation,
  writeAppState,
  writeAppStateForCurrentTab,
} from "@agent-native/core/application-state";

import {
  AGENT_DRAFT_SIGNAL_KEY,
  type AgentComposeKind,
  type AgentDraftSignal,
  readAgentDraftSignal,
} from "../../shared/agent-draft-signal.js";
import { mailDraftPath } from "../../shared/mail-draft-path.js";

export type ShowDraftOutcome =
  | { shown: true }
  | { shown: false; reason: string };

export type ReplyComposeKind = Exclude<AgentComposeKind, "new">;

function createNavigationId(at: number): string {
  return `${at}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function showDraftInCompose(input: {
  accountEmail: string;
  draftId: string;
  threadId?: string | null | undefined;
  messageId?: string | undefined;
  compose?: ReplyComposeKind;
  body?: string;
}): Promise<ShowDraftOutcome> {
  const path = mailDraftPath(input);
  const seedsReplyBox =
    Boolean(input.threadId) &&
    Boolean(input.compose) &&
    input.body !== undefined;
  const at = Date.now();
  const id = createNavigationId(at);
  const [, navOutcome] = await Promise.all([
    announceAgentDraft({ ...input, path, id, at }),
    (async (): Promise<ShowDraftOutcome> => {
      try {
        await withAuthorizedAgentNavigation(() =>
          writeAppStateForCurrentTab("navigate", {
            path,
            ...(seedsReplyBox
              ? { compose: input.compose, body: input.body }
              : {}),
            _writeId: id,
          }),
        );
        return { shown: true };
      } catch (error) {
        return {
          shown: false,
          reason:
            error instanceof Error ? error.message : "navigation write failed",
        };
      }
    })(),
  ]);
  return navOutcome;
}

async function announceAgentDraft(input: {
  accountEmail: string;
  draftId: string;
  threadId?: string | null | undefined;
  messageId?: string | undefined;
  compose?: ReplyComposeKind;
  body?: string;
  path: string;
  id: string;
  at: number;
}): Promise<void> {
  const seedsReplyBox =
    Boolean(input.threadId) &&
    Boolean(input.compose) &&
    input.body !== undefined;
  await announceAgentCompose(
    {
      accountEmail: input.accountEmail,
      draftId: input.draftId,
      ...(input.threadId ? { threadId: input.threadId } : {}),
      ...(input.messageId ? { messageId: input.messageId } : {}),
      ...(seedsReplyBox ? { compose: input.compose, body: input.body } : {}),
      path: input.path,
    },
    { id: input.id, at: input.at },
  );
}

export async function showComposeInView(
  command: Record<string, unknown>,
  signal: Omit<AgentDraftSignal, "id" | "at">,
): Promise<void> {
  const at = Date.now();
  const existingId =
    typeof command._writeId === "string" && command._writeId
      ? command._writeId
      : createNavigationId(at);
  const commandWithId =
    command._writeId === existingId
      ? command
      : { ...command, _writeId: existingId };
  await Promise.all([
    withAuthorizedAgentNavigation(() =>
      writeAppStateForCurrentTab("navigate", commandWithId),
    ),
    announceAgentCompose(signal, { id: existingId, at }),
  ]);
}

async function requestTabField(): Promise<{ tabId?: string }> {
  const tab = await resolveCurrentRequestStateTab();
  return tab.tabId ? { tabId: tab.tabId } : {};
}

export async function announceAgentCompose(
  signal: Omit<AgentDraftSignal, "id" | "at">,
  meta?: { id?: string; at?: number },
): Promise<void> {
  const at = meta?.at ?? Date.now();
  const id = meta?.id ?? createNavigationId(at);
  try {
    await writeAppState(AGENT_DRAFT_SIGNAL_KEY, {
      ...signal,
      ...(await requestTabField()),
      id,
      at,
    });
  } catch {
    return;
  }
}

async function clearAgentDraftSignal(
  input: { accountEmail: string; draftId: string },
  meta: { id: string; at: number },
): Promise<void> {
  try {
    await writeAppState(AGENT_DRAFT_SIGNAL_KEY, {
      id: meta.id,
      at: meta.at,
      clearedAt: meta.at,
      accountEmail: input.accountEmail,
      discardedDraftId: input.draftId,
      ...(await requestTabField()),
    });
  } catch {
    return;
  }
}

export async function retireAgentDraftSignal(input: {
  accountEmail: string;
  draftId: string;
}): Promise<ShowDraftOutcome> {
  let stored: AgentDraftSignal | null;
  try {
    stored = readAgentDraftSignal(await readAppState(AGENT_DRAFT_SIGNAL_KEY));
  } catch (error) {
    return {
      shown: false,
      reason: `agent draft signal unreadable: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
  if (stored?.draftId === input.draftId) {
    const at = Date.now();
    await clearAgentDraftSignal(input, { id: createNavigationId(at), at });
  }
  return { shown: true };
}

export async function discardDraftInCompose(input: {
  accountEmail: string;
  draftId: string;
}): Promise<ShowDraftOutcome> {
  const at = Date.now();
  const id = createNavigationId(at);
  const [, outcome] = await Promise.all([
    clearAgentDraftSignal(input, { id, at }),
    (async (): Promise<ShowDraftOutcome> => {
      try {
        await withAuthorizedAgentNavigation(() =>
          writeAppStateForCurrentTab("navigate", {
            path: "/home",
            accountEmail: input.accountEmail,
            discardDraftId: input.draftId,
            _writeId: id,
          }),
        );
        return { shown: true };
      } catch (error) {
        return {
          shown: false,
          reason:
            error instanceof Error ? error.message : "navigation write failed",
        };
      }
    })(),
  ]);
  return outcome;
}
