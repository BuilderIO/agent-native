import * as React from "react";

type PopupSize = "sm" | "md";

const PopupSizeContext = React.createContext<PopupSize | undefined>(undefined);

/**
 * Sets the row size of every menu and select popup beneath it that does not
 * pass its own `size`. Portals inherit it. Unset, popups stay at their default.
 *
 * @import import { PopupSizeProvider } from "@agent-native/toolkit/ui/base-ui/popup-size";
 */
export function PopupSizeProvider({
  size,
  children,
}: {
  size: PopupSize;
  children: React.ReactNode;
}) {
  return (
    <PopupSizeContext.Provider value={size}>
      {children}
    </PopupSizeContext.Provider>
  );
}

export function usePopupSize() {
  return React.useContext(PopupSizeContext);
}
