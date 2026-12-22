import { useMemo, useSyncExternalStore } from "react";
import { z } from "zod";

import type { MentionableBot } from "./bot-mentions.js";

const ROSTER_ATTRIBUTE = "data-agent-native-assistants";
const SUBMIT_RESULT = "agentNative.chatSubmitResult";
const rosterSchema = z
  .array(
    z.object({
      handle: z.string().regex(/^[a-z0-9_-]{1,80}$/),
      name: z.string().min(1).max(120),
    }),
  )
  .max(12);
const emptyRoster: readonly MentionableBot[] = [];

const readRosterAttribute = () =>
  typeof document === "undefined"
    ? null
    : document.documentElement.getAttribute(ROSTER_ATTRIBUTE);

function subscribeRoster(changed: () => void) {
  const observer = new MutationObserver(changed);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [ROSTER_ATTRIBUTE],
  });
  return () => observer.disconnect();
}

function parseRoster(raw: string | null): readonly MentionableBot[] {
  if (!raw) return emptyRoster;
  try {
    return rosterSchema.parse(JSON.parse(raw));
  } catch {
    return emptyRoster;
  }
}

export function useDesktopAssistantMentions(): readonly MentionableBot[] {
  const raw = useSyncExternalStore(
    subscribeRoster,
    readRosterAttribute,
    () => null,
  );
  return useMemo(() => parseRoster(raw), [raw]);
}

export interface DesktopAssistantMention {
  readonly handle: string;
  readonly source: { readonly conversationId: string; readonly label: string };
  readonly deliveryId: string;
  readonly message: string;
  readonly context?: string;
}

export function submitDesktopAssistantMention({
  handle,
  source,
  deliveryId,
  message,
  context,
}: DesktopAssistantMention): Promise<boolean> {
  if (
    !parseRoster(readRosterAttribute()).some((bot) => bot.handle === handle)
  ) {
    return Promise.resolve(false);
  }

  const submitMessageId = crypto.randomUUID();
  return new Promise((resolve) => {
    const finish = (delivered: boolean) => {
      window.clearTimeout(timer);
      window.removeEventListener(SUBMIT_RESULT, receive);
      resolve(delivered);
    };
    const receive = (event: Event) => {
      const { detail } = event as CustomEvent<
        { submitMessageId?: string; delivered?: boolean } | undefined
      >;
      if (detail?.submitMessageId === submitMessageId)
        finish(detail.delivered === true);
    };
    const timer = window.setTimeout(() => finish(false), 12_000);
    window.addEventListener(SUBMIT_RESULT, receive);
    window.postMessage(
      {
        type: "agentNative.submitChat",
        data: {
          message,
          context,
          submitMessageId,
          assistantMention: { handle, source, deliveryId },
        },
      },
      window.location.origin,
    );
  });
}
