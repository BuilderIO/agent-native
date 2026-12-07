import { defineAction, fail } from "@agent-native/core/action";
import { resolveAccess } from "@agent-native/core/sharing";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  rootCssVariableSources,
  rootVariableSourcesSchema,
} from "../server/lib/root-css-variable-source.js";
import { readLiveSourceFile } from "../server/source-workspace.js";
import { isBoardFile } from "../shared/board-file.js";
import {
  designScreenSourceTypeFromData,
  designSourceTypeFromData,
} from "../shared/source-mode.js";

export default defineAction({
  description:
    "Inspect authored :root declarations for a literal CSS custom property in one inline HTML screen. Returns up to 32 declarations in source order, enclosing media queries, and zero-based, end-exclusive UTF-16 offsets in the live file revision. Use the browser for computed values. Linked stylesheets are never fetched.",
  schema: z.object({
    designId: z.string().min(1),
    fileId: z.string().min(1),
    property: z
      .string()
      .max(128)
      .regex(/^--[a-zA-Z0-9_-]+$/),
  }),
  outputSchema: z.object({
    ...rootVariableSourcesSchema.shape,
    fileId: z.string(),
    versionHash: z.string(),
    property: z.string(),
  }),
  readOnly: true,
  mcpTool: "search",
  http: { method: "GET" },
  run: async ({ designId, fileId, property }) => {
    const access = await resolveAccess("design", designId);
    if (!access)
      fail("Design not found.", { statusCode: 404, errorCode: "not_found" });
    let data: unknown = access.resource.data;
    if (typeof data === "string") {
      try {
        data = JSON.parse(data);
      } catch {
        fail("Design source metadata is unreadable.", {
          statusCode: 422,
          errorCode: "invalid_design_source",
        });
      }
    }
    if (!data || typeof data !== "object" || Array.isArray(data))
      fail("Design source metadata is unreadable.", {
        statusCode: 422,
        errorCode: "invalid_design_source",
      });
    if (
      ("boardFileId" in data && data.boardFileId === fileId) ||
      designSourceTypeFromData(data) !== "inline" ||
      (designScreenSourceTypeFromData(
        data as Record<string, unknown>,
        fileId,
      ) ?? "inline") !== "inline"
    )
      fail("This read requires an inline HTML screen.", {
        statusCode: 422,
        errorCode: "unsupported_css_source",
      });
    const rows = await getDb()
      .select({
        id: schema.designFiles.id,
        designId: schema.designFiles.designId,
        filename: schema.designFiles.filename,
        fileType: schema.designFiles.fileType,
        content: schema.designFiles.content,
        createdAt: schema.designFiles.createdAt,
        updatedAt: schema.designFiles.updatedAt,
      })
      .from(schema.designFiles)
      .where(
        and(
          eq(schema.designFiles.id, fileId),
          eq(schema.designFiles.designId, designId),
        ),
      )
      .limit(1);
    const file = rows.pop();
    if (!file)
      fail("File not found.", { statusCode: 404, errorCode: "not_found" });
    if (file.fileType !== "html" || isBoardFile(file.filename))
      fail("This read requires an inline HTML screen.", {
        statusCode: 422,
        errorCode: "unsupported_css_source",
      });
    const live = await readLiveSourceFile(file);
    return {
      fileId,
      property,
      versionHash: live.versionHash,
      ...rootCssVariableSources(live.content, property),
    };
  },
});
