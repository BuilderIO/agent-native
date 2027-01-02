import { registerAuthPublicPaths } from "@agent-native/core/server";
import { createToolkitAuthPlugin } from "@agent-native/toolkit/app/auth/server";

import { DESIGN_AGENT_CONTEXT_ENDPOINT } from "../../shared/agent-readable.js";
import {
  clearBuilderIdentitySession,
  getBuilderIdentitySession,
  isBuilderIdentityEnabled,
} from "../lib/builder-identity.js";
import { signInCopyForDesignLink } from "../lib/sign-in-copy.js";

registerAuthPublicPaths(["/api/session-replay-storyboard"]);

export default createToolkitAuthPlugin({
  // Hosted inside Builder: Builder vouches for its own users (no Design-side
  // accounts for them). It is additive: a request without the signed identity
  // cookie resolves through Design's normal sessions and sign-in, so enabling
  // it on a shared deployment cannot lock anyone else out. See
  // server/lib/builder-identity.ts.
  ...(isBuilderIdentityEnabled()
    ? {
        getAdditionalSession: getBuilderIdentitySession,
        // It reads only the signed identity cookie, so pages that take no
        // other credential, such as an MCP approval review, can use it too.
        getAdditionalBrowserSession: getBuilderIdentitySession,
        clearAdditionalSession: clearBuilderIdentitySession,
        trustCustomEmailVerification: true,
      }
    : {}),
  workspaceAppAudience: "internal",
  workspaceAppPublicPaths: ["/", "/visual-edit", "/design", "/present"],
  marketing: {
    appName: "Design",
    learnMoreUrl:
      "https://agent-native.com/apps/design?utm_source=app&utm_medium=product&utm_content=onboarding-learn-more",
    tagline:
      "Design and prototype by describing what you want. The AI agent turns your ideas into interactive, fully responsive designs in seconds.",
    features: [
      "Create polished prototypes just by describing them",
      "Export your work or share it with a link",
    ],
  },
  signInDestinationCopy: signInCopyForDesignLink,
  publicPaths: [
    "/api/builder-identity/exchange",
    "/api/design-handoff",
    "/api/canvas-image",
    // Agent-readable context link: fetched with no session cookie, so the
    // gate must not 401 before the handler verifies its scoped token.
    DESIGN_AGENT_CONTEXT_ENDPOINT,
    "/__manifest",
    "/_agent-native/actions/get-design",
    "/_agent-native/actions/list-design-native-assets",
    "/_agent-native/actions/list-review-comments",
  ],
});
