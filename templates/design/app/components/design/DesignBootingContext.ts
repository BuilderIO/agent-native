import { createContext, useContext } from "react";

export const DesignBootingContext = createContext(false);

export function useDesignBooting(): boolean {
  return useContext(DesignBootingContext);
}
