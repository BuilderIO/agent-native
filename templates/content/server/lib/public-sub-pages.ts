import {
  MAX_PUBLIC_FOLLOWERS,
  MAX_SHARE_FOLLOWERS,
  type ShareFollower,
} from "@agent-native/core/sharing";
import { and, eq, inArray, isNull } from "drizzle-orm";

import { softDeletedDatabaseDocumentExclusions } from "../../actions/_document-discovery-query.js";
import { getDb, schema } from "../db/index.js";

/** Parent ids per query, well under every driver's parameter limit. */
const PARENT_GROUP = 90;

type Visibility = "private" | "org" | "public";

async function subPageIds(
  page: { id: string; ownerEmail: string },
  options: {
    includeRemoved: boolean;
    keep: (visibility: Visibility) => boolean;
    limit: number;
  },
): Promise<ShareFollower[]> {
  const db = getDb();
  const found: ShareFollower[] = [];
  const seen = new Set([page.id]);
  let frontier = [page.id];
  while (frontier.length > 0 && found.length < options.limit) {
    const next: string[] = [];
    for (let index = 0; index < frontier.length; index += PARENT_GROUP) {
      const children = await db
        .select({
          id: schema.documents.id,
          parentId: schema.documents.parentId,
          visibility: schema.documents.visibility,
        })
        .from(schema.documents)
        .where(
          and(
            inArray(
              schema.documents.parentId,
              frontier.slice(index, index + PARENT_GROUP),
            ),
            eq(schema.documents.ownerEmail, page.ownerEmail),
            ...(options.includeRemoved
              ? []
              : [
                  isNull(schema.documents.trashedAt),
                  ...softDeletedDatabaseDocumentExclusions(schema.documents.id),
                ]),
          ),
        );
      for (const child of children) {
        if (seen.has(child.id)) continue;
        seen.add(child.id);
        next.push(child.id);
        if (options.keep(child.visibility as Visibility)) {
          found.push({ id: child.id, parentId: child.parentId ?? page.id });
        }
      }
    }
    frontier = next;
  }
  return found.slice(0, options.limit);
}

export async function publicSubPageIds(
  page: { id: string; ownerEmail: string },
  options: {
    isPublic: boolean;
    visibilities?: Visibility[];
    narrowing?: boolean;
  },
): Promise<string[]> {
  const visibilities =
    options.visibilities ??
    (options.isPublic ? ["public"] : (["private", "org"] as Visibility[]));
  const found = await subPageIds(page, {
    includeRemoved: options.narrowing ?? options.isPublic,
    keep: (visibility) => visibilities.includes(visibility),
    limit: MAX_PUBLIC_FOLLOWERS + 1,
  });
  return found.map((follower) => follower.id);
}

export async function sharedSubPageIds(
  page: { id: string; ownerEmail: string },
  options: { removing: boolean },
): Promise<ShareFollower[]> {
  return subPageIds(page, {
    includeRemoved: options.removing,
    keep: () => true,
    limit: options.removing
      ? Number.POSITIVE_INFINITY
      : MAX_SHARE_FOLLOWERS + 1,
  });
}
