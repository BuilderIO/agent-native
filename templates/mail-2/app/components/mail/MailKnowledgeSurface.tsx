import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  IconArrowDown,
  IconFile,
  IconLink,
  IconNotes,
  IconTrash,
} from "@tabler/icons-react";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useSearchParams } from "react-router";

import { sanitizeAttachmentFilename } from "../../../shared/attachment-name";
import {
  KNOWLEDGE_FILE_LIMIT,
  type KnowledgeDraft,
  type KnowledgeKind,
  type KnowledgeSummary,
} from "../../../shared/mail-knowledge";
import { MailHousePart } from "../../house/mail-house";
import {
  actionErrorCode,
  actionErrorMessage,
  useActionMutation,
  useActionQuery,
  useSession,
} from "../../lib/mail-action-hooks";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Skeleton } from "../ui/skeleton";
import { Textarea } from "../ui/textarea";
import { MailCircularLoader } from "./mail-loading";

type KnowledgeSortField = "kind" | "createdAt";
type KnowledgeSort = {
  field: KnowledgeSortField;
  direction: "asc" | "desc";
};

function readFile(file: File, failure: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error(failure));
    reader.readAsDataURL(file);
  });
}

function KnowledgeEditor({
  kind,
  onSave,
  onClose,
}: {
  kind: KnowledgeKind;
  onSave: (draft: KnowledgeDraft) => Promise<void>;
  onClose: () => void;
}) {
  const t = useT();
  const id = useId();
  const [requestId] = useState(() => crypto.randomUUID());
  const [name, setName] = useState("");
  const [content, setContent] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (kind === "file") fileInput.current?.click();
  }, [kind]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current) return;
    if (!name.trim() || (kind !== "file" && !content.trim())) {
      setError(t("mail.knowledge.blank" /* i18n-key-ignore */));
      return;
    }
    busy.current = true;
    setSaving(true);
    setError("");
    try {
      const base = { id: requestId, name: name.trim() };
      let draft: KnowledgeDraft;
      if (kind === "file") {
        if (!file || !file.size || file.size > KNOWLEDGE_FILE_LIMIT)
          throw new Error(t("mail.knowledge.fileLimit"));
        draft = {
          ...base,
          kind,
          fileName: file.name,
          mediaType: file.type || "application/octet-stream",
          data: await readFile(
            file,
            t("mail.knowledge.readFailed" /* i18n-key-ignore */),
          ),
        };
      } else if (kind === "link")
        draft = { ...base, kind, url: content.trim() };
      else draft = { ...base, kind, text: content.trim() };
      await onSave(draft);
      onClose();
    } catch (cause) {
      const details =
        cause && typeof cause === "object" && "details" in cause
          ? (cause as { details?: unknown }).details
          : undefined;
      const storageReason =
        details && typeof details === "object" && "reason" in details
          ? details.reason
          : undefined;
      const storageError =
        actionErrorCode(cause) === "attachment_storage_unavailable"
          ? storageReason === "provider_unavailable"
            ? t("mail.knowledge.storageUnavailable")
            : storageReason === "not_configured" ||
                storageReason === "misconfigured" ||
                storageReason === "encryption_key_unavailable"
              ? t("mail.knowledge.storageSetup")
              : undefined
          : undefined;
      setError(
        storageError ||
          actionErrorMessage(cause) ||
          t("mail.knowledge.saveFailed"),
      );
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy.current) onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogTitle>{t(`mail.knowledge.add.${kind}`)}</DialogTitle>
        <form
          className="flex flex-col gap-4"
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              (event.metaKey || event.ctrlKey) &&
              !event.repeat &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              event.currentTarget.requestSubmit();
            }
          }}
          onSubmit={(event) => {
            void submit(event);
          }}
          aria-busy={saving}
        >
          <label className="flex flex-col gap-2 text-sm" htmlFor={`${id}-name`}>
            {t("mail.knowledge.name")}
            <Input
              id={`${id}-name`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={200}
              required
              autoFocus
              disabled={saving}
            />
          </label>
          {kind === "file" ? (
            <div className="flex flex-col gap-2 text-sm">
              <label htmlFor={`${id}-file`}>{t("mail.knowledge.file")}</label>
              <input
                ref={fileInput}
                id={`${id}-file`}
                type="file"
                aria-describedby={`${id}-hint`}
                required
                disabled={saving}
                onChange={(e) => {
                  const next = e.target.files?.[0] ?? null;
                  setFile(next);
                  if (!name && next) setName(next.name.slice(0, 200));
                }}
              />
              <span id={`${id}-hint`} className="text-muted-foreground">
                {t("mail.knowledge.fileLimit")}
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-2 text-sm">
              <label htmlFor={`${id}-content`}>
                {t(
                  kind === "link"
                    ? "mail.knowledge.link"
                    : "mail.knowledge.text",
                )}
              </label>
              {kind === "link" ? (
                <Input
                  id={`${id}-content`}
                  type="url"
                  aria-describedby={`${id}-hint`}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  maxLength={4096}
                  required
                  disabled={saving}
                />
              ) : (
                <Textarea
                  id={`${id}-content`}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={8}
                  maxLength={100000}
                  required
                  disabled={saving}
                />
              )}
              {kind === "link" ? (
                <span id={`${id}-hint`} className="text-muted-foreground">
                  {t("mail.knowledge.linkHint")}
                </span>
              ) : null}
            </div>
          )}
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={saving}
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={
                saving ||
                !name.trim() ||
                (kind === "file" ? !file : !content.trim())
              }
            >
              {saving ? <MailCircularLoader /> : null}
              {t(saving ? "mail.knowledge.saving" : "mail.knowledge.save")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function MailKnowledgeSurface() {
  const t = useT();
  const { locale } = useLocale();
  const [params, setParams] = useSearchParams();
  const { session } = useSession();
  const scope = JSON.stringify([session?.email, session?.orgId]);
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const [selected, setSelected] = useState<string | null>(null);
  const [sort, setSort] = useState<KnowledgeSort | null>(null);
  const [removal, setRemoval] = useState<KnowledgeSummary | null>(null);
  const [error, setError] = useState("");
  const [refreshError, setRefreshError] = useState("");
  const [removing, setRemoving] = useState(false);
  const removingRef = useRef(false);
  const kindParam = params.get("knowledgeEntry");
  const kind: KnowledgeKind | null =
    kindParam === "file" || kindParam === "link" || kindParam === "text"
      ? kindParam
      : null;
  const list = useActionQuery(
    "get-mail-knowledge",
    {},
    { queryKeyScope: [scope] },
  );
  const detail = useActionQuery(
    "get-mail-knowledge",
    { id: selected ?? undefined },
    { enabled: !!selected, queryKeyScope: [scope] },
  );
  const save = useActionMutation("save-mail-knowledge");
  const remove = useActionMutation("remove-mail-knowledge", {
    method: "DELETE",
  });
  const setKind = (next: KnowledgeKind | null) =>
    setParams((current) => {
      const copy = new URLSearchParams(current);
      if (next) copy.set("knowledgeEntry", next);
      else copy.delete("knowledgeEntry");
      return copy;
    });
  useEffect(() => {
    setSelected(null);
    setRemoval(null);
    setError("");
    setRefreshError("");
  }, [scope]);
  const refreshList = (activeScope = scopeRef.current) => {
    setRefreshError("");
    void Promise.resolve(list.refetch()).catch((cause: unknown) => {
      if (scopeRef.current !== activeScope) return;
      setRefreshError(
        actionErrorMessage(cause) || t("mail.knowledge.loadFailed"),
      );
    });
  };
  const sortedEntries = useMemo(() => {
    const entries = list.data?.entries ?? [];
    if (!sort) return entries;
    const direction = sort.direction === "asc" ? 1 : -1;
    return [...entries].sort((left, right) => {
      const order =
        sort.field === "kind"
          ? left.kind.localeCompare(right.kind)
          : left.createdAt.localeCompare(right.createdAt);
      return order * direction;
    });
  }, [list.data?.entries, sort]);
  const updatedDateFormat = useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: "medium" }),
    [locale],
  );
  const toggleSort = (field: KnowledgeSortField) => {
    setSort((current) =>
      current?.field === field
        ? {
            field,
            direction: current.direction === "desc" ? "asc" : "desc",
          }
        : { field, direction: "desc" },
    );
  };
  const sortButton = (
    field: KnowledgeSortField,
    fieldName: "type" | "updated",
  ) => {
    const direction = sort?.field === field ? sort.direction : null;
    const label = t(`mail.knowledge.${fieldName}`);
    return (
      <Button
        aria-pressed={direction !== null}
        className="h-7 w-full min-w-0 justify-start gap-1 overflow-hidden px-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        data-sort-direction={direction ?? undefined}
        data-sort-field={fieldName}
        onClick={() => toggleSort(field)}
        size="sm"
        type="button"
        variant="ghost"
      >
        <span className="truncate">{label}</span>
        {direction ? (
          <IconArrowDown
            aria-hidden="true"
            className={`size-3 shrink-0${direction === "asc" ? " rotate-180" : ""}`}
          />
        ) : null}
      </Button>
    );
  };
  const entry = detail.data?.entry;
  const download =
    entry?.kind === "file"
      ? () => {
          try {
            const bytes = Uint8Array.from(atob(entry.data), (char) =>
              char.charCodeAt(0),
            );
            const url = URL.createObjectURL(
              new Blob([bytes], { type: "application/octet-stream" }),
            );
            const anchor = document.createElement("a");
            anchor.href = url;
            const safeDownloadName =
              sanitizeAttachmentFilename(entry.fileName) || "untitled";
            anchor.download = safeDownloadName;
            anchor.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          } catch (cause) {
            setRefreshError(
              actionErrorMessage(cause) || t("mail.knowledge.loadFailed"),
            );
          }
        }
      : null;
  const removeSource = async () => {
    if (!removal || removingRef.current) return;
    const activeScope = scopeRef.current;
    const removalId = removal.id;
    removingRef.current = true;
    setRemoving(true);
    setError("");
    try {
      await remove.mutateAsync({ id: removalId });
      if (scopeRef.current !== activeScope) return;
      if (selected === removalId) setSelected(null);
      setRemoval(null);
      refreshList(activeScope);
    } catch (cause) {
      if (scopeRef.current !== activeScope) return;
      setError(actionErrorMessage(cause) || t("mail.knowledge.removeFailed"));
    } finally {
      removingRef.current = false;
      setRemoving(false);
    }
  };
  const surface = (
    <section
      className="flex min-w-0 flex-1 flex-col overflow-y-auto p-6 sm:p-8"
      aria-label={t("mail.knowledge.title")}
    >
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-medium">{t("mail.knowledge.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("mail.knowledge.private")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["file", "link", "text"] as const).map((value) => (
            <Button
              key={value}
              variant="outline"
              onClick={() => setKind(value)}
            >
              {t(`mail.knowledge.add.${value}`)}
            </Button>
          ))}
        </div>
      </header>
      {refreshError ? (
        <div
          role="alert"
          className="mb-4 flex items-center gap-3 text-sm text-destructive"
        >
          <p>{refreshError}</p>
          <Button variant="outline" size="sm" onClick={() => refreshList()}>
            {t("mail.knowledge.retry")}
          </Button>
        </div>
      ) : null}
      {list.isLoading ? (
        <div
          role="status"
          aria-label={t("mail.knowledge.loading")}
          className="divide-y divide-border"
        >
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center gap-3 py-3">
              <Skeleton className="size-4 shrink-0 rounded-sm" />
              <Skeleton className="h-4 w-48" />
            </div>
          ))}
        </div>
      ) : list.error ? (
        <div role="alert" className="flex items-center gap-3 text-sm">
          <p className="text-destructive">
            {actionErrorMessage(list.error) || t("mail.knowledge.loadFailed")}
          </p>
          <Button variant="outline" size="sm" onClick={() => refreshList()}>
            {t("mail.knowledge.retry")}
          </Button>
        </div>
      ) : (
        <>
          {!list.data?.entries.length ? (
            <p className="py-8 text-sm text-muted-foreground">
              {t("mail.knowledge.empty")}
            </p>
          ) : (
            <table className="w-full table-fixed border-collapse text-left text-sm">
              <thead className="border-b border-border text-xs text-muted-foreground">
                <tr>
                  <th className="px-2 py-2 font-medium" scope="col">
                    {t("mail.knowledge.name")}
                  </th>
                  <th
                    aria-sort={
                      sort?.field === "kind"
                        ? sort.direction === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                    className="w-16 px-1 py-1 font-medium"
                    scope="col"
                  >
                    {sortButton("kind", "type")}
                  </th>
                  <th
                    aria-sort={
                      sort?.field === "createdAt"
                        ? sort.direction === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                    className="w-24 px-1 py-1 font-medium sm:w-32"
                    scope="col"
                  >
                    {sortButton("createdAt", "updated")}
                  </th>
                  <th
                    aria-label={t("mail.knowledge.remove")}
                    className="w-10"
                    scope="col"
                  />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sortedEntries.map((item) => (
                  <tr key={item.id}>
                    <td className="px-2 py-3">
                      <div className="flex min-w-0 items-center gap-2">
                        {item.kind === "file" ? (
                          <IconFile
                            aria-hidden="true"
                            className="size-4 shrink-0"
                          />
                        ) : item.kind === "link" ? (
                          <IconLink
                            aria-hidden="true"
                            className="size-4 shrink-0"
                          />
                        ) : (
                          <IconNotes
                            aria-hidden="true"
                            className="size-4 shrink-0"
                          />
                        )}
                        <button
                          className="min-w-0 flex-1 truncate text-left text-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          aria-pressed={selected === item.id}
                          onClick={() => {
                            setSelected(item.id);
                            setError("");
                          }}
                        >
                          {item.name}
                        </button>
                      </div>
                    </td>
                    <td className="truncate px-1 py-3 text-xs text-muted-foreground">
                      {t(`mail.knowledge.${item.kind}`)}
                    </td>
                    <td className="truncate px-1 py-3 text-xs text-muted-foreground">
                      <time dateTime={item.createdAt}>
                        {updatedDateFormat.format(new Date(item.createdAt))}
                      </time>
                    </td>
                    <td className="px-1 py-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t("mail.knowledge.removeName", {
                          name: item.name,
                        })}
                        onClick={() => {
                          setRemoval(item);
                          setError("");
                        }}
                      >
                        <IconTrash aria-hidden="true" className="size-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
      {selected ? (
        <div className="mt-6 border-t border-border pt-6" aria-live="polite">
          {detail.isLoading ? (
            <div
              role="status"
              aria-label={t("mail.knowledge.loading")}
              className="space-y-3"
            >
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-4 w-full max-w-prose" />
              <Skeleton className="h-4 w-2/3 max-w-prose" />
            </div>
          ) : detail.error ? (
            <div role="alert" className="flex items-center gap-3 text-sm">
              <p className="text-destructive">
                {actionErrorMessage(detail.error) ||
                  t("mail.knowledge.loadFailed")}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void detail.refetch()}
              >
                {t("mail.knowledge.retry")}
              </Button>
            </div>
          ) : entry ? (
            <>
              <h2 className="mb-3 break-words text-base font-medium">
                {entry.name}
              </h2>
              {entry.kind === "text" ? (
                <p className="max-w-prose whitespace-pre-wrap break-words text-sm">
                  {entry.text}
                </p>
              ) : entry.kind === "link" ? (
                <a
                  className="break-all text-sm underline"
                  href={entry.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {entry.url}
                </a>
              ) : (
                <Button variant="outline" onClick={download ?? undefined}>
                  {t("mail.knowledge.download")}
                </Button>
              )}
            </>
          ) : null}
        </div>
      ) : null}
      {kind ? (
        <KnowledgeEditor
          key={`${scope}:${kind}`}
          kind={kind}
          onClose={() => setKind(null)}
          onSave={async (draft) => {
            const activeScope = scopeRef.current;
            const result = await save.mutateAsync(draft);
            if (scopeRef.current !== activeScope) return;
            setSelected(result.entry.id);
            refreshList(activeScope);
          }}
        />
      ) : null}
      <Dialog
        open={!!removal}
        onOpenChange={(open) => {
          if (!open && !removingRef.current) {
            setRemoval(null);
            setError("");
          }
        }}
      >
        <DialogContent closeDisabled={removing}>
          <DialogTitle>{t("mail.knowledge.removeTitle")}</DialogTitle>
          <p className="break-words text-sm">{removal?.name}</p>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              disabled={removing}
              onClick={() => {
                if (removingRef.current) return;
                setRemoval(null);
                setError("");
              }}
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={removing}
              onClick={() => {
                void removeSource();
              }}
            >
              {t("mail.knowledge.remove")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
  return <MailHousePart name="MailInspector">{surface}</MailHousePart>;
}
