import fs from "node:fs";
import path from "node:path";

interface StoredGrant {
  id: string;
  path: string;
  kind: "persistent" | "temporary";
  createdAt?: string;
  updatedAt?: string;
}

export type ContentFolderState = "usable" | "gone" | "unavailable";

export function contentFolderState(folder: string | null): ContentFolderState {
  if (!folder) return "gone";
  const resolved = path.resolve(folder);
  if (path.parse(resolved).root === resolved) return "gone";
  try {
    const stat = fs.lstatSync(resolved);
    return stat.isDirectory() && !stat.isSymbolicLink() ? "usable" : "gone";
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return code === "ENOENT" || code === "ENOTDIR" ? "gone" : "unavailable";
  }
}

export function resolveContentFolderPath(folder: string | null): string | null {
  return folder && contentFolderState(folder) === "usable"
    ? path.resolve(folder)
    : null;
}

export function sameContentFolderPath(
  a: string,
  b: string,
  platform: NodeJS.Platform = process.platform,
): boolean {
  const paths = platform === "win32" ? path.win32 : path.posix;
  const left = paths.resolve(a);
  const right = paths.resolve(b);
  if (platform !== "win32" && platform !== "darwin") return left === right;
  return (
    left.normalize("NFC").toLowerCase() === right.normalize("NFC").toLowerCase()
  );
}

function lastUsed(grant: StoredGrant): string {
  return grant.updatedAt ?? grant.createdAt ?? "";
}

function withoutGrants<Grant extends StoredGrant>(
  grants: Record<string, Grant>,
  removed: readonly string[],
): Record<string, Grant> {
  return Object.fromEntries(
    Object.entries(grants).filter(([id]) => !removed.includes(id)),
  ) as Record<string, Grant>;
}

export function withoutTemporaryGrantAliases<Grant extends StoredGrant>(
  grants: Record<string, Grant>,
  activeGrantId: string | undefined,
  platform: NodeJS.Platform = process.platform,
): {
  grants: Record<string, Grant>;
  activeGrantId: string | undefined;
  removed: string[];
} {
  const temporaryPaths = Object.values(grants)
    .filter((grant) => grant.kind === "temporary")
    .map((grant) => grant.path);
  const removed = Object.values(grants)
    .filter(
      (grant) =>
        grant.kind !== "temporary" &&
        temporaryPaths.some((temporaryPath) =>
          sameContentFolderPath(grant.path, temporaryPath, platform),
        ),
    )
    .map((grant) => grant.id);
  if (removed.length === 0) return { grants, activeGrantId, removed };
  const kept = withoutGrants(grants, removed);
  if (!activeGrantId || !removed.includes(activeGrantId)) {
    return { grants: kept, activeGrantId, removed };
  }
  const nextActive = Object.values(kept)
    .filter((grant) => grant.kind !== "temporary")
    .reduce<Grant | undefined>(
      (latest, grant) =>
        !latest || lastUsed(grant) > lastUsed(latest) ? grant : latest,
      undefined,
    );
  return { grants: kept, activeGrantId: nextActive?.id, removed };
}

export function withoutTemporaryGrantsAt<Grant extends StoredGrant>(
  grants: Record<string, Grant>,
  folder: string,
  platform: NodeJS.Platform = process.platform,
): { grants: Record<string, Grant>; removed: string[] } {
  const removed = Object.values(grants)
    .filter(
      (grant) =>
        grant.kind === "temporary" &&
        sameContentFolderPath(grant.path, folder, platform),
    )
    .map((grant) => grant.id);
  if (removed.length === 0) return { grants, removed };
  return { grants: withoutGrants(grants, removed), removed };
}

export function settleContentFilesGrants<Grant extends StoredGrant>(
  grants: Record<string, Grant>,
  storedActiveGrantId: string | undefined,
  folderState: (folder: string) => ContentFolderState,
  platform: NodeJS.Platform = process.platform,
): {
  grants: Record<string, Grant>;
  activeGrantId: string | undefined;
  removedAliases: string[];
  removedTemporary: string[];
} {
  const requested =
    storedActiveGrantId && storedActiveGrantId in grants
      ? storedActiveGrantId
      : undefined;
  const aliases = withoutTemporaryGrantAliases(grants, requested, platform);
  const removedTemporary = Object.values(aliases.grants)
    .filter(
      (grant) =>
        grant.kind === "temporary" && folderState(grant.path) === "gone",
    )
    .map((grant) => grant.id);
  const settled = removedTemporary.length
    ? withoutGrants(aliases.grants, removedTemporary)
    : aliases.grants;
  const activeGrantId =
    requested && aliases.removed.includes(requested)
      ? aliases.activeGrantId
      : requested && requested in settled
        ? requested
        : Object.keys(settled)[0];
  return {
    grants: settled,
    activeGrantId,
    removedAliases: aliases.removed,
    removedTemporary,
  };
}
