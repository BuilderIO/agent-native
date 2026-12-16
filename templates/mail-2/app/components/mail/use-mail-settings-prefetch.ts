import { useEffect } from "react";

import { preloadMailSettingsPanel } from "./mail-settings-prefetch";

export function useMailSettingsPrefetch() {
  useEffect(() => {
    const preload = () => {
      void preloadMailSettingsPanel();
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(preload, { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(preload, 1500);
    return () => window.clearTimeout(id);
  }, []);
}
