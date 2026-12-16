import { fail } from "@agent-native/core/action";
import { getRequestContext } from "@agent-native/core/server";

export function authorizeMailConnectorWrite(
  _input: unknown,
  ctx?: { caller?: string },
): void {
  if (ctx?.caller !== "mcp") return;

  const request = getRequestContext();
  if (
    !request?.userEmail ||
    !Number.isSafeInteger(request.mcpCredentialIssuedAtMs) ||
    request.verifiedServiceIdentity
  ) {
    fail("Sign in to the Mail connector to change your mailbox.", {
      errorCode: "unauthenticated",
      statusCode: 401,
    });
  }
}
