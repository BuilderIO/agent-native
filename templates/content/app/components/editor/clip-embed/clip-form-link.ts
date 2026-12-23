import { createContext, useContext } from "react";

export const ClipFormLinkContext = createContext<string | null>(null);

export function useClipFormLink(): string | null {
  return useContext(ClipFormLinkContext);
}
