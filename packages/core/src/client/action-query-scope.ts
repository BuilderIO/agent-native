/**
 * Which action queries a change can reach. Queries and writes can name a whole
 * resource type or a single record as `type:id`; sync events carry those parts
 * separately. A query that names no resources has no known affected set, so
 * every scoped change still reaches it.
 */

export const ACTION_RESOURCES_META_KEY = "actionResources";

/**
 * A query that keeps itself current (its own change subscription and explicit
 * refetch) sets this so no write or sync event refetches it. Without it, a
 * write that names no resources refetches the read, and a second write cancels
 * that refetch while it is in flight, which the browser reports as
 * net::ERR_ABORTED.
 */
export const ACTION_SELF_REFRESHING_META_KEY = "actionSelfRefreshing";

export interface ActionScopedQuery {
  queryKey: readonly unknown[];
  meta?: Record<string, unknown> | undefined;
}

interface ActionQueryObserver {
  options?: { meta?: Record<string, unknown> | undefined } | undefined;
}

function actionQueryTagSets(query: ActionScopedQuery): unknown[][] | null {
  const observers = (
    query as ActionScopedQuery & {
      observers?: readonly ActionQueryObserver[] | undefined;
    }
  ).observers;
  const metas: Array<Record<string, unknown> | undefined> = [];
  if (Array.isArray(observers) && observers.length > 0) {
    for (const observer of observers) metas.push(observer?.options?.meta);
    if (query.meta && ACTION_RESOURCES_META_KEY in query.meta) {
      metas.push(query.meta);
    }
  } else {
    metas.push(query.meta);
  }
  const sets: unknown[][] = [];
  for (const meta of metas) {
    const tags = meta?.[ACTION_RESOURCES_META_KEY];
    // An observer without tags has an unknown affected set; invalidate it for
    // every scoped change rather than trusting another observer's narrow scope.
    if (!Array.isArray(tags) || tags.length === 0) return null;
    sets.push(tags);
  }
  return sets.length > 0 ? sets : null;
}

function actionQueryMatches(
  query: ActionScopedQuery,
  matches: (tag: string) => boolean,
): boolean {
  if (query.queryKey[0] !== "action") return false;
  if (query.meta?.[ACTION_SELF_REFRESHING_META_KEY] === true) return false;
  const sets = actionQueryTagSets(query);
  if (!sets) return true;
  return sets.some((tags) =>
    tags.some((tag) => typeof tag === "string" && matches(tag)),
  );
}

function localResourceType(tag: string): string {
  const separator = tag.indexOf(":");
  return separator === -1 ? tag : tag.slice(0, separator);
}

export function actionQueryAffectedByResources(
  query: ActionScopedQuery,
  changedResources: ReadonlySet<string>,
): boolean {
  return actionQueryMatches(query, (tag) => {
    const type = localResourceType(tag);
    const recordScoped = tag.includes(":");
    for (const changed of changedResources) {
      if (typeof changed !== "string") continue;
      if (changed === tag) return true;
      if (localResourceType(changed) !== type) continue;
      if (!recordScoped || !changed.includes(":")) return true;
    }
    return false;
  });
}

export interface ActionResourceChange {
  type: string;
  id?: string;
}

export function actionQueryAffectedByChanges(
  query: ActionScopedQuery,
  changes: readonly ActionResourceChange[],
): boolean {
  return actionQueryMatches(query, (tag) =>
    changes.some(({ type, id }) =>
      id
        ? tag === type || tag === `${type}:${id}`
        : tag === type || tag.startsWith(`${type}:`),
    ),
  );
}
