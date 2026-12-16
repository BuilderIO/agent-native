import { createContext, lazy } from "react";

export const ComposeBotContext = createContext<{
  accountEmail: string;
  threadId: string | null;
} | null>(null);

export const ComposeBotMention = lazy(() => import("./ComposeBotMention"));
