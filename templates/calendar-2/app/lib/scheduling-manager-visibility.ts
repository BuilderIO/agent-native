export interface SchedulingManagerVisibilityInput {
  panelOpen: boolean;
  pinned: boolean;
  linkId: string | null;
  createRequest: number;
}

export function schedulingManagerVisible({
  panelOpen,
  pinned,
  linkId,
  createRequest,
}: SchedulingManagerVisibilityInput): boolean {
  if (!panelOpen) return false;
  return pinned || (linkId === null && createRequest === 0);
}
