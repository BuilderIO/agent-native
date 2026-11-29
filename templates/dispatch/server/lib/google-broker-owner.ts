import { fail } from "@agent-native/core/action";
import { getDbExec } from "@agent-native/core/db";
import { getRequestContext } from "@agent-native/core/server/request-context";
import { createGoogleBrokerAdmission } from "@agent-native/dispatch/server";

export const googleBrokerAdmission = createGoogleBrokerAdmission((query) =>
  getDbExec().execute(query),
);

export async function getGoogleBrokerOwnerId(email: string | undefined) {
  if (!email || getRequestContext()?.a2aIdentityAssurance) {
    fail("A signed-in Dispatch user is required.", {
      statusCode: 401,
      errorCode: "user_required",
    });
  }
  const { rows } = await getDbExec().execute({
    sql: 'SELECT id FROM "user" WHERE email = ? AND email_verified = TRUE LIMIT 1',
    args: [email.trim().toLowerCase()],
  });
  const ownerId = rows[0]?.id;
  if (typeof ownerId !== "string") {
    fail("A verified Dispatch user is required.", {
      statusCode: 403,
      errorCode: "verified_user_required",
    });
  }
  return ownerId;
}
