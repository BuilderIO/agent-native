import type { H3Event } from "h3";

import { returnFailedWorkspaceProviderOAuthToApp } from "../lib/gmail-link-error.js";

export default async (event: H3Event, next: () => unknown) => {
  let original: unknown;
  const result = await returnFailedWorkspaceProviderOAuthToApp(
    event,
    async () => {
      original = await next();
      return original;
    },
  );
  if (
    result instanceof Response &&
    original instanceof Response &&
    result !== original
  ) {
    for (const cookie of original.headers.getSetCookie()) {
      result.headers.append("set-cookie", cookie);
    }
  }
  return result;
};
