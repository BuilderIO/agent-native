export function isViewerQueryKeyScopeReady(
  viewerQueryKeyScope: readonly string[],
): boolean {
  const viewer = viewerQueryKeyScope[0];
  return Boolean(viewer) && viewer !== "anonymous";
}
