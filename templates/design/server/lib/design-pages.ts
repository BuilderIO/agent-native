import { asc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";

import { getDb, schema } from "../db/index.js";

export interface DesignPageRow {
  id: string;
  name: string;
  position: number;
}

export const DEFAULT_PAGE_NAME = "Page 1";

export async function readDesignPages(
  designId: string,
): Promise<DesignPageRow[]> {
  return getDb()
    .select({
      id: schema.designPages.id,
      name: schema.designPages.name,
      position: schema.designPages.position,
    })
    .from(schema.designPages)
    .where(eq(schema.designPages.designId, designId))
    .orderBy(asc(schema.designPages.position), asc(schema.designPages.id));
}

export async function ensureDesignPages(
  designId: string,
): Promise<DesignPageRow[]> {
  const read = () => readDesignPages(designId);
  const existing = await read();
  if (existing.length > 0) return existing;
  const now = new Date().toISOString();
  await getDb().insert(schema.designPages).values({
    id: nanoid(),
    designId,
    name: DEFAULT_PAGE_NAME,
    position: 0,
    createdAt: now,
    updatedAt: now,
  });
  return read();
}

export function currentDesignPage(
  pages: readonly DesignPageRow[],
  requestedId: string | undefined,
): DesignPageRow | undefined {
  for (const page of pages) if (page.id === requestedId) return page;
  for (const page of pages) return page;
  return undefined;
}

export function effectivePageId(
  pageId: string | null | undefined,
  pages: readonly DesignPageRow[],
): string {
  if (pageId && pages.some((page) => page.id === pageId)) return pageId;
  for (const page of pages) return page.id;
  return "";
}
