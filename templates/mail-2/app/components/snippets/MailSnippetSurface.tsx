import { useLocale, useT } from "@agent-native/core/client/i18n";
import { useOrg } from "@agent-native/core/client/org";
import { openSettingsPage } from "@agent-native/core/client/use-settings-shortcut";
import { canInviteOrgMembers } from "@agent-native/core/org/permissions";
import { BulkInviteForm } from "@agent-native/toolkit/app/org/BulkInviteForm";
import {
  IconArrowDown,
  IconPencil,
  IconSearch,
  IconTrash,
} from "@tabler/icons-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { MailHousePart } from "../../house/mail-house";
import {
  registerKeyHandler,
  type KeyDispatchInfo,
} from "../../lib/key-dispatcher";
import { actionErrorMessage } from "../../lib/mail-action-hooks";
import { AutoDismissMailNotification } from "../mail/AutoDismissMailNotification";
import { MailCircularLoader } from "../mail/mail-loading";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Skeleton } from "../ui/skeleton";
import { CREATE_SNIPPET_EVENT } from "./snippet-create-event";
import { defaultSnippetCreateRequestId } from "./snippet-create-identity";
import { DISCARD_SNIPPET_EVENT } from "./snippet-discard-event";
import { SnippetEditorDialog, type SnippetDraft } from "./SnippetEditorDialog";
import type { MailSnippet } from "./SnippetLibrary";
import { useMailSnippetMutations } from "./use-mail-snippet-mutations";
import { useMailSnippetList } from "./use-mail-snippets";

import "./mail-snippet-surface.css";

type EditorTarget = { kind: "create" | "edit"; draft: SnippetDraft };
type SnippetSortField = "sends" | "opens" | "replies";
type SnippetSort = {
  field: SnippetSortField;
  direction: "asc" | "desc";
};

/** Snippets the last discard removed, kept so Undo can save them again. */
type DiscardNotice = {
  key: number;
  snippets: Array<Pick<MailSnippet, "name" | "body">>;
  restoreFailed: boolean;
};

