import type { CollabUser } from "@agent-native/core/client/collab";

/** One avatar per person, even when they appear in more than one presence list. */
export function mergePresenceUsers(
  ...lists: ReadonlyArray<readonly CollabUser[] | undefined>
): CollabUser[] {
  const seen = new Set<string>();
  const merged: CollabUser[] = [];
  for (const user of lists.flatMap((list) => list ?? [])) {
    const key = user.email.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(user);
  }
  return merged;
}

export function viewingScreenNames(
  others: ReadonlyArray<{
    user: { email: string };
    presence: Record<string, unknown>;
  }>,
  files: ReadonlyArray<{ id: string; name: string }>,
): Record<string, string> {
  const names: Record<string, string> = {};
  for (const other of others) {
    const viewport = other.presence.viewport as
      | { fileId?: unknown }
      | null
      | undefined;
    const fileId =
      typeof viewport?.fileId === "string" ? viewport.fileId : null;
    const name = files.find((file) => file.id === fileId)?.name;
    if (name) names[other.user.email.trim().toLowerCase()] = name;
  }
  return names;
}
