import { and, asc, eq, sql } from "drizzle-orm";

import type { getDb } from "../db/index.js";
import * as schema from "../db/schema.js";

type DesignFileOrderSchema = Pick<
  typeof schema,
  "designFiles" | "designScreenRestoreClaims"
>;

export function designFileOrder(tables: DesignFileOrderSchema) {
  return [
    asc(tables.designFiles.createdAt),
    asc(
      sql`coalesce(${tables.designScreenRestoreClaims.snapshot}::jsonb ->> 'fileOrderKey', ${tables.designScreenRestoreClaims.sourceFileId}, ${tables.designFiles.id})`,
    ),
  ] as const;
}

type DesignFileOrderDb = Pick<ReturnType<typeof getDb>, "select">;

export function readDesignFilesInEditorOrder(
  db: DesignFileOrderDb,
  designId: string,
) {
  return db
    .select({
      id: schema.designFiles.id,
      filename: schema.designFiles.filename,
      fileType: schema.designFiles.fileType,
      pageId: schema.designFiles.pageId,
      content: schema.designFiles.content,
    })
    .from(schema.designFiles)
    .leftJoin(
      schema.designScreenRestoreClaims,
      and(
        eq(
          schema.designScreenRestoreClaims.designId,
          schema.designFiles.designId,
        ),
        eq(
          schema.designScreenRestoreClaims.restoredFileId,
          schema.designFiles.id,
        ),
      ),
    )
    .where(eq(schema.designFiles.designId, designId))
    .orderBy(...designFileOrder(schema));
}
