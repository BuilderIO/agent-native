import { fail } from "@agent-native/core/action";
import { registerOffboardPrepareHook } from "@agent-native/core/org";
import {
  AnStudioAccountError,
  getAnStudioKey,
  isAnStudioFlagEnabled,
  removeAnStudioMember,
} from "@agent-native/core/server";
import { eq } from "drizzle-orm";

import { getDb, schema } from "../db/index.js";
import { markAnStudioOwnerNew } from "../lib/an-studio.js";

export default function registerAnStudioOffboardPlugin() {
  registerOffboardPrepareHook(async ({ email, transferTo, orgId }) => {
    const ownsStudioApp = await getDb()
      .select({ id: schema.anStudioApps.designId })
      .from(schema.anStudioApps)
      .where(eq(schema.anStudioApps.ownerEmail, email))
      .limit(1);
    if (ownsStudioApp.length > 0) {
      const successor = { email: transferTo, orgId };
      if (!(await isAnStudioFlagEnabled({ userEmail: transferTo, orgId }))) {
        fail("The new owner can't use AN Studio apps.", { statusCode: 409 });
      }
      try {
        await getAnStudioKey(successor);
      } catch (error) {
        if (!(error instanceof AnStudioAccountError)) throw error;
        fail("The new owner can't use AN Studio apps.", {
          statusCode: 409,
          errorCode: error.code,
        });
      }
      await markAnStudioOwnerNew(transferTo);
    }
    await removeAnStudioMember({ email, orgId });
  });
}
