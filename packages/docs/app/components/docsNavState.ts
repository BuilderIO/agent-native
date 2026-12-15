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

export function sectionContainsActive(section: NavSection, pathname: string) {
  return section.items.some((item) => itemContainsActive(item, pathname));
}

export function groupContainsActive(item: NavItem, pathname: string) {
  return Boolean(
    item.children?.some((child) => itemContainsActive(child, pathname)),
  );
}

export function isDocsNavGroupItem(item: NavItem) {
  return !item.to && Boolean(item.children?.length);
}

export function docsNavGroupClipId(item: NavItem) {
  return `docs-sidebar-group-${item.id}`;
}

function findActiveGroupPath(
  items: NavItem[],
  pathname: string,
): string[] | null {
  for (const item of items) {
    if (item.to && isDocsNavItemActive(item.to, pathname)) return [];
    const nested = item.children
      ? findActiveGroupPath(item.children, pathname)
      : null;
    if (nested) return isDocsNavGroupItem(item) ? [item.id, ...nested] : nested;
  }
  return null;
}

/** Ids of the groups to expand, outermost first, to reveal the active page. */
export function getActiveDocsNavGroupPath(
  sections: NavSection[],
  pathname: string,
) {
  for (const section of sections) {
    const path = findActiveGroupPath(section.items, pathname);
    if (path) return path;
  }
  return [];
}

export function getActiveDocsNavGroupId(
  sections: NavSection[],
  pathname: string,
) {
  return getActiveDocsNavGroupPath(sections, pathname)[0] ?? null;
}

export function getActiveDocsNavSectionId(
  sections: NavSection[],
  pathname: string,
) {
  const activeSectionIndex = sections.findIndex((section) =>
    sectionContainsActive(section, pathname),
  );

  if (activeSectionIndex < 0 || sections.at(activeSectionIndex)?.open) {
    return null;
  }

  return sections[activeSectionIndex]?.id ?? null;
}
