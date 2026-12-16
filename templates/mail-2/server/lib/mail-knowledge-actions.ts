import { fail } from "@agent-native/core/action";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server";

export function knowledgeScope() {
  const owner = getRequestUserEmail();
  if (!owner)
    fail("Sign in to use the knowledge library.", {
      errorCode: "unauthenticated",
      statusCode: 401,
    });
  return { owner, org: getRequestOrgId() ?? null };
}
export async function withKnowledgeErrors<T>(
  run: () => Promise<T>,
): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error && typeof error === "object" && "errorCode" in error) throw error;
    fail(
      error instanceof Error
        ? error.message
        : "Could not update the knowledge library.",
      { errorCode: "knowledge-failed", statusCode: 400 },
    );
  }
}
