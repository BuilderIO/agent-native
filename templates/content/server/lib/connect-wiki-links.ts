import { createHash } from "node:crypto";

import {
  ActionContractError,
  type ActionRunContext,
} from "@agent-native/core/action";
import { recordChange } from "@agent-native/core/server";
import { assertAccess, ForbiddenError } from "@agent-native/core/sharing";
import { and, eq, inArray, isNull } from "drizzle-orm";

import { mutateDocumentBody } from "../../actions/_document-edit-mutation.js";
import { wikiNameKey } from "../../shared/import/wiki-links.js";
import {
  WIKI_PAGE_LINK_TARGET_PREFIX,
  wikiPageLinkTarget,
} from "../../shared/page-links-in-body.js";
import { connectedWikiLinkEdits } from "../../shared/wiki-link-connect.js";
import { getDb, schema } from "../db/index.js";
import { documentChangeResource } from "./document-change-resource.js";
import { documentRevisionToken } from "./document-revision.js";
import { firstRow } from "./first-row.js";
import { existingWikiPages } from "./wiki-link-targets.js";

const AT_ONCE = 300;

const PAGE_HREF_PREFIX = "/page/";

export interface ConnectedWikiLinksReport {
  pages: number;
  links: number;
}

// The calling action's change event names only the page that arrived, so an
// editor open on a page whose links just connected would never hear of it.
// Tell everyone who can read that page, as an edit-document on it would.
function announceConnectedPage(documentId: string, actor: string): void {
  try {
    recordChange({
      source: "action",
      type: "change",
      key: "edit-document",
      owner: actor,
      ...documentChangeResource(documentId),
    });
  } catch (error) {
    console.warn(
      `Could not announce connected links in Content page ${documentId}.`,
      error,
    );
  }
}

export async function connectWikiLinksTo(input: {
  ctx: ActionRunContext | undefined;
  spaceId: string | null;
  documentIds: readonly string[];
}): Promise<ConnectedWikiLinksReport> {
  const report: ConnectedWikiLinksReport = { pages: 0, links: 0 };
  try {
    await connect(input, report);
  } catch (error) {
    console.warn("Could not connect greyed links to new page names.", error);
  }
  return report;
}

async function connect(
  input: {
    ctx: ActionRunContext | undefined;
    spaceId: string | null;
    documentIds: readonly string[];
  },
  report: ConnectedWikiLinksReport,
): Promise<void> {
  const { ctx, spaceId } = input;
  const actor = ctx?.userEmail;
  if (!spaceId || !input.documentIds.length || !ctx || !actor) return;
  const db = getDb();
  const arriving = new Set(input.documentIds);
  const keys = new Set<string>();
  const ids = [...arriving];
  for (let at = 0; at < ids.length; at += AT_ONCE) {
    const batch = ids.slice(at, at + AT_ONCE);
    // guard:allow-unscoped — titles of the pages the caller just created, imported or renamed, in their space; existingWikiPages below keeps the ones the caller can open.
    const titled = await db
      .select({ title: schema.documents.title })
      .from(schema.documents)
      .where(
        and(
          inArray(schema.documents.id, batch),
          eq(schema.documents.spaceId, spaceId),
          isNull(schema.documents.trashedAt),
        ),
      );
    for (const row of titled) keys.add(wikiNameKey(row.title));
    const named = await db
      .select({ key: schema.pageNames.nameKey })
      .from(schema.pageNames)
      .where(inArray(schema.pageNames.documentId, batch));
    for (const row of named) keys.add(row.key);
  }
  keys.delete("");
  if (!keys.size) return;

  const waiting = new Map<string, Set<string>>();
  const wanted = [...keys];
  for (let at = 0; at < wanted.length; at += AT_ONCE) {
    // guard:allow-unscoped — ids of pages in this space that hold greyed links to these names; each is read and edited only after an editor check.
    const rows = await db
      .select({
        id: schema.pageLinks.sourceDocumentId,
        target: schema.pageLinks.targetDocumentId,
      })
      .from(schema.pageLinks)
      .innerJoin(
        schema.documents,
        eq(schema.documents.id, schema.pageLinks.sourceDocumentId),
      )
      .where(
        and(
          inArray(
            schema.pageLinks.targetDocumentId,
            wanted.slice(at, at + AT_ONCE).map(wikiPageLinkTarget),
          ),
          eq(schema.documents.spaceId, spaceId),
          isNull(schema.documents.trashedAt),
        ),
      );
    for (const row of rows) {
      const key = row.target.slice(WIKI_PAGE_LINK_TARGET_PREFIX.length);
      const sources = waiting.get(key) ?? new Set<string>();
      sources.add(row.id);
      waiting.set(key, sources);
    }
  }
  if (!waiting.size) return;

  const hrefs = new Map<string, string>();
  const waitingKeys = new Set(waiting.keys());
  for (const [key, pages] of await existingWikiPages(
    db,
    spaceId,
    waitingKeys,
  )) {
    const page = pages.length === 1 ? firstRow(pages) : undefined;
    if (
      page?.href.startsWith(PAGE_HREF_PREFIX) &&
      arriving.has(page.href.slice(PAGE_HREF_PREFIX.length))
    ) {
      hrefs.set(key, page.href);
    }
  }
  const sources = new Set<string>();
  for (const key of hrefs.keys()) {
    for (const id of waiting.get(key) ?? []) sources.add(id);
  }

  for (const documentId of sources) {
    try {
      await assertAccess("document", documentId, "editor", {
        userEmail: actor,
        ...(ctx.orgId != null ? { orgId: ctx.orgId } : {}),
      });
      // guard:allow-unscoped — the caller can edit this page, checked just above.
      const page = firstRow(
        await db
          .select({
            content: schema.documents.content,
            bodyRevision: schema.documents.bodyRevision,
          })
          .from(schema.documents)
          .where(
            and(
              eq(schema.documents.id, documentId),
              eq(schema.documents.spaceId, spaceId),
              isNull(schema.documents.trashedAt),
              eq(schema.documents.agentTextLocked, 0),
              isNull(schema.documents.sourceMode),
            ),
          )
          .limit(1),
      );
      const body = page?.content ?? "";
      const connected = page
        ? connectedWikiLinkEdits(body, (key) => hrefs.get(key) ?? null)
        : null;
      if (!page || !connected) continue;
      const result = await mutateDocumentBody({
        documentId,
        baseRevision: documentRevisionToken(page.bodyRevision, body),
        idempotencyKey: `wiki-connect:${createHash("sha256")
          .update(
            `${documentId}\n${page.bodyRevision}\n${body}\n${connected.body}`,
          )
          .digest("hex")}`,
        edits: connected.edits,
        ctx,
      });
      if (!result.applied) continue;
      report.pages += 1;
      report.links += connected.links;
      announceConnectedPage(documentId, actor);
    } catch (error) {
      if (
        error instanceof ForbiddenError ||
        error instanceof ActionContractError
      ) {
        continue;
      }
      console.warn(
        `Could not connect greyed links in Content page ${documentId}.`,
        error,
      );
    }
  }
}
