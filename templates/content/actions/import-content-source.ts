import {
  ActionContractError,
  defineAction,
  isOutsideAgentCall,
} from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";
import { ROLE_RANK, resolveAccess } from "@agent-native/core/sharing";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { lockLegacyBodyWrites } from "../server/lib/document-body-revision.js";
import { nextDocumentUpdatedAt } from "../server/lib/document-updated-at.js";
import {
  assertLocalFileLinkable,
  isLocalFileLinkRefused,
} from "../server/lib/live-body-writer.js";
import {
  syncPrivateBodyReferences,
  syncPrivateIconReference,
  verifyPrivateIconAssignment,
} from "../server/lib/private-icon-references.js";
import {
  isBuilderMdxSourcePath,
  isContentSourcePath,
  parseContentSourceFile,
  type ParsedContentSourceFile,
} from "../shared/content-source.js";
import { inspectNfmFidelity } from "../shared/nfm.js";
import {
  favoriteDocumentIds,
  favoriteMembershipIds,
  setFavoriteMembership,
} from "./_content-favorites.js";
import { ensureDocumentsFilesMembership } from "./_content-files.js";
import { resolveContentSpaceAccess } from "./_content-space-access.js";
import {
  organizationContentSpaceId,
  personalContentSpaceId,
  provisionContentSpaces,
} from "./_content-spaces.js";
import { lockDatabaseMemberships } from "./_database-membership-lock.js";
import { isAgentCall } from "./_document-agent-lock.js";
import {
  assertLocalFolderAllowsPageEdit,
  isSourceReadOnlyRefusal,
} from "./_document-source.js";
import { lockDocumentRows, lockOwnerPageTree } from "./_row-lock-order.js";

const MAX_SOURCE_FILES = 500;
const MAX_SOURCE_FILE_BYTES = 2 * 1024 * 1024;
const MAX_DOCUMENT_BODY_BYTES = 512 * 1024;
const TRASHED_PAGE_SKIP =
  "Skipped update: the page is in Trash. Restore it, then import again.";

type ContentTx = Parameters<
  Parameters<ReturnType<typeof getDb>["transaction"]>[0]
>[0];

function nanoid(size = 12): string {
  const chars =
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  let id = "";
  const bytes = crypto.getRandomValues(new Uint8Array(size));
  for (const byte of bytes) id += chars[byte % chars.length];
  return id;
}

function boolToInt(value: boolean | undefined) {
  return value ? 1 : 0;
}

function sourceRootPath(filePath: string) {
  return filePath.split("/").filter(Boolean)[0] ?? null;
}

function localSourceFields(filePath: string, now: string) {
  return {
    sourceMode: "local-files",
    sourceKind: "file",
    sourcePath: filePath,
    sourceRootPath: sourceRootPath(filePath),
    sourceUpdatedAt: now,
  };
}

function canEditRole(role: string) {
  return ROLE_RANK[role as keyof typeof ROLE_RANK] >= ROLE_RANK.editor;
}

function canAdminRole(role: string) {
  return ROLE_RANK[role as keyof typeof ROLE_RANK] >= ROLE_RANK.admin;
}

function normalizedFileEntries(files: Record<string, string>) {
  return Object.entries(files)
    .filter(([filePath]) => isContentSourcePath(filePath))
    .sort(([a], [b]) => a.localeCompare(b));
}

async function maybeSnapshotExistingDocument(
  db: ReturnType<typeof getDb>,
  input: {
    documentId: string;
    ownerEmail: string;
    title: string;
    content: string;
    createdAt: string;
  },
) {
  const [latestVersion] = await db
    .select({
      title: schema.documentVersions.title,
      content: schema.documentVersions.content,
    })
    .from(schema.documentVersions)
    .where(
      and(
        eq(schema.documentVersions.documentId, input.documentId),
        eq(schema.documentVersions.ownerEmail, input.ownerEmail),
      ),
    )
    .orderBy(desc(schema.documentVersions.createdAt))
    .limit(1);

  if (
    latestVersion?.title === input.title &&
    latestVersion.content === input.content
  )
    return;

  const versionId = nanoid();
  await db.insert(schema.documentVersions).values({
    id: versionId,
    ownerEmail: input.ownerEmail,
    documentId: input.documentId,
    title: input.title,
    content: input.content,
    groupId: versionId,
    groupKind: "operation",
    actorKind: "source",
    origin: "content-source-import",
    operation: "import-content-source",
    checkpointKind: "before",
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
  });
}

