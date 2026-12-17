const reported = new WeakSet<object>();

export function markFailureReported(error: unknown): void {
  if (error !== null && typeof error === "object") reported.add(error);
}

export function isFailureReported(error: unknown): boolean {
  return error !== null && typeof error === "object" && reported.has(error);
}
