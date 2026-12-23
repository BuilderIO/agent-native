import { createContext, useContext } from "react";

export const ScreenSelectedContext = createContext(true);

export function useScreenSelected(): boolean {
  return useContext(ScreenSelectedContext);
}
