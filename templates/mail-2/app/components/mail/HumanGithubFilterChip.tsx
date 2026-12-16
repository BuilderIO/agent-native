import {
  useAgentKitControl,
  useAgentThread,
} from "@agent-native/toolkit/app/agentkit/react/context";

import { isHumanGithubMailQuestion } from "../../../shared/mail-filter-proposal";

const label = "Make a filter for human GitHub emails";
const prompt = "Make me a filter for GitHub emails written by people, not bots";

export function HumanGithubFilterChip({ threadId }: { threadId: string }) {
  const thread = useAgentThread(threadId);
  const control = useAgentKitControl(threadId);
  const lastUserIndex =
    thread.messages.length -
    1 -
    [...thread.messages]
      .reverse()
      .findIndex((message) => message.role === "user");
  const user = thread.messages[lastUserIndex];
  const question =
    user?.parts
      .map((part) => (part.type === "text" ? part.text : ""))
      .join(" ") ?? "";
  const answer = thread.messages
    .slice(lastUserIndex + 1)
    .reverse()
    .find((message) => message.role === "assistant");
  const existing =
    thread.suggestionsUserMessageId === user?.id &&
    thread.suggestions.some((suggestion) => suggestion.label === label);
  if (
    !isHumanGithubMailQuestion(question) ||
    answer?.status !== "complete" ||
    existing
  )
    return null;
  return (
    <div className="px-3 pb-2">
      <button
        type="button"
        className="max-w-full rounded-md bg-muted px-3 py-2 text-left text-sm whitespace-normal hover:bg-accent max-[1199px]:min-h-11"
        onClick={() => void control.send(prompt)}
      >
        {label}
      </button>
    </div>
  );
}
