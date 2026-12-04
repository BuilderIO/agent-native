import { createContext, useContext } from "react";

export interface ChatPaneApp {
  id: string;
  name: string;
  icon?: string | undefined;
  color?: string | undefined;
}

/** The app open beside the chat on `/chat`, for copy that names it. */
export const ChatPaneAppContext = createContext<ChatPaneApp | null>(null);

export function useChatPaneApp(): ChatPaneApp | null {
  return useContext(ChatPaneAppContext);
}
