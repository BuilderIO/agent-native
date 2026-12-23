import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { getFigUploadResult } from "../server/lib/fig-upload-results.js";

export default defineAction({
  description:
    "Read the completed result of a .fig upload for the requesting editor and design.",
  schema: z.object({
    designId: z.string().min(1),
    uploadId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  }),
  outputSchema: z.object({
    designId: z.string(),
    uploadId: z.string(),
    result: z.record(z.string(), z.unknown()).nullable(),
  }),
  readOnly: true,
  agentTool: false,
  mcpTool: false,
  run: async ({ designId, uploadId }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail)
      fail("Sign in to read an upload result.", {
        errorCode: "unauthorized",
        statusCode: 401,
      });
    await assertAccess("design", designId, "editor");
    return {
      designId,
      uploadId,
      result: await getFigUploadResult({ designId, ownerEmail, uploadId }),
    };
  },
});
