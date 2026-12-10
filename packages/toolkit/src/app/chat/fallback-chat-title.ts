import { stripAgentChatContextFromMessage } from "@agent-native/core/shared";

const APP_TAG = /@\[([^\]|]+)\|app:[^\]]*\]/g;

/**
 * The message a chat title is written from: app tags (`@[Name|app:<id>]`)
 * come out, and a message that is only app tags becomes the app names.
 * Other mentions are left as they are.
 */
export function chatTitleSourceText(message: string): string {
  const names: string[] = [];
  const text = message
    .replace(APP_TAG, (_tag, name: string) => {
      if (!names.includes(name)) names.push(name);
      return " ";
    })
    .replace(/[ \t]+/g, " ")
    .trim();
  return text || names.join(", ");
}

export function fallbackChatTitle(message: string): string {
  const title = stripAgentChatContextFromMessage(message)
    .replace(/@\[([^\]|]+)\|[^\]]*\]/g, "@$1")
    .replace(/\s+/g, " ")
    .trim();
  const characters = Array.from(title);
  return characters.length > 80
    ? `${characters.slice(0, 79).join("").trimEnd()}…`
    : title;
}
