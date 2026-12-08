import { fail } from "@agent-native/core/action";
import {
  AnStudioAccountError,
  getAnStudioKey,
} from "@agent-native/core/server";
import {
  getRequestContext,
  getRequestUserEmail,
  runWithRequestContext,
} from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";

import { getAnStudioOwner, markAnStudioOwnerExisting } from "./an-studio.js";

/**
 * Runs `fn` with the design owner's Studio key so every collaborator's Fusion
 * calls land in the owner's Builder space and bill the owner.
 */
export async function withOwnerBuilderAccess<T>(
  designId: string,
  fn: (caller: string | undefined) => Promise<T>,
  options: { minRole?: "editor" | "commenter" | "viewer" } = {},
): Promise<T> {
  const owner = await getAnStudioOwner(designId);
  if (!owner) return fn(getRequestUserEmail());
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
  if (!caller) fail("Not signed in", { statusCode: 401 });
  let studio: Awaited<ReturnType<typeof getAnStudioKey>>;
  try {
    studio = await getAnStudioKey(owner);
  } catch (error) {
    if (!(error instanceof AnStudioAccountError)) throw error;
    if (error.code === "account_exists") {
      await markAnStudioOwnerExisting(owner.email);
      return fn(caller);
    }
    fail(error.message, { statusCode: 503, errorCode: error.code });
  }
  return runWithRequestContext(
    { ...getRequestContext(), anStudio: { owner, ...studio } },
    () => fn(caller),
  );
}
