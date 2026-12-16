import { IconChartBar } from "@tabler/icons-react";

import { isSnippetMetricsQuery } from "../snippet-metrics-state";
import { CommandMenu } from "./palette-command-menu";

export type PaletteSnippetMetricsCommandProps = {
  label: string;
  onOpenMetrics: () => void;
  query: string;
};

export function PaletteSnippetMetricsCommand({
  label,
  onOpenMetrics,
  query,
}: PaletteSnippetMetricsCommandProps) {
  if (!isSnippetMetricsQuery(query) || !/\b(snippet|metric)/i.test(query)) {
    return null;
  }

  return (
    <CommandMenu.Group>
      <CommandMenu.Item
        className="mail-command-result-item mail-palette-result-row mail-palette-selected-thread-action"
        onSelect={onOpenMetrics}
        value={`${query} ${label}`}
      >
        <span
          aria-hidden="true"
          className="mail-palette-selected-thread-action-icon"
        >
          <IconChartBar size={18} stroke={1.8} />
        </span>
        <span className="mail-palette-selected-thread-action-label">
          {label}
        </span>
      </CommandMenu.Item>
    </CommandMenu.Group>
  );
}
