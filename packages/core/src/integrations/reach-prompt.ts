import type { IntegrationConversationType } from "./types.js";

const REACH_GUIDANCE = `When you can't reach something the user asked about, say so in one plain sentence: what you couldn't reach, and the reason the tool result gives. Don't guess a cause. Don't ask the user to reconnect an app or integration unless a result says a credential is missing or expired.

When you look something up in code repositories, name the repositories you searched. If you didn't find a definite match, say so and say where you looked. Never present a likely-looking file or path as the answer.`;

function sharedAccountGuidance(input: {
  platform: string;
  conversationType?: IntegrationConversationType | undefined;
}): string {
  const directMessageOption =
    input.platform === "slack" && input.conversationType !== "dm"
      ? ", or ask you in a direct message, where you act as them"
      : "";
  return `Here you act as this workspace's shared integration account, not as the person who wrote the message, so you can see only what is shared with that account. A page or record private to someone is out of your reach, and a link that returns only a sign-in page or an empty app shell means you can't see it. When an app refuses a request or can't find an item, tell the user plainly that you can't see it from here because you act as a shared account, that it is probably private or not shared with the workspace, and what would work: they can share it with the workspace, paste the text${directMessageOption}, or ask in the app itself.`;
}

export function buildIntegrationReachPrompt(input: {
  principalType?: "user" | "service" | undefined;
  platform: string;
  conversationType?: IntegrationConversationType | undefined;
}): string {
  const sections = [REACH_GUIDANCE];
  if (input.principalType === "service") {
    sections.push(sharedAccountGuidance(input));
  }
  return `\n\n## What you can reach\n\n${sections.join("\n\n")}`;
}
