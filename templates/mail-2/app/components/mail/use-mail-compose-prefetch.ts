import { useEffect } from "react";

import { preloadMailComposeRegion } from "./MailDeferredComposeRegion";

export function useMailComposePrefetch(inboxReady: boolean) {
  useEffect(() => {
    if (!inboxReady) return;
    void preloadMailComposeRegion().catch(() => {});
  }, [inboxReady]);
}
