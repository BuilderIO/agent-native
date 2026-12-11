import { actionErrorCode, callAction } from "@agent-native/core/client/hooks";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import type { Dispatch, RefObject, SetStateAction } from "react";

import { sanitizeLocalhostSourceSnapshotHtml } from "@/components/design/design-canvas/external-preview";
import type { LocalhostWriteConsentPayload } from "@/components/design/LocalhostWriteConsentDialog";
import {
  NO_LOCALHOST_CONNECTION_MESSAGE,
  NO_LOCALHOST_WRITE_CONTENT_MESSAGE,
  NO_LOCALHOST_WRITE_PATH_MESSAGE,
} from "@/pages/design-editor/editor-constants";
import { resolveLocalhostSourceWriteContent } from "@/pages/design-editor/editor-state";

import type {
  LiveScreenSnapshot,
  LocalhostSourceRevision,
} from "../command-types";

export interface ApplyToSourceArgs {
  activeLocalhostConnectionId: string;
  activeLocalhostRelPath: string | undefined;
  snapshot: LiveScreenSnapshot | undefined;
  onWritten: (previous: LocalhostSourceRevision, versionHash: string) => void;
  canEditDesign: boolean;
  id: string | undefined;
  latestActiveContentRef: RefObject<string | null>;
  requestLocalhostWrite: (opts: {
    files: string[];
    onGranted: LocalhostWriteConsentPayload["onGranted"];
    onCancel?: () => void;
  }) => void;
  setApplyToSourcePending: Dispatch<SetStateAction<boolean>>;
  stripEditorOnlyAttributes: (html: string) => string;
  t: (key: string, options?: Record<string, unknown>) => string;
}

export function runApplyToSource({
  activeLocalhostConnectionId,
  activeLocalhostRelPath,
  snapshot,
  onWritten,
  canEditDesign,
  id,
  latestActiveContentRef,
  requestLocalhostWrite,
  setApplyToSourcePending,
  stripEditorOnlyAttributes,
  t,
}: ApplyToSourceArgs) {
  if (!id || !canEditDesign) return;
  if (!activeLocalhostConnectionId) {
    toast.add({ type: "error", title: NO_LOCALHOST_CONNECTION_MESSAGE });
    return;
  }
  if (!activeLocalhostRelPath) {
    toast.add({ type: "error", title: NO_LOCALHOST_WRITE_PATH_MESSAGE });
    return;
  }
  const relPath = activeLocalhostRelPath;
  const connectionId = activeLocalhostConnectionId;
  const ext = (relPath.match(/\.[^.]+$/) ?? [])[0]?.toLowerCase() ?? "";
  const rawContent = resolveLocalhostSourceWriteContent({
    extension: ext,
    persistedContent: latestActiveContentRef.current,
    liveSnapshotHtml: snapshot?.html,
  });
  if (!rawContent) {
    toast.add({ type: "error", title: NO_LOCALHOST_WRITE_CONTENT_MESSAGE });
    return;
  }
  const content =
    ext === ".html" || ext === ".htm"
      ? stripEditorOnlyAttributes(
          sanitizeLocalhostSourceSnapshotHtml(rawContent),
        )
      : rawContent;

  const revision = snapshot?.sourceRevision;
  if (
    !revision ||
    revision.designId !== id ||
    revision.connectionId !== connectionId ||
    revision.path !== relPath ||
    !/^[a-f0-9]{64}$/i.test(revision.versionHash)
  ) {
    toast.add({
      type: "error",
      title: snapshot?.sourceReadError
        ? t("designEditor.applyToSourceError", {
            message: snapshot.sourceReadError,
          })
        : t("designEditor.applyToSourceConflict", { path: relPath }),
    });
    return;
  }

  requestLocalhostWrite({
    files: [relPath],
    onGranted: () => {
      void (async () => {
        setApplyToSourcePending(true);
        try {
          const result = await callAction<{
            designId: string;
            relPath: string;
            written: boolean;
            versionHash?: string;
          }>("write-local-file", {
            designId: id,
            connectionId,
            relPath,
            content,
            expectedVersionHash: revision.versionHash,
            requireExpectedVersionHash: true,
          });
          if (
            result.written !== true ||
            result.designId !== id ||
            result.relPath !== relPath ||
            !result.versionHash ||
            !/^[a-f0-9]{64}$/i.test(result.versionHash)
          ) {
            toast.add({
              type: "error",
              title: t("designEditor.applyToSourceConflict", { path: relPath }),
            });
            return;
          }
          onWritten(revision, result.versionHash);
          toast.add({
            type: "success",
            title: t("designEditor.appliedToSource", { path: relPath }),
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          if (actionErrorCode(err) === "local_file_version_conflict") {
            toast.add({
              type: "error",
              title: t("designEditor.applyToSourceConflict", { path: relPath }),
            });
          } else {
            toast.add({
              type: "error",
              title: t("designEditor.applyToSourceError", { message }),
            });
          }
        } finally {
          setApplyToSourcePending(false);
        }
      })();
    },
    onCancel: () => {
      setApplyToSourcePending(false);
    },
  });
}
