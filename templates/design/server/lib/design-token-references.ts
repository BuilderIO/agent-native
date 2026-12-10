import { and, eq, like } from "drizzle-orm";

import { getDb, schema } from "../db/index.js";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function findTokenReferences(
  designId: string,
  cssVar: string,
): Promise<{ id: string; filename: string }[]> {
  const rows = await getDb()
    .select({
      id: schema.designFiles.id,
      filename: schema.designFiles.filename,
      content: schema.designFiles.content,
    })
    .from(schema.designFiles)
    .where(
      and(
        eq(schema.designFiles.designId, designId),
        like(schema.designFiles.content, `%${cssVar}%`),
      ),
    );
  const exact = new RegExp(`${escapeRegExp(cssVar)}(?![\\w-])`);
  return rows
    .filter((row) => exact.test(row.content))
    .map(({ id, filename }) => ({ id, filename }));
}
