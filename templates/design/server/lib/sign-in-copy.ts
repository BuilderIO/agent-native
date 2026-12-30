import type { AuthDestinationCopy } from "@agent-native/core/shared/auth-page-types";

const VIEW_DESIGN_COPY: Record<string, AuthDestinationCopy> = {
  "en-US": {
    title: "View this design",
    subtitle: "Sign in or create an account to continue.",
  },
};

const DESIGN_LINK_PATH = /^\/(?:design|present|visual-edit|share)\/[^/?#]/;

/**
 * Sign-in copy for a visitor who followed a link to a design. An `intent` comes
 * from someone already looking at the design who chose Save or Share.
 */
export function signInCopyForDesignLink(
  path: string,
): Record<string, AuthDestinationCopy> | undefined {
  if (!DESIGN_LINK_PATH.test(path)) return undefined;
  const { searchParams } = new URL(path, "https://agent-native.local");
  return searchParams.has("intent") ? undefined : VIEW_DESIGN_COPY;
}
