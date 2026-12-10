import { parseChangelog } from "@agent-native/toolkit/app/changelog";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { Link } from "@agent-native/toolkit/ui/base-ui/link";
import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import { Link as RouterLink } from "react-router";

import changelog from "../../../../CHANGELOG.md?raw";

const releases = parseChangelog(changelog);
const latestRelease = releases.length > 0 ? releases[0] : null;
const latestUpdates = latestRelease
  ? latestRelease.body
      .split(/\r?\n/)
      .filter((line) => line.startsWith("- "))
      .slice(0, 3)
      .map((line) => line.slice(2))
  : [];

export function WhatsNewPopover({
  label,
  viewAllLabel,
}: {
  label: string;
  viewAllLabel: string;
}) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            color="gray"
            data-design-whats-new-trigger
          />
        }
      >
        {label}
      </PopoverTrigger>
      <PopoverPopup
        side="top"
        align="end"
        sideOffset={8}
        data-design-whats-new-popover
        aria-label={label}
        className="w-80 max-w-[calc(100vw-2rem)] overflow-hidden p-0"
      >
        <h2 className="type-label-large border-b border-line-subtle px-3 py-2.5 text-fg">
          {label}
        </h2>
        <div
          data-design-whats-new-preview
          className="max-h-72 overflow-y-auto px-3 py-3"
        >
          {latestRelease ? (
            <div>
              <p className="type-label mb-2 text-fg-muted">
                {latestRelease.title}
              </p>
              <ul className="type-body flex list-disc flex-col gap-2 ps-4 text-fg marker:text-fg-muted">
                {latestUpdates.map((update) => (
                  <li key={update}>{update}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
        <div className="border-t border-line-subtle px-3 py-2">
          <Link
            render={
              <RouterLink
                to="/settings/whats-new"
                data-design-whats-new-view-all
              />
            }
          >
            {viewAllLabel}
          </Link>
        </div>
      </PopoverPopup>
    </Popover>
  );
}
