export type SchedulingDraftGuard = () => Promise<boolean>;

let guard: SchedulingDraftGuard | null = null;

export function claimSchedulingDraftGuard(
  next: SchedulingDraftGuard,
): () => void {
  guard = next;
  return () => {
    if (guard === next) guard = null;
  };
}

export function confirmLeaveSchedulingDraft(): Promise<boolean> {
  return guard ? guard() : Promise.resolve(true);
}
