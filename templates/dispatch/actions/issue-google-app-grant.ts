import { defineAction, fail } from "@agent-native/core/action";
import { getUserLabEnabled } from "@agent-native/core/labs/server";
import { encryptSecretValue } from "@agent-native/core/secrets";
import { listGoogleAccountSummaries } from "@agent-native/core/workspace-connections";
import { GOOGLE_BROKER_LAB } from "@agent-native/dispatch/shared/labs";
import { z } from "zod";

import {
  getGoogleBrokerOwnerId,
  googleBrokerAdmission,
  googleBrokerDestinations,
  getGoogleBrokerAppRegistrations,
} from "../server/lib/google-broker-owner.js";

export default defineAction({
  description:
    "Grant one hosted app read-only access to a Google service on your Dispatch account.",
  schema: z.object({
    appId: z.enum(["mail", "calendar", "brain"]),
    accountId: z.string().min(1).max(320),
  }),
  outputSchema: z.object({ issued: z.boolean() }),
  uiOnly: true,
  mcpTool: false,
  persistInBrowser: false,
  async run({ appId, accountId }, ctx) {
    const email = ctx?.userEmail?.trim().toLowerCase();
    const userId = await getGoogleBrokerOwnerId(email);
    const destination = googleBrokerDestinations[appId];
    if (
      !email ||
      !(await getUserLabEnabled(email, GOOGLE_BROKER_LAB)) ||
      !getGoogleBrokerAppRegistrations().some((entry) => entry.appId === appId)
    ) {
      fail("Dispatch Google access is unavailable for this app.", {
        errorCode: "google_broker_unavailable",
        statusCode: 403,
      });
    }
    const accounts = await listGoogleAccountSummaries(email);
    const ready = accounts
      .find((account) => account.accountId === accountId)
      ?.services.some(
        (service) =>
          service.providerId === destination.provider &&
          service.state === "connected",
      );
    if (!ready) {
      fail("This Google account needs access to the requested service.", {
        errorCode: "google_broker_account_unavailable",
        statusCode: 403,
      });
    }
    return {
      issued: await googleBrokerAdmission.issue(
        { userId, accountId, appId, service: destination.service },
        encryptSecretValue,
      ),
    };
  },
});
