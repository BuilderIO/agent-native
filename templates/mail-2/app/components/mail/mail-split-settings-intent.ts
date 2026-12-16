import { createContext } from "react";

/**
 * Where the split settings editor opens. The inbox header's Add Split button
 * lands on the Split Inbox Library; the settings gear lands on the split list.
 */
export const MailSplitSettingsIntentContext = createContext<{
  openLibrary: boolean;
  onSaveComplete?: () => void;
}>({ openLibrary: false });
