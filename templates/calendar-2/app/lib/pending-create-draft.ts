const draftIds = new WeakMap<object, string>();
const draftMutationIds = new WeakMap<object, string>();

export function draftClientMutationId(
  draft: object | null,
  createId: () => string,
): string {
  if (!draft) return createId();
  const existing = draftMutationIds.get(draft);
  if (existing) return existing;
  const next = createId();
  draftMutationIds.set(draft, next);
  return next;
}

export function draftClientEventId(
  draft: object | null,
  createId: () => string,
): string {
  if (!draft) return createId();
  const existing = draftIds.get(draft);
  if (existing) return existing;
  const next = createId();
  draftIds.set(draft, next);
  return next;
}
