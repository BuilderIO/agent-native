import { and, eq, inArray, isNull, sql } from "drizzle-orm";

import { accessibleDocumentIds } from "../../actions/_document-access.js";
import { softDeletedDatabaseDocumentExclusions } from "../../actions/_document-discovery-query.js";
import { withoutMarkdownExtension } from "../../shared/import/paths.js";
import type { ImportedPage } from "../../shared/import/types.js";
import {
  type ExistingWikiPage,
  frontmatterAliases,
  wikiNameKey,
} from "../../shared/import/wiki-links.js";
import { getDb, schema } from "../db/index.js";

type Database = ReturnType<typeof getDb>;

const AT_ONCE = 300;

export async function existingWikiPages(
  db: Database,
  spaceId: string | null,
  keys: ReadonlySet<string>,
): Promise<Map<string, ExistingWikiPage[]>> {
  const found = new Map<string, ExistingWikiPage[]>();
  if (!spaceId || keys.size === 0) return found;
  const documents = schema.documents;
  const names = schema.pageNames;
  const candidates = new Map<string, { title: string; keys: Set<string> }>();
  const add = (id: string, title: string, key: string) => {
    const candidate = candidates.get(id) ?? { title, keys: new Set() };
    candidate.keys.add(key);
    candidates.set(id, candidate);
  };
  const wanted = [...keys];
  for (let at = 0; at < wanted.length; at += AT_ONCE) {
    const batch = wanted.slice(at, at + AT_ONCE);
    const titleForms = [
      ...new Set(batch.flatMap((key) => [key, key.normalize("NFD")])),
    ];
    // guard:allow-unscoped — ids and titles in the import's space only; accessibleDocumentIds below keeps the pages the caller can open.
    const titled = await db
      .select({ id: documents.id, title: documents.title })
      .from(documents)
      .where(
        and(
          eq(documents.spaceId, spaceId),
          isNull(documents.trashedAt),
          inArray(sql`lower(${documents.title})`, titleForms),
          ...softDeletedDatabaseDocumentExclusions(documents.id),
        ),
      );
    for (const row of titled) {
      const key = wikiNameKey(row.title);
      if (keys.has(key)) add(row.id, row.title, key);
    }
    // guard:allow-unscoped — ids and titles in the import's space only; accessibleDocumentIds below keeps the pages the caller can open.
    const named = await db
      .select({
        id: documents.id,
        title: documents.title,
        key: names.nameKey,
      })
      .from(names)
      .innerJoin(documents, eq(documents.id, names.documentId))
      .where(
        and(
          inArray(names.nameKey, batch),
          eq(documents.spaceId, spaceId),
          isNull(documents.trashedAt),
          ...softDeletedDatabaseDocumentExclusions(documents.id),
        ),
      );
    for (const row of named) add(row.id, row.title, row.key);
  }

  const ids = [...candidates.keys()];
  const openable = new Set<string>();
  for (let at = 0; at < ids.length; at += AT_ONCE) {
    for (const id of await accessibleDocumentIds(ids.slice(at, at + AT_ONCE))) {
      openable.add(id);
    }
  }
  for (const [id, candidate] of candidates) {
    if (!openable.has(id)) continue;
    for (const key of candidate.keys) {
      const pages = found.get(key) ?? [];
      pages.push({ title: candidate.title, href: `/page/${id}` });
      found.set(key, pages);
    }
  }
  return found;
}

export function importedPageNames(
  documentId: string,
  sourcePath: string,
  page: Pick<ImportedPage, "frontmatter">,
): Array<typeof schema.pageNames.$inferInsert> {
  const fileName = withoutMarkdownExtension(
    sourcePath.slice(sourcePath.lastIndexOf("/") + 1),
  );
  const rows = new Map<string, typeof schema.pageNames.$inferInsert>();
  const add = (name: string, kind: "file" | "alias") => {
    const nameKey = wikiNameKey(name);
    if (nameKey && !rows.has(nameKey)) {
      rows.set(nameKey, { documentId, nameKey, name: name.trim(), kind });
    }
  };
  add(fileName, "file");
  for (const alias of frontmatterAliases(page.frontmatter.unmapped)) {
    add(alias, "alias");
  }
  return [...rows.values()];
}

export function givenPageNames(
  documentId: string,
  names: readonly string[],
): Array<typeof schema.pageNames.$inferInsert> {
  const rows = new Map<string, typeof schema.pageNames.$inferInsert>();
  for (const name of names) {
    const nameKey = wikiNameKey(name);
    if (nameKey && !rows.has(nameKey)) {
      rows.set(nameKey, {
        documentId,
        nameKey,
        name: name.trim(),
        kind: "alias",
      });
    }
  }
  return [...rows.values()];
}
