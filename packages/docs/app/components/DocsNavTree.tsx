import { IconChevronRight } from "@tabler/icons-react";
import { useEffect, useId, useState } from "react";
import { Link, useLocation } from "react-router";

import type { NavItem } from "./docsNavItems";
import {
  getActiveDocsNavGroupPath,
  groupContainsActive,
  isDocsNavGroupItem,
  isDocsNavItemActive,
} from "./docsNavState";

/** The pages inside one docs section, for the sidebar and the phone menu. */
export default function DocsNavTree({
  items,
  onNavigate,
}: {
  items: NavItem[];
  onNavigate?: () => void;
}) {
  const { pathname } = useLocation();
  const treeId = useId();
  const [openPath, setOpenPath] = useState<string[]>(() =>
    getActiveDocsNavGroupPath(items, pathname),
  );

  useEffect(() => {
    setOpenPath(getActiveDocsNavGroupPath(items, pathname));
  }, [items, pathname]);

  const renderItems = (list: NavItem[], depth: number, tabbable: boolean) => (
    <ul
      className={
        depth === 0 ? "docs-sidebar-section-items" : "docs-sidebar-subitems"
      }
    >
      {list.map((item) => {
        const isGroup = isDocsNavGroupItem(item);
        const active = Boolean(
          item.to && isDocsNavItemActive(item.to, pathname),
        );
        const groupOpen = isGroup ? openPath[depth] === item.id : true;
        const clipId = isGroup ? `${treeId}-${item.id}` : undefined;
        const linkClass = `sidebar-link${depth > 0 ? " sidebar-sublink" : ""}`;
        const style = item.draft
          ? { color: "var(--approaches-warn)" }
          : undefined;
        return (
          <li key={item.id}>
            {isGroup ? (
              <button
                type="button"
                className={`${linkClass} sidebar-group-trigger`}
                data-active-descendant={
                  groupContainsActive(item, pathname) ? "true" : undefined
                }
                aria-expanded={groupOpen}
                aria-controls={clipId}
                tabIndex={tabbable ? undefined : -1}
                onClick={() =>
                  setOpenPath((current) => [
                    ...current.slice(0, depth),
                    ...(current[depth] === item.id ? [] : [item.id]),
                  ])
                }
                style={style}
              >
                <span>{item.label}</span>
                <IconChevronRight
                  size={16}
                  stroke={1.75}
                  className={`docs-sidebar-chevron rtl:-scale-x-100${groupOpen ? " is-open" : ""}`}
                  aria-hidden="true"
                />
              </button>
            ) : (
              <Link
                data-an-prefetch={tabbable ? "viewport" : undefined}
                to={item.to ?? "/docs/"}
                className={`${linkClass}${active ? " is-active" : ""}`}
                aria-current={active ? "page" : undefined}
                tabIndex={tabbable ? undefined : -1}
                style={style}
                onClick={onNavigate}
              >
                {item.label}
              </Link>
            )}
            {item.children ? (
              <div
                id={clipId}
                className="docs-sidebar-section-items-clip"
                data-state={groupOpen ? "open" : "closed"}
                aria-hidden={groupOpen ? undefined : true}
                inert={groupOpen ? undefined : true}
              >
                {renderItems(item.children, depth + 1, tabbable && groupOpen)}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );

  return renderItems(items, 0, true);
}
