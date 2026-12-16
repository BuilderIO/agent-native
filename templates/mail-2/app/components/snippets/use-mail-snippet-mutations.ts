import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

import { useActionMutation } from "../../lib/mail-action-hooks";
import type { SnippetDraft } from "./SnippetEditorDialog";

const MAIL_SNIPPETS_QUERY_KEY = ["action", "list-mail-snippets"] as const;

/**
 * The one save path for saved snippets. The library, the settings page and the
 * palette's Create Snippet commands all save through here, so the editor's
 * retry contract holds on every entry point: an explicit `id` is an update of
 * that snippet, and only a draft without an id is a create (with the frozen
 * request identity when the editor still holds one).
 */
export function useMailSnippetMutations(): {
  saveMailSnippet: (draft: SnippetDraft) => Promise<void>;
  removeMailSnippet: (snippetId: string) => Promise<void>;
  recordSnippetUse: (snippetId: string) => Promise<void>;
} {
  const queryClient = useQueryClient();
  const save = useActionMutation("save-mail-snippet");
  const remove = useActionMutation("delete-mail-snippet");
  const record = useActionMutation("record-mail-snippet-use");

  return useMemo(
    () => ({
      async saveMailSnippet(draft: SnippetDraft) {
        const name = draft.name.trim();
        const body = draft.body.trim();
        if (!name || !body) {
          throw new TypeError("A snippet needs a name and body.");
        }
        const requestId =
          "requestId" in draft && typeof draft.requestId === "string"
            ? draft.requestId
            : undefined;
        return save
          .mutateAsync(
            draft.id
              ? { id: draft.id, name, body }
              : { name, body, ...(requestId ? { requestId } : {}) },
          )
          .then(() =>
            queryClient.invalidateQueries({
              queryKey: MAIL_SNIPPETS_QUERY_KEY,
            }),
          );
      },
      async removeMailSnippet(snippetId: string) {
        return remove.mutateAsync({ id: snippetId }).then(() =>
          queryClient.invalidateQueries({
            queryKey: MAIL_SNIPPETS_QUERY_KEY,
          }),
        );
      },
      async recordSnippetUse(snippetId: string) {
        return record.mutateAsync({ id: snippetId }).then(() =>
          queryClient.invalidateQueries({
            queryKey: MAIL_SNIPPETS_QUERY_KEY,
          }),
        );
      },
    }),
    [queryClient, record, remove, save],
  );
}
