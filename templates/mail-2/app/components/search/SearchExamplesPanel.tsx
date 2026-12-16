import "./search-examples-panel.css";
import {
  IconCalendar,
  IconGift,
  IconHelpCircle,
  IconSettings,
  IconUserPlus,
} from "@tabler/icons-react";
import type { ReactNode } from "react";

import { useMailHouseRoot } from "../../house/mail-house";

export interface SearchExample {
  query: string;
  meaning: string;
}

export const DEFAULT_SEARCH_EXAMPLES: readonly SearchExample[] = [
  { query: "from:alex", meaning: "from Alex" },
  { query: "to:jamie", meaning: "to Jamie" },
  { query: '"launch plan"', meaning: 'contains "launch plan"' },
  { query: "has:attachment", meaning: "with attachments" },
  { query: "subject:plan", meaning: 'subject contains "plan"' },
  { query: "in:sent", meaning: "in Sent" },
  { query: "in:inbox", meaning: "in the Inbox" },
  { query: "-in:inbox", meaning: "not in the Inbox" },
  { query: "label:work", meaning: "in this label" },
  { query: "is:unread", meaning: "unread conversations" },
  { query: "is:starred", meaning: "starred conversations" },
  { query: "is:important", meaning: "important conversations" },
  { query: "before:2026/01/01", meaning: "before January 2026" },
  { query: "after:2026/01/01", meaning: "January 2026 or later" },
  { query: "older_than:3d", meaning: "more than 3 days ago" },
  { query: "newer_than:1m", meaning: "1 month ago or later" },
];

export type SearchExamplesFooterActionId =
  | "team"
  | "gift"
  | "help"
  | "calendar"
  | "settings";

export interface SearchExamplesFooterAction {
  ariaLabel: string;
  onActivate: () => void;
}

interface SearchExamplesPanelProps {
  title: string;
  examples: readonly SearchExample[];
  footerLabel?: string;
  badgeCount?: number | string;
  footerActions?: Partial<
    Record<SearchExamplesFooterActionId, SearchExamplesFooterAction>
  >;
}

export function SearchExamplesPanel({
  title,
  examples,
  footerLabel,
  badgeCount,
  footerActions,
}: SearchExamplesPanelProps) {
  const houseRoot = useMailHouseRoot("overlay");
  const renderFooterAction = (
    id: SearchExamplesFooterActionId,
    className: string,
    content: ReactNode,
  ) => {
    const action = footerActions?.[id];
    return action ? (
      <button
        type="button"
        aria-label={action.ariaLabel}
        className={className}
        onClick={action.onActivate}
      >
        {content}
      </button>
    ) : (
      <span aria-hidden="true" className={className}>
        {content}
      </span>
    );
  };

  return (
    <aside {...houseRoot} aria-label={title} className="mail-search-examples">
      <header className="mail-search-examples__header">
        <div className="mail-search-examples__title">{title}</div>
      </header>
      {badgeCount !== undefined ? (
        <span className="mail-search-examples__badge">{badgeCount}</span>
      ) : null}
      <div className="mail-search-examples__list">
        {examples.map(({ query, meaning }) => (
          <div
            className="mail-search-examples__row"
            key={`${query}-${meaning}`}
          >
            <span className="mail-search-examples__query">{query}</span>
            <span className="mail-search-examples__meaning">{meaning}</span>
          </div>
        ))}
      </div>
      {footerLabel ? (
        <footer className="mail-search-examples__footer">
          {renderFooterAction(
            "team",
            "mail-search-examples__team",
            <>
              <span className="mail-search-examples__team-label">
                {footerLabel}
              </span>
              <IconUserPlus
                aria-hidden="true"
                className="mail-search-examples__team-icon"
              />
            </>,
          )}
          <div className="mail-search-examples__actions">
            {renderFooterAction(
              "gift",
              "mail-search-examples__action mail-search-examples__action--gift",
              <IconGift aria-hidden="true" />,
            )}
            {renderFooterAction(
              "help",
              "mail-search-examples__action mail-search-examples__action--help",
              <IconHelpCircle aria-hidden="true" />,
            )}
            {renderFooterAction(
              "calendar",
              "mail-search-examples__action mail-search-examples__action--calendar",
              <>
                <IconCalendar aria-hidden="true" />
                <span>{new Date().getDate()}</span>
              </>,
            )}
            {renderFooterAction(
              "settings",
              "mail-search-examples__action mail-search-examples__action--settings",
              <IconSettings aria-hidden="true" />,
            )}
          </div>
        </footer>
      ) : null}
    </aside>
  );
}
