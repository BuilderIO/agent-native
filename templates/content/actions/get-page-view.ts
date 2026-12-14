import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  fitPageView,
  pageViewWithMediaLinks,
} from "../server/lib/page-view.js";
import { pageViewSchema } from "../shared/page-view.js";
import { isSoftDeletedDatabaseDocument } from "./_database-utils.js";
import { resolveDocumentAccess } from "./_document-access.js";

// The read create-document's view in a chat makes when the host kept the
// page from it. It reads what that view draws and nothing more: no view is
// recorded and no linked source is refreshed. It is listed for the view
// alone, so a host that checks its tool list lets the view call it.
export default defineAction({
  description:
    "Read a page the way the page view in a chat draws it: its id, title, icon and Markdown body, cut to what one view answer holds, with expiring links to its private images. Records nothing. Agents read pages with get-document.",
  schema: z.object({
    id: z.string().min(1).describe("The page's stable ID."),
  }),
  outputSchema: pageViewSchema,
  http: false,
  readOnly: true,
  agentTool: false,
  mcpTool: true,
  mcpApp: { visibility: ["app"] },
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async ({ id }) => {
    const access = await resolveDocumentAccess(id);
    if (
      !access ||
      access.resource.trashedAt ||
      (await isSoftDeletedDatabaseDocument(id))
    ) {
      throw Object.assign(new Error(`Document "${id}" not found`), {
        statusCode: 404,
      });
    }
    const doc = access.resource;
    return fitPageView(
      await pageViewWithMediaLinks({
        id: doc.id,
        title: doc.title,
        icon: doc.icon,
        content: doc.content ?? "",
      }),
    );
  },
});
