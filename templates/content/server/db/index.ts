import { createGetDb } from "@agent-native/core/db";
import { registerSearchableResource } from "@agent-native/core/search";
import { registerShareableResource } from "@agent-native/core/sharing";
import { inArray } from "drizzle-orm";

import {
  DOCUMENT_AGENT_CONTEXT_ENDPOINT,
  DOCUMENT_AGENT_RESOURCE_KIND,
} from "../../shared/agent-readable.js";
import * as schema from "./schema.js";

export const getDb = createGetDb(schema);
export { schema };

registerShareableResource({
  type: "document",
  resourceTable: schema.documents,
  sharesTable: schema.documentShares,
  displayName: "Document",
  titleColumn: "title",
  getResourcePath: (document) => `/page/${document.id}`,
  ownerAccessIgnoresOrg: true,
  accessRequests: true,
  // A trashed page reads as missing to anyone who can't open it.
  availability: {
    columns: ["trashedAt"],
    isAvailable: (document) => !document.trashedAt,
  },
  publicFollowers: async (document, options) => {
    const { publicSubPageIds } = await import("../lib/public-sub-pages.js");
    return publicSubPageIds(document, options);
  },
  shareFollowers: async (document, options) => {
    const { sharedSubPageIds } = await import("../lib/public-sub-pages.js");
    return sharedSubPageIds(document, options);
  },
  // A space's members can read its pages, so a trashed one reads as trashed
  // to them. Imported lazily: the access helpers import this module.
  fallbackAccessContext: {
    columns: ["spaceId"],
    resolve: async (document) => {
      const { contentSpaceAuthority } =
        await import("../../actions/_document-access.js");
      const authority = await contentSpaceAuthority(document.spaceId);
      return authority
        ? {
            userEmail: authority.userEmail,
            orgId: authority.orgId ?? undefined,
          }
        : null;
    },
  },
  // A table copied from an Analytics dashboard never reaches more people
  // than the dashboard. Imported lazily: it parses the page body.
  assertSharingChange: async (args) => {
    const { assertAnalyticsTablesFitSharingChange } =
      await import("../lib/analytics-chart-sharing.js");
    await assertAnalyticsTablesFitSharingChange(args);
  },
  assertSharingChanges: async (args) => {
    const { assertAnalyticsTablesFitSharingChanges } =
      await import("../lib/analytics-chart-sharing.js");
    await assertAnalyticsTablesFitSharingChanges(args);
  },
  agentReadable: {
    resourceKind: DOCUMENT_AGENT_RESOURCE_KIND,
    getContextPath: () => DOCUMENT_AGENT_CONTEXT_ENDPOINT,
    getPagePath: (document) => `/p/${document.id}`,
  },
  getDb,
});

/**
 * Documents in the core search index. Every row is indexed by words,
 * including trashed and hidden ones; `search-documents` applies access and
 * filters live. Trashed and hidden pages aren't embedded, since a search never
 * returns them.
 */
export const documentSearchIndex = registerSearchableResource({
  app: "content",
  type: "document",
  table: schema.documents,
  idColumn: schema.documents.id,
  version: 2,
  semantic: true,
  load: async (ids) => {
    // guard:allow-unscoped — the indexer projects changed documents by id with no caller; search-documents applies access live when reading the index.
    const rows = await getDb()
      .select({
        id: schema.documents.id,
        title: schema.documents.title,
        description: schema.documents.description,
        content: schema.documents.content,
        updatedAt: schema.documents.updatedAt,
        ownerEmail: schema.documents.ownerEmail,
        orgId: schema.documents.orgId,
        hideFromSearch: schema.documents.hideFromSearch,
        trashedAt: schema.documents.trashedAt,
      })
      .from(schema.documents)
      .where(inArray(schema.documents.id, ids));
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      summary: row.description,
      body: row.content,
      modifiedAt: row.updatedAt,
      audience: { orgId: row.orgId, ownerEmail: row.ownerEmail },
      semantic: !row.trashedAt && !row.hideFromSearch,
    }));
  },
});