export function MailSnippetSurface() {
  const t = useT();
  const {
    snippets,
    loaded: snippetsLoaded,
    isError: snippetsError,
    error: snippetsLoadError,
    refetch: refetchSnippets,
  } = useMailSnippetList();
  const { saveMailSnippet, removeMailSnippet } = useMailSnippetMutations();
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const deleteTitleId = `mail2-snippet-delete-${instanceId}`;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sort, setSort] = useState<SnippetSort | null>(null);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const [editorTarget, setEditorTarget] = useState<EditorTarget | null>(null);
  const [pendingRemoval, setPendingRemoval] = useState<MailSnippet | null>(
    null,
  );
  const [inviteOpen, setInviteOpen] = useState(false);
  const orgQuery = useOrg();
  const org = orgQuery.isSuccess ? orgQuery.data : null;
  const canInvite = Boolean(org?.orgId && canInviteOrgMembers(org.role));
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const removingRef = useRef(false);
  const [discardNotice, setDiscardNotice] = useState<DiscardNotice | null>(
    null,
  );
  const discardKeyRef = useRef(0);
  const restoringRef = useRef(false);
  const restoreIdsRef = useRef(new WeakMap<object, string>());

  const copy = useMemo(
    () => ({
      title: t("mail.workspace.snippetSurface.title", {
        defaultValue: "Snippets",
      }),
      privateSnippets: t("mail.workspace.snippetSurface.private", {
        defaultValue: "Private Snippets",
      }),
      newPrivateSnippet: t("mail.workspace.snippetSurface.newPrivate", {
        defaultValue: "NEW PRIVATE SNIPPET",
      }),
      teamSnippets: t("mail.workspace.snippetSurface.team", {
        defaultValue: "Team Snippets",
      }),
      addToTeam: t("mail.workspace.snippetSurface.addToTeam", {
        defaultValue: "ADD TO TEAM",
      }),
      teamEmpty: t("mail.workspace.snippetSurface.teamEmpty", {
        defaultValue: "Want to share your snippet workflow?",
      }),
      sends: t("mail.workspace.snippetSurface.sends", {
        defaultValue: "Sends",
      }),
      opened: t("mail.workspace.snippetSurface.opened", {
        defaultValue: "Opened",
      }),
      replied: t("mail.workspace.snippetSurface.replied", {
        defaultValue: "Replied",
      }),
      author: t("mail.workspace.snippetSurface.author", {
        defaultValue: "Author",
      }),
      modified: t("mail.workspace.snippetSurface.modified", {
        defaultValue: "Modified",
      }),
      lastSent: t("mail.workspace.snippetSurface.lastSent", {
        defaultValue: "Last Sent",
      }),
      me: t("mail.workspace.snippetSurface.me", { defaultValue: "Me" }),
      unknown: t("mail.workspace.snippetSurface.unknown", {
        defaultValue: "—",
      }),
      description: t("mail.workspace.snippetSurface.description", {
        defaultValue:
          "Add a saved phrase, paragraph, or full email without retyping it.",
      }),
      shortcutCreate: t("mail.workspace.snippetSurface.shortcutCreate", {
        defaultValue: "Create Snippet",
      }),
      shortcutInline: t("mail.workspace.snippetSurface.shortcutInline", {
        defaultValue: "Use Snippet Inline",
      }),
      shortcutUse: t("mail.workspace.snippetSurface.shortcutUse", {
        defaultValue: "Use Snippet",
      }),
      search: t("mail.workspace.snippetSurface.search", {
        defaultValue: "Search Snippets",
      }),
      edit: t("mail.workspace.snippetSurface.edit", {
        defaultValue: "Edit Snippet",
      }),
      remove: t("mail.workspace.snippetSurface.remove", {
        defaultValue: "Delete snippet",
      }),
      removeTitle: t("mail.workspace.snippetSurface.removeTitle", {
        defaultValue: "Delete snippet?",
      }),
      removePrompt: t("mail.workspace.snippetSurface.removePrompt", {
        defaultValue: "This snippet will be permanently removed.",
      }),
      removeFailed: t("mail.workspace.snippetSurface.removeFailed", {
        defaultValue: "Couldn’t delete the snippet.",
      }),
      loadFailed: t("mail.workspace.snippetSurface.loadFailed", {
        defaultValue: "Couldn’t load Snippets.",
      }),
      discarded: t("mail.workspace.snippetSurface.discarded", {
        defaultValue: "Snippet discarded.",
      }),
      discardedMany: (count: number) =>
        t("mail.workspace.snippetSurface.discardedMany", {
          count,
          defaultValue: "{{count}} Snippets discarded.",
        }),
      restoreFailed: t("mail.workspace.snippetSurface.restoreFailed", {
        defaultValue: "Couldn’t restore the snippet.",
      }),
      undo: t("mail.compose.undo", { defaultValue: "Undo" }),
      cancel: t("mail.workspace.snippetSurface.cancel", {
        defaultValue: "Cancel",
      }),
      empty: t("mail.workspace.snippetSurface.empty", {
        defaultValue:
          "You currently have no Snippets. Hit C to create a Snippet!",
      }),
      noMatches: t("mail.workspace.snippetSurface.noMatches", {
        defaultValue: "No matching snippets",
      }),
    }),
    [t],
  );
  const locale = useLocale().locale;
  const formatSnippetTimestamp = (value: string | undefined) => {
    if (!value) return copy.unknown;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return copy.unknown;
    return new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  };
  const snippetRate = (count: number, sends: number) =>
    `${sends > 0 ? Math.round((count / sends) * 100) : 0}%`;

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    if (!needle) return snippets;
    return snippets.filter(({ name, body }) =>
      `${name}\n${body}`.toLocaleLowerCase().includes(needle),
    );
  }, [query, snippets]);

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    const direction = sort.direction === "asc" ? 1 : -1;
    return [...filtered].sort(
      (left, right) =>
        direction * ((left[sort.field] ?? 0) - (right[sort.field] ?? 0)),
    );
  }, [filtered, sort]);

  const selected =
    sorted.find((snippet) => snippet.id === selectedId) ?? sorted[0] ?? null;

  const toggleSort = (field: SnippetSortField) => {
    setSort((current) =>
      current?.field === field
        ? {
            field,
            direction: current.direction === "desc" ? "asc" : "desc",
          }
        : { field, direction: "desc" },
    );
  };

  function startCreate() {
    setEditorTarget({
      kind: "create",
      draft: { requestId: defaultSnippetCreateRequestId(), name: "", body: "" },
    });
  }

  function startEdit(snippet: MailSnippet | null) {
    if (!snippet) return;
    setEditorTarget({ kind: "edit", draft: snippet });
  }

  async function confirmRemove() {
    if (!pendingRemoval || removingRef.current) return;
    removingRef.current = true;
    setRemoving(true);
    setRemoveError(null);
    try {
      await removeMailSnippet(pendingRemoval.id);
      setPendingRemoval(null);
      if (selectedId === pendingRemoval.id) setSelectedId(null);
    } catch {
      setRemoveError(copy.removeFailed);
    } finally {
      removingRef.current = false;
      setRemoving(false);
    }
  }

  const keyHandlersRef = useRef({
    discard: () => {},
    create: () => {},
    openSearch: () => {},
    moveSelection: (_delta: number) => {},
    editSelected: () => {},
    modalOpen: false,
  });
  keyHandlersRef.current = {
    discard: () => {
      if (!selected || removingRef.current || pendingRemoval) return;
      removingRef.current = true;
      const id = selected.id;
      const removed = { name: selected.name, body: selected.body };
      void removeMailSnippet(id)
        .then(() => {
          setSelectedId((current) => (current === id ? null : current));
          discardKeyRef.current += 1;
          setDiscardNotice({
            key: discardKeyRef.current,
            snippets: [removed],
            restoreFailed: false,
          });
        })
        .catch(() => {
          setRemoveError(copy.removeFailed);
          setPendingRemoval(selected);
        })
        .finally(() => {
          removingRef.current = false;
        });
    },
    create: startCreate,
    openSearch: () => {
      setSearchOpen(true);
      requestAnimationFrame(() => searchRef.current?.focus());
    },
    moveSelection: (delta: number) => {
      if (filtered.length === 0) return;
      const currentIndex = selected
        ? filtered.findIndex((item) => item.id === selected.id)
        : 0;
      const baseIndex = currentIndex >= 0 ? currentIndex : 0;
      const nextIndex = Math.max(
        0,
        Math.min(filtered.length - 1, baseIndex + delta),
      );
      const nextItem = filtered[nextIndex];
      if (nextItem) setSelectedId(nextItem.id);
    },
    editSelected: () => startEdit(selected),
    modalOpen: editorTarget !== null || pendingRemoval !== null || inviteOpen,
  };
  useEffect(() => {
    const onDiscard = () => keyHandlersRef.current.discard();
    const onCreate = () => keyHandlersRef.current.create();
    const onKey = (event: KeyboardEvent, info: KeyDispatchInfo) => {
      if (
        info.overlayOpen ||
        keyHandlersRef.current.modalOpen ||
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing
      )
        return;
      const target = event.target instanceof Element ? event.target : null;
      if (
        target?.closest(
          'input, textarea, select, [contenteditable], [role="dialog"], [role="menu"]',
        )
      )
        return;
      const chord =
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey &&
        (event.key === "," || event.key === ".");
      const hash =
        event.key === "#" && !event.metaKey && !event.ctrlKey && !event.altKey;
      if (chord || hash) {
        event.preventDefault();
        keyHandlersRef.current.discard();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
        return;
      const lower = event.key.toLowerCase();
      if (lower === "c") {
        event.preventDefault();
        keyHandlersRef.current.create();
      } else if (event.key === "/") {
        event.preventDefault();
        keyHandlersRef.current.openSearch();
      } else if (lower === "j" || event.key === "ArrowDown") {
        event.preventDefault();
        keyHandlersRef.current.moveSelection(1);
      } else if (lower === "k" || event.key === "ArrowUp") {
        event.preventDefault();
        keyHandlersRef.current.moveSelection(-1);
      } else if (
        event.key === "Enter" &&
        !target?.closest("button, a, [role='button']")
      ) {
        event.preventDefault();
        keyHandlersRef.current.editSelected();
      }
    };
    window.addEventListener(CREATE_SNIPPET_EVENT, onCreate);
    window.addEventListener(DISCARD_SNIPPET_EVENT, onDiscard);
    const unregisterKey = registerKeyHandler(onKey);
    return () => {
      window.removeEventListener(CREATE_SNIPPET_EVENT, onCreate);
      window.removeEventListener(DISCARD_SNIPPET_EVENT, onDiscard);
      unregisterKey();
    };
  }, []);

  // Undo saves the removed snippets again. The save action only updates ids
  // that still exist, so a restored snippet is a new create with the same
  // name and body; its id is not preserved.
  async function restoreDiscarded(notice: DiscardNotice) {
    if (restoringRef.current) return;
    restoringRef.current = true;
    try {
      for (const snippet of notice.snippets) {
        let requestId = restoreIdsRef.current.get(snippet);
        if (!requestId) {
          requestId = defaultSnippetCreateRequestId();
          restoreIdsRef.current.set(snippet, requestId);
        }
        await saveMailSnippet({
          name: snippet.name,
          body: snippet.body,
          requestId,
        });
      }
      setDiscardNotice(null);
    } catch {
      setDiscardNotice({ ...notice, restoreFailed: true });
    } finally {
      restoringRef.current = false;
    }
  }

  const sortButton = (field: SnippetSortField, label: string) => {
    const direction = sort?.field === field ? sort.direction : null;
    return (
      <Button
        aria-label={label}
        aria-pressed={direction !== null}
        className="mail2-snippet-surface-sort"
        data-sort-direction={direction ?? undefined}
        data-sort-field={field}
        key={field}
        onClick={() => toggleSort(field)}
        size="sm"
        type="button"
        variant="ghost"
      >
        <span className="mail2-snippet-surface-sort-label">{label}</span>
        {direction ? (
          <IconArrowDown
            aria-hidden="true"
            className={`size-3${direction === "asc" ? " rotate-180" : ""}`}
          />
        ) : null}
      </Button>
    );
  };

  const columns = (
    <div className="mail2-snippet-surface-columns">
      {sortButton("sends", copy.sends)}
      {sortButton("opens", copy.opened)}
      {sortButton("replies", copy.replied)}
      <span>{copy.author}</span>
    </div>
  );

  const surface = (
    <section className="mail2-snippet-surface">
      <div className="mail2-snippet-surface-list">
        <header className="mail2-snippet-surface-header">
          <h1>{copy.title}</h1>
          <div className="mail2-snippet-surface-header-actions">
            <button
              aria-label={copy.edit}
              className="mail2-snippet-surface-icon"
              disabled={!selected}
              onClick={() => startEdit(selected)}
              type="button"
            >
              <IconPencil aria-hidden="true" className="size-4" />
            </button>
            <button
              aria-label={copy.remove}
              className="mail2-snippet-surface-icon"
              disabled={!selected}
              onClick={() => selected && setPendingRemoval(selected)}
              type="button"
            >
              <IconTrash aria-hidden="true" className="size-4" />
            </button>
            <button
              aria-expanded={searchOpen}
              aria-label={copy.search}
              className="mail2-snippet-surface-icon"
              onClick={() => {
                if (searchOpen) {
                  setSearchOpen(false);
                  setQuery("");
                } else {
                  setSearchOpen(true);
                  requestAnimationFrame(() => searchRef.current?.focus());
                }
              }}
              type="button"
            >
              <IconSearch aria-hidden="true" className="size-4" />
            </button>
          </div>
        </header>

        {searchOpen ? (
          <div className="mail2-snippet-surface-search">
            <Input
              aria-label={copy.search}
              onChange={(event) => setQuery(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key !== "Escape" || event.nativeEvent.isComposing)
                  return;
                event.preventDefault();
                event.stopPropagation();
                if (query.length > 0) {
                  setQuery("");
                } else {
                  setSearchOpen(false);
                }
              }}
              placeholder={copy.search}
              ref={searchRef}
              value={query}
            />
          </div>
        ) : null}

        <div className="mail2-snippet-surface-group">
          <div className="mail2-snippet-surface-group-head">
            <span className="mail2-snippet-surface-group-title">
              {copy.privateSnippets}
            </span>
            <button
              className="mail2-snippet-surface-link"
              onClick={startCreate}
              type="button"
            >
              {copy.newPrivateSnippet}
            </button>
            {columns}
          </div>
          {!snippetsLoaded && !snippetsError ? (
            <div
              className="grid gap-2 py-2"
              data-snippet-list-loading
              aria-busy="true"
            >
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : snippetsError && !snippetsLoaded ? (
            <div className="flex items-center justify-between gap-3 py-2">
              <p className="text-sm text-destructive" role="alert">
                {actionErrorMessage(snippetsLoadError) ?? copy.loadFailed}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void refetchSnippets()}
              >
                {t("mail.inbox.tryAgain")}
              </Button>
            </div>
          ) : filtered.length ? (
            <ul className="mail2-snippet-surface-rows">
              {sorted.map((snippet) => {
                const active = selected?.id === snippet.id;
                return (
                  <li key={snippet.id}>
                    <button
                      aria-current={active ? "true" : undefined}
                      className={`mail2-snippet-surface-row${active ? " is-active" : ""}`}
                      onClick={() => setSelectedId(snippet.id)}
                      type="button"
                    >
                      <span className="mail2-snippet-surface-name">
                        {snippet.name}
                      </span>
                      <span className="mail2-snippet-surface-body">
                        {snippet.body}
                      </span>
                      <span className="mail2-snippet-surface-metric">
                        {snippet.sends ?? 0}
                      </span>
                      <span className="mail2-snippet-surface-metric">
                        {snippetRate(snippet.opens ?? 0, snippet.sends ?? 0)}
                      </span>
                      <span className="mail2-snippet-surface-metric">
                        {snippetRate(snippet.replies ?? 0, snippet.sends ?? 0)}
                      </span>
                      <span className="mail2-snippet-surface-metric">
                        {copy.me}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mail2-snippet-surface-empty">
              {query.trim() ? copy.noMatches : copy.empty}
            </p>
          )}
        </div>

        <div className="mail2-snippet-surface-group">
          <div className="mail2-snippet-surface-group-head">
            <span className="mail2-snippet-surface-group-title">
              {copy.teamSnippets}
            </span>
            <button
              type="button"
              className="mail2-snippet-surface-link"
              onClick={() =>
                canInvite ? setInviteOpen(true) : openSettingsPage("team")
              }
            >
              {copy.addToTeam}
            </button>
            {columns}
          </div>
          <p className="mail2-snippet-surface-team-empty">{copy.teamEmpty}</p>
        </div>
      </div>

      <aside className="mail2-snippet-surface-detail">
        {selected ? (
          <>
            <h2 className="mail2-snippet-surface-detail-title">
              {selected.name}
            </h2>
            <p className="mail2-snippet-surface-detail-body">{selected.body}</p>
            <dl className="mail2-snippet-surface-meta">
              <div>
                <dt>{copy.modified}</dt>
                <dd>{formatSnippetTimestamp(selected.modifiedAt)}</dd>
              </div>
              <div>
                <dt>{copy.lastSent}</dt>
                <dd>{formatSnippetTimestamp(selected.lastSentAt)}</dd>
              </div>
              <div>
                <dt>{copy.author}</dt>
                <dd>{copy.me}</dd>
              </div>
            </dl>
            <hr className="mail2-snippet-surface-rule" />
            <p className="mail2-snippet-surface-description">
              {copy.description}
            </p>
            <ul className="mail2-snippet-surface-shortcuts">
              <li>
                <span>{copy.shortcutCreate}</span>
                <kbd>c</kbd>
              </li>
              <li>
                <span>{copy.shortcutInline}</span>
                <kbd>;</kbd>
              </li>
              <li>
                <span>{copy.shortcutUse}</span>
                <kbd>⌘</kbd>
                <kbd>;</kbd>
              </li>
            </ul>
          </>
        ) : null}
      </aside>

      <SnippetEditorDialog
        initialDraft={editorTarget?.draft ?? null}
        labels={{
          create: copy.newPrivateSnippet,
          edit: copy.edit,
          name: t("mail.workspace.snippetSurface.name", {
            defaultValue: "Name",
          }),
          body: t("mail.workspace.snippetSurface.body", {
            defaultValue: "Snippet text",
          }),
          save: t("mail.workspace.snippetSurface.save", {
            defaultValue: "Save snippet",
          }),
          cancel: copy.cancel,
          invalid: t("mail.workspace.snippetSurface.invalid", {
            defaultValue: "Add a name and snippet text.",
          }),
          missingBody: t("mail.workspace.snippetSurface.missingBody"),
          saveFailed: t("mail.workspace.snippetSurface.saveFailed", {
            defaultValue: "Couldn’t save the snippet.",
          }),
          libraryFull: t("mail.workspace.snippetLibrary.limitReached"),
          unsaved: {
            title: t("mail.workspace.snippetSurface.unsavedTitle"),
            description: t("mail.workspace.snippetSurface.unsavedPrompt"),
            save: t("mail-settings.snippets.save"),
            dontSave: t("mail.workspace.snippetSurface.unsavedDiscard"),
          },
        }}
        onClose={() => setEditorTarget(null)}
        onSave={saveMailSnippet}
        open={editorTarget !== null}
      />

      {discardNotice ? (
        <AutoDismissMailNotification
          key={discardNotice.key}
          message={
            discardNotice.restoreFailed
              ? copy.restoreFailed
              : discardNotice.snippets.length === 1
                ? copy.discarded
                : copy.discardedMany(discardNotice.snippets.length)
          }
          onDismiss={() => setDiscardNotice(null)}
          action={
            <Button
              variant="ghost"
              type="button"
              onClick={() => void restoreDiscarded(discardNotice)}
            >
              {copy.undo}
            </Button>
          }
          onUndo={() => void restoreDiscarded(discardNotice)}
        />
      ) : null}

      <Dialog
        onOpenChange={(open) => {
          if (removing) return;
          if (!open) {
            setPendingRemoval(null);
            setRemoveError(null);
          }
        }}
        open={pendingRemoval !== null}
      >
        <DialogContent className="mail2-snippet-editor">
          <DialogTitle id={deleteTitleId}>{copy.removeTitle}</DialogTitle>
          <p>{copy.removePrompt}</p>
          {removeError ? (
            <p className="mail2-snippet-editor-error" role="alert">
              {removeError}
            </p>
          ) : null}
          <div className="mail2-snippet-editor-actions">
            <Button
              disabled={removing}
              onClick={() => {
                setPendingRemoval(null);
                setRemoveError(null);
              }}
              type="button"
              variant="ghost"
            >
              {copy.cancel}
            </Button>
            <Button
              aria-busy={removing}
              disabled={removing}
              onClick={() => void confirmRemove()}
              type="button"
              variant="destructive"
            >
              {removing ? <MailCircularLoader inherit /> : null}
              {copy.remove}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={inviteOpen && org !== null} onOpenChange={setInviteOpen}>
        <DialogContent aria-describedby={undefined} className="max-w-xl">
          <DialogTitle>{t("mail.footer.createTeam")}</DialogTitle>
          {org ? (
            <BulkInviteForm
              currentUserRole={org.role}
              {...(org.emailConfigured !== undefined
                ? { emailConfigured: org.emailConfigured }
                : {})}
              onClose={() => setInviteOpen(false)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
  return <MailHousePart name="MailInspector">{surface}</MailHousePart>;
}

export default MailSnippetSurface;
