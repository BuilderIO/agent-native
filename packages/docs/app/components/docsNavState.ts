import { comparableDocsPath } from "./docs-locale";
import type { NavItem, NavSection } from "./docsNavItems";

function normalizePath(pathname: string) {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

export function isDocsNavItemActive(itemPath: string, pathname: string) {
  return (
    comparableDocsPath(normalizePath(pathname)) === comparableDocsPath(itemPath)
  );
}

function itemContainsActive(item: NavItem, pathname: string): boolean {
  return (
    Boolean(item.to && isDocsNavItemActive(item.to, pathname)) ||
    Boolean(item.children?.some((child) => itemContainsActive(child, pathname)))
  );
}

/** The section the page belongs to. The docs start page belongs to none. */
export function getActiveDocsNavSection(
  sections: NavSection[],
  pathname: string,
) {
  return sections.find((section) =>
    section.items.some((item) => itemContainsActive(item, pathname)),
  );
}

export function groupContainsActive(item: NavItem, pathname: string) {
  return Boolean(
    item.children?.some((child) => itemContainsActive(child, pathname)),
  );
}

export function isDocsNavGroupItem(item: NavItem) {
  return !item.to && Boolean(item.children?.length);
}

/** Ids of the groups to expand, outermost first, to reveal the active page. */
export function getActiveDocsNavGroupPath(
  items: NavItem[],
  pathname: string,
): string[] {
  for (const item of items) {
    if (!itemContainsActive(item, pathname)) continue;
    return isDocsNavGroupItem(item)
      ? [item.id, ...getActiveDocsNavGroupPath(item.children ?? [], pathname)]
      : [];
  }
  return [];
}
