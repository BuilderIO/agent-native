import { useT } from "@agent-native/core/client/i18n";
import type {
  CalendarSchedulingLink,
  SchedulingLinkInput,
  SchedulingLinkPatch,
} from "@shared/calendar-scheduling";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { LazyCalendarSchedulingPanel } from "@/components/calendars/LazyCalendarSchedulingPanel";
import type { CalendarSchedulingPanelProps } from "@/components/CalendarSchedulingPanel";
import {
  actionErrorMessage,
  useActionMutation,
  useActionQuery,
  useSession,
} from "@/lib/calendar-action-hooks";

type SchedulingMutation =
  | { operation: "create"; link: SchedulingLinkInput }
  | { operation: "update"; id: string; patch: SchedulingLinkPatch }
  | { operation: "delete"; id: string };

export type CalendarSchedulingPanelContainerProps = Pick<
  CalendarSchedulingPanelProps,
  | "calendar"
  | "hourCycle"
  | "calendars"
  | "conflictPreferences"
  | "onConflictPreferencesChange"
  | "selectedLinkId"
  | "linkIntent"
  | "createRequest"
  | "createType"
  | "onCreateDraftOpened"
  | "onBeforeCreate"
  | "monthView"
  | "onSelectLink"
  | "onClose"
>;

export function CalendarSchedulingPanelContainer(
  props: CalendarSchedulingPanelContainerProps,
) {
  const session = useSession();
  const t = useT();
  const queryClient = useQueryClient();
  const [mutationError, setMutationError] = useState<string | null>(null);
  const ownerEmail = session.session?.email ?? null;
  const authenticated =
    session.status === "authenticated" && ownerEmail !== null;
  const linksQuery = useActionQuery(
    "list-scheduling-links",
    {},
    { enabled: authenticated, queryKeyScope: [ownerEmail] },
  );
  const linksQueryKey = [
    "action",
    "list-scheduling-links",
    {},
    ownerEmail,
  ] as const;
  const mutation = useActionMutation<
    CalendarSchedulingLink | { deleted: true; id: string },
    SchedulingMutation
  >("manage-scheduling-link", {
    skipActionQueryInvalidation: true,
    beforeInvalidate: (result) => {
      const links =
        queryClient.getQueryData<CalendarSchedulingLink[]>(linksQueryKey);
      if (!links) {
        void queryClient.invalidateQueries({
          queryKey: linksQueryKey,
          exact: true,
        });
        return;
      }

      queryClient.setQueryData<CalendarSchedulingLink[]>(linksQueryKey, () => {
        if ("deleted" in result) {
          return links.filter((link) => link.id !== result.id);
        }
        return [result, ...links.filter((link) => link.id !== result.id)].sort(
          (a, b) => b.updatedAt.localeCompare(a.updatedAt),
        );
      });
    },
  });

  const runMutation = async (input: SchedulingMutation) => {
    setMutationError(null);
    try {
      return await mutation.mutateAsync(input);
    } catch (error) {
      const deleting = input.operation === "delete";
      const message =
        actionErrorMessage(error) ??
        t(
          deleting
            ? "calendarStudio.scheduling.deleteError"
            : "calendarStudio.scheduling.actionError",
        );
      if (!deleting) setMutationError(message);
      throw new Error(message);
    }
  };

  const authError = authenticated
    ? null
    : session.status === "unauthenticated"
      ? t("calendarStudio.scheduling.signIn")
      : null;

  return (
    <LazyCalendarSchedulingPanel
      {...props}
      userName={session.session?.name ?? null}
      links={(linksQuery.data as CalendarSchedulingLink[] | undefined) ?? []}
      loading={session.status === "loading" || linksQuery.isLoading}
      error={
        mutationError ??
        (linksQuery.isError
          ? (actionErrorMessage(linksQuery.error) ??
            t("calendarStudio.scheduling.loadError"))
          : authError)
      }
      saving={mutation.isPending}
      onCreate={async (link) => {
        const result = await runMutation({ operation: "create", link });
        return "id" in (result ?? {}) ? result.id : undefined;
      }}
      onUpdate={async (id, patch) => {
        await runMutation({ operation: "update", id, patch });
      }}
      onDelete={async (id) => {
        await runMutation({ operation: "delete", id });
      }}
    />
  );
}
