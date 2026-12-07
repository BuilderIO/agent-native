import { useActionMutation } from "@agent-native/core/client/hooks";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";

import type { DesignFile } from "@/pages/design-editor/types";

export interface DetachInstanceMenuActionArgs {
  activeContent: string;
  activeFile: DesignFile;
  activeFileId: string | null;
  detachComponentInstanceMutation: ReturnType<
    typeof useActionMutation<undefined, undefined, "detach-component-instance">
  >;
  handleComponentPropApplied: (
    fileId: string,
    nextContent: string,
    updatedAt?: string,
  ) => void;
  id: string | undefined;
  selectedComponentNodeId: string | undefined;
  t: (key: string, options?: Record<string, unknown>) => string;
}

export function runDetachInstanceMenuAction({
  activeContent,
  activeFile,
  activeFileId,
  detachComponentInstanceMutation,
  handleComponentPropApplied,
  id,
  selectedComponentNodeId,
  t,
}: DetachInstanceMenuActionArgs) {
  if (!id || !selectedComponentNodeId) return;
  detachComponentInstanceMutation.mutate(
    {
      designId: id,
      nodeId: selectedComponentNodeId,
      fileId: activeFileId ?? undefined,
      ...(activeContent
        ? {
            source: {
              currentContent: activeContent,
              ...(activeFile?.updatedAt
                ? { revision: activeFile.updatedAt }
                : {}),
            },
          }
        : {}),
    },
    {
      onSuccess: (result: {
        detached?: boolean;
        conflict?: boolean;
        ctaRequired?: boolean;
        error?: string;
        ctaMessage?: string;
        note?: string;
        fileId?: string;
        content?: string;
        updatedAt?: string;
      }) => {
        if (result.conflict || result.ctaRequired) {
          toast.add({
            type: "error",
            title:
              result.error ??
              result.ctaMessage ??
              t("designEditor.componentInstances.detachFailed"),
          });
          return;
        }
        if (result.detached) {
          toast.add({
            title: result.note ?? t("designEditor.componentInstances.detached"),
          });
          if (
            typeof result.fileId === "string" &&
            typeof result.content === "string"
          ) {
            handleComponentPropApplied(
              result.fileId,
              result.content,
              result.updatedAt,
            );
          }
        }
      },
      onError: (error) =>
        reportWriteFailure(error, {
          label: t("designEditor.componentInstances.detachFailed"),
        }),
    },
  );
}