function hasParentCycle(
  id: string,
  desiredParentById: Map<string, string | null>,
) {
  const seen = new Set([id]);
  let parentId = desiredParentById.get(id) ?? null;
  while (parentId) {
    if (seen.has(parentId)) return true;
    seen.add(parentId);
    parentId = desiredParentById.get(parentId) ?? null;
  }
  return false;
}

async function parentIsDescendant(
  db: ReturnType<typeof getDb>,
  input: {
    ownerEmail: string;
    id: string;
    parentId: string;
  },
) {
  // Walks up from the parent, one query per level: the reparent runs this
  // while it holds the owner's page-tree lock.
  const visited = new Set<string>();
  let currentId: string | null = input.parentId;
  while (currentId && !visited.has(currentId)) {
    if (currentId === input.id) return true;
    visited.add(currentId);
    const [current] = await db
      .select({ parentId: schema.documents.parentId })
      .from(schema.documents)
      .where(
        and(
          eq(schema.documents.id, currentId),
          eq(schema.documents.ownerEmail, input.ownerEmail),
        ),
      );
    currentId = current?.parentId ?? null;
  }
  return false;
}

export default defineAction({
  description:
    "Import Markdown/MDX source files into Content documents. Files with frontmatter ids update existing editable documents; files without ids create new private documents.",
  schema: z.object({
    files: z
      .record(z.string(), z.string().max(MAX_SOURCE_FILE_BYTES))
      .refine((files) => Object.keys(files).length <= MAX_SOURCE_FILES, {
        message: `Import is limited to ${MAX_SOURCE_FILES} files.`,
      })
      .describe("Map of relative file path to UTF-8 markdown/MDX contents."),
    dryRun: z
      .boolean()
      .optional()
      .default(false)
      .describe("Preview creates/updates without writing changes."),
  }),
  publicAgent: {
    expose: true,
    readOnly: false,
    requiresAuth: true,
    isConsequential: true,
    title: "Import Content Source",
    description:
      "Import local Markdown/MDX source files into editable Content documents.",
  },
  needsApproval: ({ dryRun }, ctx) => !dryRun && isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async ({ files, dryRun }, ctx) => {
    const builderPaths = Object.keys(files).filter((filePath) =>
      isBuilderMdxSourcePath(filePath),
    );
    if (builderPaths.length > 0) {
      throw new Error(
        `Builder .builder.mdx files must use the Builder doc actions so raw sidecars and hashes are preserved: ${builderPaths.join(
          ", ",
        )}.`,
      );
    }

    const entries = normalizedFileEntries(files);
    if (entries.length === 0) {
      throw new Error("No .md or .mdx files were provided.");
    }

    const currentUserEmail = getRequestUserEmail();
    if (!currentUserEmail) throw new Error("no authenticated user");
    const currentOrgId = getRequestOrgId() ?? null;
    const db = getDb();
    const now = new Date().toISOString();
    const defaultSpaceId = currentOrgId
      ? organizationContentSpaceId(currentOrgId)
      : personalContentSpaceId(currentUserEmail);
    if (!dryRun) {
      const provisioned = await provisionContentSpaces(db, currentUserEmail);
      if (!provisioned.spaceIds.includes(defaultSpaceId)) {
        throw new Error(
          "The active organization does not have a writable Content space.",
        );
      }
      await resolveContentSpaceAccess(defaultSpaceId, "editor");
    }
    const parsed: ParsedContentSourceFile[] = entries.map(
      ([filePath, source]) => parseContentSourceFile(filePath, source),
    );
    const fidelityByPath = new Map(
      parsed.map((file) => [file.path, inspectNfmFidelity(file.content)]),
    );
    const importPaths = [...new Set(parsed.map((file) => file.path))];
    const existingLocalDocs =
      importPaths.length > 0
        ? await db
            .select()
            .from(schema.documents)
            .where(
              and(
                eq(schema.documents.ownerEmail, currentUserEmail),
                currentOrgId
                  ? eq(schema.documents.orgId, currentOrgId)
                  : isNull(schema.documents.orgId),
                eq(schema.documents.sourceMode, "local-files"),
                inArray(schema.documents.sourcePath, importPaths),
              ),
            )
        : [];
    const existingLocalDocByPath = new Map(
      existingLocalDocs
        .filter((document) => document.sourcePath)
        .map((document) => [document.sourcePath!, document]),
    );
    const existingFavoriteIds = await favoriteDocumentIds(
      db,
      currentUserEmail,
      [
        ...new Set([
          ...parsed.flatMap((file) => (file.id ? [file.id] : [])),
          ...existingLocalDocs.map((document) => document.id),
        ]),
      ],
    );

    const seenIds = new Set<string>();
    const duplicateIds = new Set<string>();
    for (const file of parsed) {
      if (!file.id) continue;
      if (seenIds.has(file.id)) duplicateIds.add(file.id);
      seenIds.add(file.id);
    }

    const created: Array<{ id: string; path: string; title: string }> = [];
    const updated: Array<{ id: string; path: string; title: string }> = [];
    const unchanged: Array<{ id: string; path: string; title: string }> = [];
    const skipped: Array<{ path: string; reason: string }> = [];
    const errors: Array<{ path: string; reason: string }> = [];
    const idByPath = new Map<string, string>();
    const pathById = new Map<string, string>();
    const ownerById = new Map<string, string>();
    const spaceById = new Map<string, string>();
    const desiredParentById = new Map<string, string | null>();
    const desiredPositionById = new Map<string, number>();
    const currentParentById = new Map<string, string | null>();
    const currentPositionById = new Map<string, number>();

    for (const [index, file] of parsed.entries()) {
      if (file.errors && file.errors.length > 0) {
        errors.push({
          path: file.path,
          reason: file.errors.join(" "),
        });
        continue;
      }
      if (file.id && duplicateIds.has(file.id)) {
        errors.push({
          path: file.path,
          reason: `Duplicate source id "${file.id}".`,
        });
        continue;
      }
      if (Buffer.byteLength(file.content, "utf8") > MAX_DOCUMENT_BODY_BYTES) {
        errors.push({
          path: file.path,
          reason: `Document body exceeds the ${MAX_DOCUMENT_BODY_BYTES}-byte import limit.`,
        });
        continue;
      }
      const fidelity = fidelityByPath.get(file.path);
      if (fidelity?.status === "failed") {
        errors.push({
          path: file.path,
          reason: `Document conversion failed: ${fidelity.error ?? "unreadable content"}.`,
        });
        continue;
      }

      const sourceMatchedDocument = file.id
        ? null
        : (existingLocalDocByPath.get(file.path) ?? null);
      const id = file.id ?? sourceMatchedDocument?.id ?? nanoid();
      idByPath.set(file.path, id);
      pathById.set(id, file.path);

      const access = file.id ? await resolveAccess("document", file.id) : null;
      const existing = access?.resource ?? sourceMatchedDocument;
      const existingRole =
        access?.role ?? (sourceMatchedDocument ? "owner" : null);
      if (existing && existingRole && !canEditRole(existingRole)) {
        skipped.push({
          path: file.path,
          reason: `Requires editor access to update document "${file.id}".`,
        });
        continue;
      }

      if (existing?.trashedAt) {
        skipped.push({ path: file.path, reason: TRASHED_PAGE_SKIP });
        continue;
      }
      if (existing) {
        const existingSpaceId = existing.spaceId ?? defaultSpaceId;
        ownerById.set(id, existing.ownerEmail as string);
        spaceById.set(id, existingSpaceId);
        currentParentById.set(id, existing.parentId ?? null);
        currentPositionById.set(id, existing.position ?? 0);
        if (file.parentId !== undefined) {
          desiredParentById.set(id, file.parentId);
        }
        if (file.position !== undefined) {
          desiredPositionById.set(id, file.position);
        }
        const titleChanged = file.title !== existing.title;
        const contentChanged = file.content !== existing.content;
        const descriptionChanged =
          file.description !== undefined &&
          file.description !== existing.description;
        const iconChanged =
          file.icon !== undefined && file.icon !== existing.icon;
        const favoriteChanged =
          file.isFavorite !== undefined &&
          file.isFavorite !== existingFavoriteIds.has(id);
        const discoverabilityChanged =
          file.hideFromSearch !== undefined &&
          boolToInt(file.hideFromSearch) !== (existing.hideFromSearch ?? 0);
        const visibilityChanged =
          file.visibility !== undefined &&
          file.visibility !== existing.visibility;
        if (
          visibilityChanged &&
          (!existingRole || !canAdminRole(existingRole))
        ) {
          skipped.push({
            path: file.path,
            reason: `Requires admin access to change visibility on document "${id}".`,
          });
          continue;
        }
        const sourceUpdates = localSourceFields(file.path, now);
        const sourceChanged =
          existing.sourceMode !== sourceUpdates.sourceMode ||
          existing.sourceKind !== sourceUpdates.sourceKind ||
          existing.sourcePath !== sourceUpdates.sourcePath ||
          existing.sourceRootPath !== sourceUpdates.sourceRootPath;
        const spaceChanged = !existing.spaceId;
        const anyChange =
          titleChanged ||
          contentChanged ||
          descriptionChanged ||
          iconChanged ||
          favoriteChanged ||
          discoverabilityChanged ||
          visibilityChanged ||
          sourceChanged ||
          spaceChanged;

        if (!anyChange) {
          unchanged.push({ id, path: file.path, title: existing.title });
          continue;
        }

        // A page switched to its live copy refuses the link to its file, and a
        // membership added while it locked refuses the file. Earlier files have
        // committed; none of this one lands, and the rest of the import still
        // does.
        const refuseFile = (error: unknown) => {
          if (isSourceReadOnlyRefusal(error)) {
            skipped.push({ path: file.path, reason: error.message });
          } else if (
            isLocalFileLinkRefused(error) ||
            (error instanceof ActionContractError &&
              error.errorCode === "DATABASE_MEMBERSHIPS_CHANGED")
          ) {
            errors.push({ path: file.path, reason: error.message });
          } else {
            throw error;
          }
          desiredParentById.delete(id);
          desiredPositionById.delete(id);
          return null;
        };
        try {
          await assertLocalFolderAllowsPageEdit(existing);
        } catch (error) {
          refuseFile(error);
          continue;
        }
        if (sourceChanged) {
          try {
            await assertLocalFileLinkable(id);
          } catch (error) {
            refuseFile(error);
            continue;
          }
        }

        if (dryRun) {
          updated.push({ id, path: file.path, title: file.title });
          continue;
        }

        const applyUpdate = async (tx: ContentTx) => {
          // Removing a favorite deletes its membership, and an edit locks a
          // page's memberships before the page, so this does too.
          const heldFavoriteIds =
            file.isFavorite === false
              ? await favoriteMembershipIds(tx, currentUserEmail, id)
              : [];
          await lockDatabaseMemberships(tx, heldFavoriteIds);
          await tx
            .select({ id: schema.documents.id })
            .from(schema.documents)
            .where(
              and(
                eq(schema.documents.id, id),
                eq(schema.documents.ownerEmail, existing.ownerEmail as string),
              ),
            )
            .for("update");
          const [locked] = await tx
            .select()
            .from(schema.documents)
            .where(
              and(
                eq(schema.documents.id, id),
                eq(schema.documents.ownerEmail, existing.ownerEmail as string),
              ),
            )
            .limit(1);
          if (!locked) {
            throw new Error(`Document "${id}" no longer exists.`);
          }
          if (locked.trashedAt) {
            return {
              changed: false,
              visibilityForbidden: false,
              trashed: true,
            };
          }
          await assertLocalFileLinkable(id, { transaction: tx });
          await assertLocalFolderAllowsPageEdit(
            locked,
            "edit",
            tx as unknown as ReturnType<typeof getDb>,
          );

          const lockedTitleChanged = file.title !== locked.title;
          const lockedContentChanged = file.content !== locked.content;
          const lockedDescriptionChanged =
            file.description !== undefined &&
            file.description !== locked.description;
          const lockedIconChanged =
            file.icon !== undefined && file.icon !== locked.icon;
          const lockedFavoriteIds =
            file.isFavorite === undefined
              ? null
              : await favoriteDocumentIds(tx, currentUserEmail, [id]);
          const lockedFavoriteChanged =
            file.isFavorite !== undefined &&
            file.isFavorite !== lockedFavoriteIds?.has(id);
          const lockedDiscoverabilityChanged =
            file.hideFromSearch !== undefined &&
            boolToInt(file.hideFromSearch) !== (locked.hideFromSearch ?? 0);
          const lockedVisibilityChanged =
            file.visibility !== undefined &&
            file.visibility !== locked.visibility;
          if (
            lockedVisibilityChanged &&
            (!existingRole || !canAdminRole(existingRole))
          ) {
            return { changed: false, visibilityForbidden: true };
          }
          const lockedSourceChanged =
            locked.sourceMode !== sourceUpdates.sourceMode ||
            locked.sourceKind !== sourceUpdates.sourceKind ||
            locked.sourcePath !== sourceUpdates.sourcePath ||
            locked.sourceRootPath !== sourceUpdates.sourceRootPath;
          const lockedSpaceChanged = !locked.spaceId;
          const lockedAnyChange =
            lockedTitleChanged ||
            lockedContentChanged ||
            lockedDescriptionChanged ||
            lockedIconChanged ||
            lockedFavoriteChanged ||
            lockedDiscoverabilityChanged ||
            lockedVisibilityChanged ||
            lockedSourceChanged ||
            lockedSpaceChanged;
          if (!lockedAnyChange) {
            return { changed: false, visibilityForbidden: false };
          }
          if (
            (lockedTitleChanged ||
              lockedContentChanged ||
              lockedDescriptionChanged ||
              lockedIconChanged ||
              lockedSourceChanged) &&
            locked.agentTextLocked !== 0 &&
            isAgentCall(ctx)
          ) {
            return {
              changed: false,
              visibilityForbidden: false,
              agentTextLocked: true,
            };
          }

          const updatedAt = nextDocumentUpdatedAt(locked.updatedAt);
          if (lockedTitleChanged || lockedContentChanged) {
            await maybeSnapshotExistingDocument(tx, {
              documentId: id,
              ownerEmail: locked.ownerEmail,
              title: locked.title,
              content: locked.content,
              createdAt: updatedAt,
            });
          }

          const updates: Record<string, unknown> = { updatedAt };
          if (lockedSpaceChanged) updates.spaceId = existingSpaceId;
          if (lockedTitleChanged) updates.title = file.title;
          if (lockedContentChanged) {
            const legacy = await lockLegacyBodyWrites(tx, [id], {
              operation: "import-content-source",
              content: file.content,
            });
            updates.content = file.content;
            updates.bodyRevision = legacy.bodyRevision(file.content);
          }
          if (lockedDescriptionChanged) updates.description = file.description;
          if (lockedIconChanged) updates.icon = file.icon ?? null;
          if (lockedIconChanged) {
            await verifyPrivateIconAssignment({
              icon: file.icon === undefined ? null : file.icon,
              userEmail: currentUserEmail,
              orgId: locked.orgId,
            });
          }
          if (lockedFavoriteChanged) {
            updates.isFavorite = boolToInt(file.isFavorite);
          }
          if (lockedDiscoverabilityChanged) {
            updates.hideFromSearch = boolToInt(file.hideFromSearch);
          }
          if (lockedVisibilityChanged) updates.visibility = file.visibility;
          Object.assign(updates, localSourceFields(file.path, updatedAt));

          await tx
            .update(schema.documents)
            .set(updates)
            .where(
              and(
                eq(schema.documents.id, id),
                eq(schema.documents.ownerEmail, locked.ownerEmail),
              ),
            );
          if (lockedIconChanged) {
            await syncPrivateIconReference(
              tx as unknown as ReturnType<typeof getDb>,
              {
                elementType: "document",
                elementId: id,
                documentId: id,
                icon: file.icon ?? null,
                ownerEmail: locked.ownerEmail,
                orgId: locked.orgId,
              },
            );
          }
          if (lockedContentChanged) {
            await syncPrivateBodyReferences(
              tx as unknown as ReturnType<typeof getDb>,
              {
                documentId: id,
                before: locked.content,
                after: file.content,
                userEmail: currentUserEmail,
                ownerEmail: locked.ownerEmail,
                orgId: locked.orgId,
              },
            );
          }
          if (lockedFavoriteChanged) {
            if (
              file.isFavorite === false &&
              (await favoriteMembershipIds(tx, currentUserEmail, id)).some(
                (membershipId) => !heldFavoriteIds.includes(membershipId),
              )
            ) {
              throw new ActionContractError(
                "The page's Favorites membership changed while it was being imported. Import it again.",
                { errorCode: "DATABASE_MEMBERSHIPS_CHANGED", statusCode: 409 },
              );
            }
            await setFavoriteMembership({
              db: tx,
              userEmail: currentUserEmail,
              documentId: id,
              favorite: file.isFavorite === true,
              now: updatedAt,
            });
          }
          return { changed: true, visibilityForbidden: false };
        };
        const mutation = await db.transaction(applyUpdate).catch(refuseFile);

        if (!mutation) continue;
        if (mutation.trashed) {
          skipped.push({ path: file.path, reason: TRASHED_PAGE_SKIP });
          desiredParentById.delete(id);
          desiredPositionById.delete(id);
          continue;
        }
        if (mutation.agentTextLocked) {
          skipped.push({
            path: file.path,
            reason: `A person has locked the text of document "${id}" against agents.`,
          });
          desiredParentById.delete(id);
          desiredPositionById.delete(id);
          continue;
        }
        if (mutation.visibilityForbidden) {
          skipped.push({
            path: file.path,
            reason: `Requires admin access to change visibility on document "${id}".`,
          });
          continue;
        }
        if (!mutation.changed) {
          unchanged.push({ id, path: file.path, title: file.title });
          continue;
        }
        updated.push({ id, path: file.path, title: file.title });
        continue;
      }

      if (!dryRun) {
        try {
          await verifyPrivateIconAssignment({
            icon: file.icon === undefined ? null : file.icon,
            userEmail: currentUserEmail,
            orgId: currentOrgId,
          });
          await db.transaction(async (tx) => {
            await tx.insert(schema.documents).values({
              id,
              spaceId: defaultSpaceId,
              ownerEmail: currentUserEmail,
              orgId: currentOrgId,
              parentId: null,
              title: file.title,
              description: file.description ?? "",
              content: file.content,
              icon: file.icon ?? null,
              position: file.position ?? index,
              isFavorite: boolToInt(file.isFavorite),
              hideFromSearch: boolToInt(file.hideFromSearch),
              ...localSourceFields(file.path, now),
              visibility: file.visibility ?? "private",
              createdAt: now,
              updatedAt: now,
            });
            await syncPrivateIconReference(
              tx as unknown as ReturnType<typeof getDb>,
              {
                elementType: "document",
                elementId: id,
                documentId: id,
                icon: file.icon ?? null,
                ownerEmail: currentUserEmail,
                orgId: currentOrgId,
              },
            );
            await syncPrivateBodyReferences(
              tx as unknown as ReturnType<typeof getDb>,
              {
                documentId: id,
                before: "",
                after: file.content,
                userEmail: currentUserEmail,
                ownerEmail: currentUserEmail,
                orgId: currentOrgId,
              },
            );
          });
          if (file.isFavorite) {
            await db.transaction((tx) =>
              setFavoriteMembership({
                db: tx,
                userEmail: currentUserEmail,
                documentId: id,
                favorite: true,
                now,
              }),
            );
          }
        } catch (err) {
          errors.push({
            path: file.path,
            reason:
              err instanceof Error
                ? err.message
                : `Could not create document "${id}".`,
          });
          desiredParentById.delete(id);
          desiredPositionById.delete(id);
          pathById.delete(id);
          continue;
        }
      }
      currentParentById.set(id, null);
      currentPositionById.set(id, file.position ?? index);
      desiredParentById.set(id, file.parentId ?? null);
      desiredPositionById.set(id, file.position ?? index);
      ownerById.set(id, currentUserEmail);
      spaceById.set(id, defaultSpaceId);
      created.push({ id, path: file.path, title: file.title });
    }

    if (!dryRun) {
      const layoutIds = new Set([
        ...desiredParentById.keys(),
        ...desiredPositionById.keys(),
      ]);
      for (const id of layoutIds) {
        const parentId = desiredParentById.has(id)
          ? (desiredParentById.get(id) ?? null)
          : (currentParentById.get(id) ?? null);
        if (hasParentCycle(id, desiredParentById)) {
          skipped.push({
            path: pathById.get(id) ?? id,
            reason: "Skipped parent update: cycle.",
          });
          continue;
        }

        const ownerEmail = ownerById.get(id);
        if (!ownerEmail) continue;

        let safeParentId: string | null = null;
        if (parentId) {
          const parentAccess = await resolveAccess("document", parentId);
          if (
            parentAccess &&
            (parentAccess.resource.ownerEmail as string) === ownerEmail &&
            parentAccess.resource.spaceId === spaceById.get(id)
          ) {
            if (await parentIsDescendant(db, { ownerEmail, id, parentId })) {
              skipped.push({
                path: pathById.get(id) ?? id,
                reason: "Skipped parent update: cycle.",
              });
              continue;
            }
            safeParentId = parentId;
          } else {
            skipped.push({
              path: pathById.get(id) ?? id,
              reason: `Skipped parent "${parentId}" because it is not editable in the same Content space.`,
            });
          }
        }

        const nextPosition =
          desiredPositionById.get(id) ?? currentPositionById.get(id) ?? 0;
        if (
          safeParentId === (currentParentById.get(id) ?? null) &&
          nextPosition === (currentPositionById.get(id) ?? 0)
        ) {
          continue;
        }

        const skippedReason = await db.transaction(async (transaction) => {
          const tx = transaction as unknown as typeof db;
          // Rechecked even when the parent is unchanged: a move or Trash
          // elsewhere can change the page or its parent after the checks
          // above. move-document serializes on the same tree lock.
          if (safeParentId) await lockOwnerPageTree(tx, ownerEmail);
          await lockDocumentRows(tx, safeParentId ? [id, safeParentId] : [id]);
          const [page] = await tx
            .select({
              ownerEmail: schema.documents.ownerEmail,
              spaceId: schema.documents.spaceId,
              trashedAt: schema.documents.trashedAt,
              parentId: schema.documents.parentId,
              sourceMode: schema.documents.sourceMode,
              sourceKind: schema.documents.sourceKind,
            })
            .from(schema.documents)
            .where(eq(schema.documents.id, id));
          if (!page || page.trashedAt) {
            return "Skipped layout update: the page was deleted or moved to Trash.";
          }
          try {
            await assertLocalFolderAllowsPageEdit({ id, ...page }, "move", tx);
          } catch (error) {
            if (isSourceReadOnlyRefusal(error)) return error.message;
            throw error;
          }
          if (
            page.ownerEmail !== ownerEmail ||
            (page.spaceId ?? defaultSpaceId) !== spaceById.get(id)
          ) {
            return "Skipped layout update: the page moved to another Content space.";
          }
          // The layout was planned from the parent read before these locks; a
          // page moved since would be put back.
          if ((page.parentId ?? null) !== (currentParentById.get(id) ?? null)) {
            return "Skipped layout update: the page moved while it was being imported.";
          }
          if (safeParentId) {
            const [parent] = await tx
              .select({
                ownerEmail: schema.documents.ownerEmail,
                spaceId: schema.documents.spaceId,
                trashedAt: schema.documents.trashedAt,
              })
              .from(schema.documents)
              .where(eq(schema.documents.id, safeParentId));
            if (parent?.trashedAt) {
              return `Skipped parent "${safeParentId}" because it is in Trash.`;
            }
            if (
              !parent ||
              parent.ownerEmail !== ownerEmail ||
              parent.spaceId !== spaceById.get(id)
            ) {
              return `Skipped parent "${safeParentId}" because it is not editable in the same Content space.`;
            }
            if (
              await parentIsDescendant(tx, {
                ownerEmail,
                id,
                parentId: safeParentId,
              })
            ) {
              return "Skipped parent update: cycle.";
            }
          }
          await tx
            .update(schema.documents)
            .set({
              parentId: safeParentId,
              position: nextPosition,
              updatedAt: sql<string>`TO_CHAR(
              GREATEST(
                ${schema.documents.updatedAt}::timestamptz + INTERVAL '1 millisecond',
                CURRENT_TIMESTAMP
              ) AT TIME ZONE 'UTC',
              'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
            )`,
            })
            .where(
              and(
                eq(schema.documents.id, id),
                eq(schema.documents.ownerEmail, ownerEmail),
              ),
            );
          return null;
        });
        if (skippedReason) {
          skipped.push({ path: pathById.get(id) ?? id, reason: skippedReason });
        }
      }

      await ensureDocumentsFilesMembership(
        db,
        [
          ...new Set([
            ...created.map((row) => row.id),
            ...updated.map((row) => row.id),
            ...unchanged.map((row) => row.id),
          ]),
        ],
        now,
      );

      await writeAppState("refresh-signal", { ts: Date.now() });
    }

    return {
      dryRun,
      filesSeen: entries.length,
      created,
      updated,
      unchanged,
      skipped,
      errors,
      idByPath: Object.fromEntries(idByPath),
      fidelity: Object.fromEntries(fidelityByPath),
    };
  },
});
