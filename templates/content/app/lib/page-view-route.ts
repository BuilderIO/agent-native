const PAGE_VIEW_PATH = /(?:^|\/)view\/[^/]+\/*$/i;

export function isPageViewPath(pathname: string): boolean {
  return PAGE_VIEW_PATH.test(pathname);
}
