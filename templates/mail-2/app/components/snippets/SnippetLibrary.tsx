import {
  IconBraces,
  IconPencil,
  IconPlus,
  IconSearch,
  IconTrash,
} from "@tabler/icons-react";
import { useId, useMemo, useRef, useState } from "react";

import { MailCircularLoader } from "../mail/mail-loading";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import {
  defaultSnippetCreateRequestId,
  startSnippetCreateDraft,
} from "./snippet-create-identity";
import { SnippetEditorDialog, type SnippetDraft } from "./SnippetEditorDialog";

import "./snippet-library.css";

export interface MailSnippet {
  id: string;
  name: string;
  body: string;
  sharedBy?: string;
  sends?: number;
  opens?: number;
  replies?: number;
  modifiedAt?: string;
  lastSentAt?: string;
}

export interface SnippetLibraryLabels {
  title: string;
  search: string;
  create: string;
  empty: string;
  noMatches: string;
  name: string;
  body: string;
  save: string;
  cancel: string;
  edit: string;
  insert: string;
  remove: string;
  removeTitle: string;
  removePrompt: string;
  invalid: string;
  saveFailed: string;
  libraryFull: string;
  removeFailed: string;
  unsaved: {
    title: string;
    description?: string;
    save: string;
    dontSave: string;
  };
}

export type { SnippetDraft } from "./SnippetEditorDialog";

export interface SnippetLibraryProps {
  snippets: readonly MailSnippet[];
  labels: SnippetLibraryLabels;
  onSave: (snippet: SnippetDraft) => void | Promise<void>;
  onRemove: (snippetId: string) => void | Promise<void>;
  onInsert?: (snippet: MailSnippet) => void;
  saving?: boolean;
  /**
   * Identity factory for a new create draft. Defaults to a safe UUID factory so
   * every caller gets idempotent creates; tests inject a deterministic value.
   */
  createRequestId?: () => string;
}

/** What the editor is open on: a new draft or one saved snippet. */
type SnippetEditorTarget = { kind: "create" | "edit"; draft: SnippetDraft };

export function SnippetLibrary({
  snippets,
  labels,
  onSave,
  onRemove,
  onInsert,
  saving = false,
  createRequestId = defaultSnippetCreateRequestId,
}: SnippetLibraryProps) {
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const titleId = `mail2-snippet-library-title-${instanceId}`;
  const deletePromptId = `mail2-snippet-delete-prompt-${instanceId}`;
  const [query, setQuery] = useState("");
  const [editorTarget, setEditorTarget] = useState<SnippetEditorTarget | null>(
    null,
  );
  const [pendingRemoval, setPendingRemoval] = useState<MailSnippet | null>(
    null,
  );
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [removingMutation, setRemovingMutation] = useState(false);
  const removingMutationRef = useRef(false);
  const filteredSnippets = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    if (!normalizedQuery) return snippets;

    return snippets.filter(({ name, body }) =>
      `${name}\n${body}`.toLocaleLowerCase().includes(normalizedQuery),
    );
  }, [query, snippets]);

  function startCreate() {
    setEditorTarget({
      kind: "create",
      draft: startSnippetCreateDraft(createRequestId),
    });
  }

  function startEdit(snippet: MailSnippet) {
    setEditorTarget({ kind: "edit", draft: snippet });
  }

  async function removeSnippet() {
    if (!pendingRemoval || removingMutationRef.current) return;
    removingMutationRef.current = true;
    setRemovingMutation(true);
    setRemoveError(null);
    try {
      await onRemove(pendingRemoval.id);
      setPendingRemoval(null);
    } catch {
      setRemoveError(labels.removeFailed);
    } finally {
      removingMutationRef.current = false;
      setRemovingMutation(false);
    }
  }

  return (
    <section className="mail2-snippet-library" aria-labelledby={titleId}>
      <header className="mail2-snippet-library-header">
        <h1 id={titleId}>{labels.title}</h1>
        <Button onClick={startCreate} type="button">
          <IconPlus aria-hidden="true" className="size-4" />
          {labels.create}
        </Button>
      </header>

      <div className="mail2-snippet-library-search">
        <IconSearch aria-hidden="true" className="size-4" />
        <Input
          aria-label={labels.search}
          onChange={(event) => setQuery(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Escape" &&
              !event.nativeEvent.isComposing &&
              query.length > 0
            ) {
              event.preventDefault();
              event.stopPropagation();
              setQuery("");
            }
          }}
          placeholder={labels.search}
          value={query}
        />
      </div>

      {filteredSnippets.length ? (
        <ul className="mail2-snippet-library-list">
          {filteredSnippets.map((snippet) => (
            <li className="mail2-snippet-library-item" key={snippet.id}>
              <div className="mail2-snippet-library-preview">
                <IconBraces aria-hidden="true" className="size-4 shrink-0" />
                <div className="mail2-snippet-library-copy">
                  <h2>{snippet.name}</h2>
                  <p>{snippet.body}</p>
                </div>
              </div>
              <div className="mail2-snippet-library-actions">
                {onInsert ? (
                  <Button
                    onClick={() => onInsert(snippet)}
                    type="button"
                    variant="outline"
                  >
                    {labels.insert}
                  </Button>
                ) : null}
                <Button
                  aria-label={`${labels.edit}: ${snippet.name}`}
                  onClick={() => startEdit(snippet)}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  <IconPencil aria-hidden="true" className="size-4" />
                </Button>
                <Button
                  aria-label={`${labels.remove}: ${snippet.name}`}
                  onClick={() => {
                    setRemoveError(null);
                    setPendingRemoval(snippet);
                  }}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  <IconTrash aria-hidden="true" className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mail2-snippet-library-empty">
          {query.trim() ? labels.noMatches : labels.empty}
        </p>
      )}

      <SnippetEditorDialog
        createRequestId={createRequestId}
        initialDraft={editorTarget?.draft ?? null}
        labels={labels}
        onClose={() => setEditorTarget(null)}
        onSave={onSave}
        open={editorTarget !== null}
        saving={saving}
      />

      <Dialog
        open={pendingRemoval !== null}
        onOpenChange={(open) => {
          if (removingMutationRef.current) return;
          if (!open) {
            setPendingRemoval(null);
            setRemoveError(null);
          }
        }}
      >
        <DialogContent
          aria-describedby={deletePromptId}
          className="mail2-snippet-editor"
          closeDisabled={removingMutation}
        >
          <DialogTitle>{labels.removeTitle}</DialogTitle>
          <p id={deletePromptId}>{labels.removePrompt}</p>
          {removeError ? (
            <p className="mail2-snippet-editor-error" role="alert">
              {removeError}
            </p>
          ) : null}
          <div className="mail2-snippet-editor-actions">
            <Button
              disabled={removingMutation}
              onClick={() => {
                if (removingMutationRef.current) return;
                setPendingRemoval(null);
                setRemoveError(null);
              }}
              type="button"
              variant="ghost"
            >
              {labels.cancel}
            </Button>
            <Button
              aria-busy={removingMutation}
              disabled={removingMutation}
              onClick={() => void removeSnippet()}
              type="button"
              variant="destructive"
            >
              {removingMutation ? <MailCircularLoader inherit /> : null}
              {labels.remove}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
