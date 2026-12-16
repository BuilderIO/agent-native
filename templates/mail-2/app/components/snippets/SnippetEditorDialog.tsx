import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import { actionErrorCode } from "../../lib/mail-action-hooks";
import { MailCircularLoader } from "../mail/mail-loading";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { defaultSnippetCreateRequestId } from "./snippet-create-identity";

export interface SnippetDraft {
  id?: string;
  requestId?: string;
  name: string;
  body: string;
}

export interface SnippetEditorLabels {
  create: string;
  edit: string;
  name: string;
  body: string;
  save: string;
  cancel: string;
  invalid: string;
  missingBody?: string;
  saveFailed: string;
  libraryFull: string;
  /** Shown instead of `invalid` when the body is over the save limit. */
  tooLong?: string;
  /** Asked when an edited snippet is dismissed without saving. */
  unsaved: {
    title: string;
    description?: string;
    save: string;
    dontSave: string;
  };
}

export interface SnippetEditorDialogProps {
  open: boolean;
  /**
   * Value the form starts with each time it opens: a fresh create draft that
   * carries its own request identity, an existing snippet being edited, or a
   * draft pre-filled from a message or the composer.
   */
  initialDraft: SnippetDraft | null;
  labels: SnippetEditorLabels;
  saving?: boolean;
  /** Identity factory for a new create draft; injected in tests. */
  createRequestId?: () => string;
  onSave: (snippet: SnippetDraft) => void | Promise<void>;
  onClose: () => void;
}

interface SnippetCreateAttempt {
  requestId: string;
  name: string;
  body: string;
  resolved: boolean;
}

// Match the save action's own limits before an attempt becomes immutable.
export const SNIPPET_NAME_LIMIT = 200;
export const SNIPPET_BODY_LIMIT = 20000;

const invalidName = (name: string) =>
  !name.trim() || name.trim().length > SNIPPET_NAME_LIMIT;
const invalidBody = (body: string) =>
  !body.trim() || body.trim().length > SNIPPET_BODY_LIMIT;
const bodyOverLimit = (body: string) => body.trim().length > SNIPPET_BODY_LIMIT;

const emptyDraft: SnippetDraft = { name: "", body: "" };
const snippetVariables = [
  "{first_name}",
  "{last_name}",
  "{full_name}",
  "{sender_first_name}",
  "{sender_last_name}",
  "{sender_full_name}",
] as const;

/**
 * The create / edit form for one saved snippet. It owns the field values, the
 * validation state and the create identity, and it is the same surface whether
 * it is opened from the snippet library or from a command in the palette, so
 * both entry points save through one path.
 */
