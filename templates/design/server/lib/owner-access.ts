import { fail } from "@agent-native/core/action";
import { runAsAnStudioServiceAccount } from "@agent-native/core/server";
import {
  getRequestContext,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";

import { isAnStudioEnabled } from "./an-studio.js";

export async function withOwnerBuilderAccess<T>(
  designId: string,
  fn: (caller: string | undefined) => Promise<T>,
  options: { minRole?: "editor" | "commenter" | "viewer" } = {},
): Promise<T> {
  if (!(await isAnStudioEnabled(designId))) return fn(getRequestUserEmail());
  await assertAccess(
    "design",
    designId,
    options.minRole ?? "editor",
    undefined,
    {
      skipResourceBody: true,
    },
  );
  const caller = getRequestUserEmail();
  const anUserId = getRequestContext()?.authUserId;
  if (!caller || !anUserId) fail("Not signed in", { statusCode: 401 });
  return runAsAnStudioServiceAccount(anUserId, () => fn(caller));
}
