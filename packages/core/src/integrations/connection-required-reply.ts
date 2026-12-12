import type { AgentChatEvent } from "../agent/types.js";

type ConnectionRequired = Extract<
  AgentChatEvent,
  { type: "connection_required" }
>;

/**
 * Labels and provider ids come from provider adapters and A2A peers. Only a
 * plain name is echoed into the reply; anything else is left unnamed.
 */
const PLAIN_NAME = /^[A-Za-z0-9][\w .&+:-]{0,63}$/;

function connectionName(event: ConnectionRequired): string | null {
  for (const candidate of [event.source?.label, event.provider]) {
    const name = typeof candidate === "string" ? candidate.trim() : "";
    if (name && PLAIN_NAME.test(name)) return name;
  }
  return null;
}

/**
 * The reply for a messaging run that stopped on a connection request. In the
 * app's own chat that stop renders a connect card, but a messaging platform
 * shows only text, so the person saw an empty answer. A shared integration
 * account can't connect anything from a chat, so its reply names who can.
 */
export function integrationConnectionRequiredReply(input: {
  event: ConnectionRequired;
  principalType: "user" | "service";
}): string {
  const name = connectionName(input.event);
  const shared = input.principalType === "service";
  switch (input.event.reason) {
    case "grant":
      return (
        `I couldn't finish this: ${name ?? "the app it needs"} is connected in this workspace, ` +
        "but I haven't been given access to it here. " +
        "A workspace admin can grant that access in Dispatch, then ask me again."
      );
    case "reauthorize": {
      const connection = name
        ? `${name} connection`
        : "connection to the app it needs";
      return shared
        ? `I couldn't finish this: the workspace's ${connection} needs to be reconnected. ` +
            "A workspace admin can reconnect it in Dispatch, then ask me again."
        : `I couldn't finish this: your ${connection} needs to be reconnected. ` +
            "Open the thread in Dispatch to reconnect it, then ask me again.";
    }
    case "admin_required":
      return (
        `I couldn't finish this: it needs ${name ?? "an app"}, and only a workspace admin can connect it. ` +
        "Ask one to connect it in Dispatch, then ask me again."
      );
    case "connect":
    default:
      return shared
        ? `I couldn't finish this: it needs ${name ?? "an app"}, which isn't connected for the shared workspace account I use here. ` +
            "A workspace admin can connect it in Dispatch, then ask me again."
        : `I couldn't finish this: it needs ${name ?? "an app"}, which isn't connected for you yet. ` +
            "Open the thread in Dispatch to connect it, then ask me again.";
  }
}
