import fs from "node:fs";
import path from "node:path";

interface StoredGrant {
  id: string;
  path: string;
  kind: "persistent" | "temporary";
  createdAt?: string;
  updatedAt?: string;
}

export function resolveContentFolderPath(folder: string | null): string | null {
  if (!folder) return null;
  const resolved = path.resolve(folder);
  if (path.parse(resolved).root === resolved) return null;
  try {
    const stat = fs.lstatSync(resolved);
    return stat.isDirectory() && !stat.isSymbolicLink() ? resolved : null;
  } catch {
    // coercion-ok: a path this process can't stat is not a usable folder.
    return null;
  }
}

function lastUsed(grant: StoredGrant): string {
  return grant.updatedAt ?? grant.createdAt ?? "";
}

export function withoutTemporaryGrantAliases<Grant extends StoredGrant>(
  grants: Record<string, Grant>,
  activeGrantId: string | undefined,
): {
  grants: Record<string, Grant>;
  activeGrantId: string | undefined;
  removed: string[];
} {
  const temporaryPaths = new Set(
    Object.values(grants)
      .filter((grant) => grant.kind === "temporary")
      .map((grant) => grant.path),
  );
  const removed = Object.values(grants)
    .filter(
      (grant) => grant.kind !== "temporary" && temporaryPaths.has(grant.path),
    )
    .map((grant) => grant.id);
  if (removed.length === 0) return { grants, activeGrantId, removed };
  const kept = Object.fromEntries(
    Object.entries(grants).filter(([id]) => !removed.includes(id)),
  ) as Record<string, Grant>;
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
): { grants: Record<string, Grant>; removed: string[] } {
  const resolved = path.resolve(folder);
  const removed = Object.values(grants)
    .filter((grant) => grant.kind === "temporary" && grant.path === resolved)
    .map((grant) => grant.id);
  if (removed.length === 0) return { grants, removed };
  return {
    grants: Object.fromEntries(
      Object.entries(grants).filter(([id]) => !removed.includes(id)),
    ) as Record<string, Grant>,
    removed,
  };
}
