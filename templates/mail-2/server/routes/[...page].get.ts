import { createH3SSRHandler } from "@agent-native/core/server/ssr-handler";
import { defineEventHandler } from "h3";

import { rewriteAssetLikeMailPath } from "../lib/mail-asset-path-rewrite";

const ssr = createH3SSRHandler(
  () => import("virtual:react-router/server-build"),
);

export default defineEventHandler((event) => {
  const rewritten = rewriteAssetLikeMailPath(event.url.pathname);
  if (rewritten !== event.url.pathname) event.url.pathname = rewritten;
  return ssr(event);
});