export function SnippetEditorDialog({
  open,
  initialDraft,
  labels,
  saving = false,
  createRequestId = defaultSnippetCreateRequestId,
  onSave,
  onClose,
}: SnippetEditorDialogProps) {
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const nameFieldId = `mail2-snippet-name-${instanceId}`;
  const bodyFieldId = `mail2-snippet-body-${instanceId}`;
  const bodyLabelId = `mail2-snippet-body-label-${instanceId}`;
  const [draft, setDraft] = useState<SnippetDraft>(initialDraft ?? emptyDraft);
  const [invalid, setInvalid] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savingMutation, setSavingMutation] = useState(false);
  const [bodySelectionVersion, setBodySelectionVersion] = useState(0);
  const [confirmingClose, setConfirmingClose] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const bodySelectionRef = useRef<number | null>(null);
  const bodyFieldRef = useRef<HTMLTextAreaElement>(null);
  const savingMutationRef = useRef(false);
  const createAttemptRef = useRef<SnippetCreateAttempt | null>(null);
  const initialDraftRef = useRef<SnippetDraft | null>(initialDraft);
  initialDraftRef.current = initialDraft;
  const baselineRef = useRef<SnippetDraft>(initialDraft ?? emptyDraft);
  const wasOpenRef = useRef(false);

  // Each open starts from its own value; the parent may hand a new pre-filled
  // draft (from a message or the composer) every time the command runs.
  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;
    createAttemptRef.current = null;
    baselineRef.current = initialDraftRef.current ?? emptyDraft;
    setConfirmingClose(false);
    setDraft(initialDraftRef.current ?? emptyDraft);
    // A pre-filled body can arrive over the limit (it is copied whole, never
    // shortened on the way in), so say so before the user tries to save.
    setInvalid(bodyOverLimit(initialDraftRef.current?.body ?? ""));
    setSaveError(null);
  }, [open]);

  useLayoutEffect(() => {
    const selection = bodySelectionRef.current;
    const field = bodyFieldRef.current;
    if (selection === null || !field) return;

    bodySelectionRef.current = null;
    field.focus();
    field.setSelectionRange(selection, selection);
  }, [bodySelectionVersion]);

  function insertVariable(variable: string) {
    const field = bodyFieldRef.current;
    const start = field?.selectionStart ?? draft.body.length;
    const end = field?.selectionEnd ?? start;
    const body = `${draft.body.slice(0, start)}${variable}${draft.body.slice(end)}`;

    bodySelectionRef.current = start + variable.length;
    setBodySelectionVersion((version) => version + 1);
    setDraft((current) => ({ ...current, body }));
    setInvalid(
      (current) => current && (invalidName(draft.name) || invalidBody(body)),
    );
    setSaveError(null);
  }

  /**
   * Resolve the frozen first create intent (read-only on replay), then apply any
   * later edit as an explicit-id update of that same item. A failed update keeps
   * the resolved identity so a retry updates instead of replaying the create.
   */
  async function persistDraft(next: SnippetDraft) {
    if (next.id !== undefined) {
      await onSave(next);
      return;
    }

    let attempt = createAttemptRef.current;
    if (!attempt) {
      attempt = {
        requestId: next.requestId ?? createRequestId(),
        name: next.name,
        body: next.body,
        resolved: false,
      };
      createAttemptRef.current = attempt;
    }

    if (!attempt.resolved) {
      await onSave({
        requestId: attempt.requestId,
        name: attempt.name,
        body: attempt.body,
      });
      attempt.resolved = true;
    }

    if (next.name !== attempt.name || next.body !== attempt.body) {
      await onSave({ id: attempt.requestId, name: next.name, body: next.body });
    }
  }

  async function saveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || savingMutationRef.current) return;

    const next = { ...draft, name: draft.name.trim() };
    if (invalidName(next.name) || invalidBody(draft.body)) {
      setInvalid(true);
      return;
    }

    savingMutationRef.current = true;
    setSavingMutation(true);
    setSaveError(null);
    try {
      await persistDraft(next);
      createAttemptRef.current = null;
      onClose();
    } catch (error) {
      setSaveError(
        actionErrorCode(error) === "snippet-library-full"
          ? labels.libraryFull
          : labels.saveFailed,
      );
    } finally {
      savingMutationRef.current = false;
      setSavingMutation(false);
    }
  }

  const missingOnlyBody = !invalidName(draft.name) && !draft.body.trim();
  const dirty =
    draft.name !== baselineRef.current.name ||
    draft.body !== baselineRef.current.body;

  function requestClose() {
    if (saving || savingMutationRef.current) return;
    if (dirty) {
      setConfirmingClose(true);
      return;
    }
    setSaveError(null);
    onClose();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) requestClose();
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="mail2-snippet-editor"
        closeDisabled={saving || savingMutation}
      >
        <DialogTitle>{draft.id ? labels.edit : labels.create}</DialogTitle>
        <form
          className="mail2-snippet-editor-form"
          ref={formRef}
          onKeyDown={(event) => {
            if (
              event.key !== "Enter" ||
              (!event.metaKey && !event.ctrlKey) ||
              event.altKey ||
              event.repeat ||
              event.nativeEvent.isComposing
            ) {
              return;
            }

            event.preventDefault();
            event.currentTarget.requestSubmit();
          }}
          onSubmit={saveDraft}
        >
          <label htmlFor={nameFieldId}>{labels.name}</label>
          <Input
            autoFocus
            aria-invalid={invalid && invalidName(draft.name)}
            maxLength={SNIPPET_NAME_LIMIT}
            disabled={saving || savingMutation}
            id={nameFieldId}
            onChange={(event) => {
              const name = event.currentTarget.value;
              setDraft((current) => ({ ...current, name }));
              setInvalid(
                (current) =>
                  current && (invalidName(name) || invalidBody(draft.body)),
              );
              setSaveError(null);
            }}
            value={draft.name}
          />
          <label htmlFor={bodyFieldId} id={bodyLabelId}>
            {labels.body}
          </label>
          <div
            aria-labelledby={bodyLabelId}
            className="mail2-snippet-variable-options"
            role="group"
          >
            {snippetVariables.map((variable) => (
              <Button
                key={variable}
                onClick={() => insertVariable(variable)}
                disabled={saving || savingMutation}
                size="xs"
                type="button"
                variant="outline"
              >
                {variable}
              </Button>
            ))}
          </div>
          <Textarea
            aria-invalid={invalid && invalidBody(draft.body)}
            maxLength={SNIPPET_BODY_LIMIT}
            data-composer-field="body"
            disabled={saving || savingMutation}
            id={bodyFieldId}
            ref={bodyFieldRef}
            onChange={(event) => {
              const body = event.currentTarget.value;
              setDraft((current) => ({ ...current, body }));
              setInvalid(
                (current) =>
                  current && (invalidName(draft.name) || invalidBody(body)),
              );
              setSaveError(null);
            }}
            value={draft.body}
          />
          {invalid ? (
            <p className="mail2-snippet-editor-error" role="alert">
              {(missingOnlyBody && labels.missingBody) ||
                (bodyOverLimit(draft.body) && labels.tooLong) ||
                labels.invalid}
            </p>
          ) : null}
          {saveError ? (
            <p className="mail2-snippet-editor-error" role="alert">
              {saveError}
            </p>
          ) : null}
          <div className="mail2-snippet-editor-actions">
            <Button
              disabled={saving || savingMutation}
              onClick={requestClose}
              type="button"
              variant="ghost"
            >
              {labels.cancel}
            </Button>
            <Button
              aria-busy={saving || savingMutation}
              disabled={saving || savingMutation}
              type="submit"
            >
              {saving || savingMutation ? <MailCircularLoader inherit /> : null}
              {labels.save}
            </Button>
          </div>
        </form>
        <Dialog
          open={open && confirmingClose}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setConfirmingClose(false);
          }}
        >
          <DialogContent
            aria-describedby={undefined}
            overlayClassName="z-[281]"
            className="mail2-snippet-editor z-[282]"
          >
            <DialogTitle>{labels.unsaved.title}</DialogTitle>
            {labels.unsaved.description ? (
              <p>{labels.unsaved.description}</p>
            ) : null}
            <div className="mail2-snippet-editor-actions flex-wrap">
              <Button
                onClick={() => {
                  setConfirmingClose(false);
                  formRef.current?.requestSubmit();
                }}
                type="button"
              >
                {labels.unsaved.save}
              </Button>
              <Button
                onClick={() => setConfirmingClose(false)}
                type="button"
                variant="ghost"
              >
                {labels.cancel}
              </Button>
              <Button
                onClick={() => {
                  setConfirmingClose(false);
                  setSaveError(null);
                  onClose();
                }}
                type="button"
                variant="ghost"
              >
                {labels.unsaved.dontSave}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}
