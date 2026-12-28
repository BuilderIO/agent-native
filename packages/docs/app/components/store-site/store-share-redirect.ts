import { withSsrHtmlContentType } from "@agent-native/core/shared";
import { redirect } from "react-router";

import { storeSharePath } from "./store-pages";
import { STORE_SITE_ENABLED } from "./store-site-flag";

/** Sends an old address for a mod or the Mods list to its page. */
export function redirectStoreShare(request: Request) {
  if (!STORE_SITE_ENABLED) return;
  const target = storeSharePath(new URL(request.url));
  if (target)
    return withSsrHtmlContentType(redirect(target, 301), { varyByQuery: true });
}
