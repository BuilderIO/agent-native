import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import {
  getSampleSnippetMetrics,
  getSnippetMetricRate,
} from "./snippet-metrics-state";

export type SnippetMetricsLabels = {
  title: string;
  snippet: string;
  privateSnippet: string;
  teamSnippet: string;
  uses: string;
  opens: string;
  openRate: string;
  replies: string;
  replyRate: string;
};

export type SnippetMetricsDialogProps = {
  labels: SnippetMetricsLabels;
  onOpenChange: (open: boolean) => void;
  open: boolean;
};

export function SnippetMetricsDialog({
  labels,
  onOpenChange,
  open,
}: SnippetMetricsDialogProps) {
  const snippets = getSampleSnippetMetrics();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl" data-testid="sample-snippet-metrics">
        <DialogTitle>{labels.title}</DialogTitle>
        <div className="max-h-[70vh] overflow-auto">
          <table className="w-full min-w-[38rem] border-collapse text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="px-3 py-2 font-medium">{labels.snippet}</th>
                <th className="px-3 py-2 text-right font-medium">
                  {labels.uses}
                </th>
                <th className="px-3 py-2 text-right font-medium">
                  {labels.opens}
                </th>
                <th className="px-3 py-2 text-right font-medium">
                  {labels.openRate}
                </th>
                <th className="px-3 py-2 text-right font-medium">
                  {labels.replies}
                </th>
                <th className="px-3 py-2 text-right font-medium">
                  {labels.replyRate}
                </th>
              </tr>
            </thead>
            <tbody>
              {snippets.map((snippet) => (
                <tr className="border-b last:border-0" key={snippet.id}>
                  <th className="px-3 py-3 text-left font-medium">
                    {snippet.scope === "private"
                      ? labels.privateSnippet
                      : labels.teamSnippet}
                  </th>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {snippet.uses}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {snippet.opens}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {getSnippetMetricRate(snippet.opens, snippet.uses)}%
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {snippet.replies}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {getSnippetMetricRate(snippet.replies, snippet.uses)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
