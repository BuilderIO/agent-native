import { parseChangelog } from "@agent-native/toolkit/app/changelog";
import { ReaderIcon } from "@radix-ui/react-icons";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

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
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="design-focus-ring text-muted-foreground hover:text-foreground"
              aria-label={label}
              data-design-whats-new-trigger
            >
              <ReaderIcon className="design-ui-icon" aria-hidden="true" />
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="top">{label}</TooltipContent>
      </Tooltip>
      <PopoverContent
        side="top"
        align="end"
        sideOffset={8}
        data-design-whats-new-popover
        aria-label={label}
        className="w-80 max-w-[calc(100vw-2rem)] overflow-hidden p-0"
      >
        <h2 className="border-b border-border px-3 py-2.5 text-sm font-semibold text-foreground">
          {label}
        </h2>
        <div
          data-design-whats-new-preview
          className="max-h-72 overflow-y-auto px-3 py-3"
        >
          {latestRelease ? (
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                {latestRelease.title}
              </p>
              <ul className="list-disc space-y-2 ps-4 text-sm leading-5 text-foreground marker:text-muted-foreground">
                {latestUpdates.map((update) => (
                  <li key={update}>{update}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
        <div className="border-t border-border px-3 py-2">
          <Button asChild variant="link" size="sm">
            <Link to="/settings/whats-new" data-design-whats-new-view-all>
              {viewAllLabel}
            </Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
