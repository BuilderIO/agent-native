import { createToolkitAuthPlugin } from "@agent-native/toolkit/app/auth/server";

import { authTouchTargetStyles } from "../lib/auth-touch-targets";

export default createToolkitAuthPlugin({
  authHeadHtml: authTouchTargetStyles,
  workspaceAppPublicPaths: ["/"],
  // Gmail Pub/Sub pushes hit this route from Google's servers, not from a
  // signed-in browser session. The handler verifies the OIDC token itself, so
  // the session guard must let the request through.
  // /shared and /api/shared-mail are the link-share page and its snapshot read,
  // which anyone holding the link opens without signing in.
  publicPaths: [
    "/api/gmail/push",
    "/shared",
    "/api/shared-mail",
    "/book",
    "/api/booking",
  ],
});
