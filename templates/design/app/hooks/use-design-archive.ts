import { useActionMutation } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

interface CachedDesignList {
  count?: number;
  totalCount?: number;
  totalPages?: number;
  hasMore?: boolean;
  pageSize?: number;
  page?: number;
  designs?: Array<{ id: string }>;
}

type MutateDesign = (
  variables: { id: string },
  options: {
    onSuccess: () => void;
    onError: () => void;
    onSettled: () => void;
  },
) => void;

const LIST_KEY = ["action", "list-designs"] as const;

export function useDesignArchive() {
  const t = useT();
  const queryClient = useQueryClient();
  const archiveMutation = useActionMutation("archive-design", {
    errorNotification: "shared",
  });
  const restoreMutation = useActionMutation("restore-design-from-archive", {
    errorNotification: "shared",
  });

  const run = useCallback(
    (id: string, mutate: MutateDesign, successTitle: string) => {
      const snapshots = queryClient.getQueriesData<CachedDesignList>({
        queryKey: LIST_KEY,
      });
      for (const [key, data] of snapshots) {
        const designs = data?.designs;
        if (!data || !designs?.some((design) => design.id === id)) continue;
        const totalCount = Math.max(
          (data.totalCount ?? data.count ?? designs.length) - 1,
          0,
        );
        const totalPages = Math.max(
          Math.ceil(totalCount / (data.pageSize ?? designs.length)),
          1,
        );
        queryClient.setQueryData<CachedDesignList>(key, {
          ...data,
          count: totalCount,
          totalCount,
          totalPages,
          hasMore: (data.page ?? 1) < totalPages,
          designs: designs.filter((design) => design.id !== id),
        });
      }
      mutate(
        { id },
        {
          onSuccess: () => toast.add({ type: "success", title: successTitle }),
          onError: () => {
            for (const [key, data] of snapshots) {
              queryClient.setQueryData(key, data);
            }
          },
          onSettled: () =>
            void queryClient.invalidateQueries({ queryKey: LIST_KEY }),
        },
      );
    },
    [queryClient],
  );

  return {
    archive: useCallback(
      (id: string) => run(id, archiveMutation.mutate, t("home.archivedToast")),
      [run, archiveMutation.mutate, t],
    ),
    restore: useCallback(
      (id: string) => run(id, restoreMutation.mutate, t("home.restoredToast")),
      [run, restoreMutation.mutate, t],
    ),
  };
}
