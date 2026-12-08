import type { DispatchExtensionConfig } from "@agent-native/dispatch/components";
import type { ReactNode } from "react";

export const dispatchExtensions: DispatchExtensionConfig = {
  navItems: [],
  utilityLinks: [],
  queryKeys: [],
};

/** Rendered over the signed-in shell, for an app's own start-up screen. */
export const dispatchOverlay: ReactNode = null;
