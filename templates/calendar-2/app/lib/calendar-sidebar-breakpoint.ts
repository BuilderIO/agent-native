export function nextMobileSidebarVisibility(input: {
  wasMobile: boolean;
  isMobile: boolean;
}): boolean | undefined {
  if (input.wasMobile === input.isMobile) return undefined;
  return false;
}

export function isMobileSidebarOverlayOpen(input: {
  isMobile: boolean;
  sidebarVisible: boolean;
}): boolean {
  return input.isMobile && input.sidebarVisible;
}
