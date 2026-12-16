import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { listBookingPages } from "../server/lib/booking-pages.js";
import { bookingPageSchema } from "../shared/booking-pages.js";

const outputSchema = z.object({
  bookingPages: z.array(bookingPageSchema),
});

export default defineAction({
  description:
    "List the signed-in user's saved recurring booking pages, ordered by most recently used.",
  schema: z.object({}),
  outputSchema,
  http: { method: "GET" },
  readOnly: true,
  agentTool: true,
  mcpTool: false,
  persistInBrowser: false,
  run: async () => {
    const viewerEmail = getRequestUserEmail();
    if (!viewerEmail) {
      fail("Sign in to view booking pages.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    return { bookingPages: await listBookingPages(viewerEmail) };
  },
});
