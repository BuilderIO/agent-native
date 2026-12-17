import { sonnerToast } from "@/components/ui/sonner";
import { useCallback } from "react";

import { useActionQuery } from "@/lib/calendar-action-hooks";
import { classifyCalendarBlockResult } from "@/lib/calendar-block-result";

import { useCalendarActionMutation } from "./useCalendarActionMutation";

export interface CalendarBlockRule {
  id: string;
  sourceCalendarId: string;
  destinationCalendarId: string;
  details: "include-details" | "busy-only";
}

type BlockRuleListResult = { rules: CalendarBlockRule[] };

type BlockRuleMutationInput = {
  operation: "block" | "remove";
  scope: "all-events";
  sourceCalendarId: string;
  destinationCalendarId: string;
  details?: "include-details" | "busy-only";
};

export type CalendarBlockRulesState = ReturnType<typeof useCalendarBlockRules>;

/**
 * The signed-in user's calendar-pair blocking rules, with the one write the sidebar menu needs:
 * turning a source calendar's blocking onto a destination on or off.
 */
export function useCalendarBlockRules({
  failedTitle,
  noneBlockedTitle = failedTitle,
  incompleteTitle = failedTitle,
}: {
  failedTitle: string;
  noneBlockedTitle?: string;
  incompleteTitle?: string;
}) {
  // A stale-by-default read refetched on a later mount during first load, without the
  // foreground header. Only this read's own writes change it, and the sync predicate invalidates those.
  const query = useActionQuery<BlockRuleListResult>(
    "list-calendar-block-rules",
    {},
    { staleTime: Infinity },
  );
  const mutation = useCalendarActionMutation<unknown, BlockRuleMutationInput>(
    "manage-event-block",
    {
      onError: () => sonnerToast.error(failedTitle),
      onSuccess: (result, variables) => {
        if (variables.operation === "remove") {
          const failed = (result as { failedBlocks?: number } | undefined)
            ?.failedBlocks;
          if (failed) sonnerToast.error(failedTitle);
          return;
        }
        const { kind } = classifyCalendarBlockResult(result);
        if (kind === "partial") sonnerToast.warning(incompleteTitle);
        else if (kind !== "success") sonnerToast.error(noneBlockedTitle);
      },
    },
  );
  const rules: CalendarBlockRule[] = query.data?.rules ?? [];

  const toggle = useCallback(
    (sourceCalendarId: string, destinationCalendarId: string) => {
      if (!query.data) {
        if (query.isError) sonnerToast.error(failedTitle);
        return;
      }
      const enabled = rules.some(
        (rule) =>
          rule.sourceCalendarId === sourceCalendarId &&
          rule.destinationCalendarId === destinationCalendarId,
      );
      mutation.mutate(
        enabled
          ? {
              operation: "remove",
              scope: "all-events",
              sourceCalendarId,
              destinationCalendarId,
            }
          : {
              operation: "block",
              scope: "all-events",
              sourceCalendarId,
              destinationCalendarId,
              details: "include-details",
            },
      );
    },
    [mutation, query.data, query.isError, rules, failedTitle],
  );

  return { rules, toggle };
}
