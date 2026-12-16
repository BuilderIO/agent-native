import type { SharedConversationResult } from "../../shared/shared-conversation.js";
import { ensureMail2Database } from "./mail2-database.js";
import { readStoredSharedConversation } from "./shared-conversations.js";

export async function loadSharedConversationPage(
  token: string,
): Promise<SharedConversationResult> {
  await ensureMail2Database();
  return readStoredSharedConversation(token);
}
