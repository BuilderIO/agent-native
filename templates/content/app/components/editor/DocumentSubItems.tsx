import type { DocumentProperty } from "@shared/api";
import { IconFileText, IconPlus } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";

import { Spinner } from "@/components/ui/spinner";
import { useAddDatabaseItem } from "@/hooks/use-content-database";
import {
  useContentDatabaseRowSearch,
  useSetDocumentProperty,
} from "@/hooks/use-document-properties";
import { documentPropertiesQueryKey } from "@/hooks/use-documents";

import { subItemErrorMessage } from "./database/sub-items";
import { dbText } from "./database/text";
import { relationTargetPath } from "./DocumentProperties";

export function DocumentSubItems({
  property,
  documentId,
  databaseId,
  databaseDocumentId,
  canAdd,
}: {
  property: DocumentProperty;
  documentId: string;
  databaseId: string;
  databaseDocumentId: string;
  canAdd: boolean;
}) {
  const queryClient = useQueryClient();
  const subItems = property.subItems ?? [];
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [unlinkedRowId, setUnlinkedRowId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const rowSearch = useContentDatabaseRowSearch(databaseId, "", adding);
  const rowCreation = rowSearch.data?.pages[0]?.rowCreation ?? null;
  const addRow = useAddDatabaseItem(databaseDocumentId);
  const setParent = useSetDocumentProperty(
    documentId,
    databaseId,
    databaseDocumentId,
    { errorNotification: "caller" },
  );

  async function addSubItem() {
    if (saving) return;
    if (!unlinkedRowId && !rowCreation) {
      if (!rowSearch.isLoading) {
        toast.error(dbText("failedToAddSubItem"), {
          description: dbText("somethingWentWrong"),
        });
      }
      return;
    }
    setSaving(true);
    let rowCreated = unlinkedRowId !== null;
    try {
      let rowId = unlinkedRowId;
      if (!rowId && rowCreation) {
        const created = await addRow.mutateAsync({
          target: rowCreation.target,
          expectedSchemaRevision: rowCreation.schemaRevision,
          idempotencyKey: crypto.randomUUID(),
          ...(title.trim() ? { title: title.trim() } : {}),
        });
        rowId = created.receipt.row.documentId;
        rowCreated = true;
        setUnlinkedRowId(rowId);
      }
      if (!rowId) return;
      await setParent.mutateAsync({
        documentId: rowId,
        propertyId: property.definition.id,
        value: [documentId],
      });
      setUnlinkedRowId(null);
      setTitle("");
      await queryClient.invalidateQueries({
        queryKey: documentPropertiesQueryKey(documentId, databaseId),
      });
      inputRef.current?.focus();
    } catch (err) {
      toast.error(
        dbText(rowCreated ? "subItemAddedAtTopLevel" : "failedToAddSubItem"),
        {
          description:
            subItemErrorMessage(err) ??
            (err instanceof Error ? err.message : dbText("somethingWentWrong")),
        },
      );
    } finally {
      setSaving(false);
    }
  }

  if (subItems.length === 0 && !canAdd) return null;

  return (
    <section
      aria-label={dbText("subItems")}
      className="mt-3 border-t border-border px-2 pt-2"
    >
      <h2 className="py-1 text-sm text-muted-foreground">
        {dbText("subItems")}
        {subItems.length > 0 ? (
          <span className="ms-1.5 tabular-nums">{subItems.length}</span>
        ) : null}
      </h2>
      {subItems.length > 0 ? (
        <ul className="grid gap-0.5">
          {subItems.map((target) => (
            <li key={target.documentId}>
              <Link
                to={relationTargetPath(target)}
                className="flex min-h-8 items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {target.icon ? (
                  <span className="flex size-4 shrink-0 items-center justify-center text-sm leading-none">
                    {target.icon}
                  </span>
                ) : (
                  <IconFileText
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                )}
                <span className="min-w-0 truncate">{target.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {canAdd ? (
        adding ? (
          <form
            className="flex min-h-8 items-center gap-2 rounded px-1.5 text-sm focus-within:bg-muted/40"
            onSubmit={(event) => {
              event.preventDefault();
              void addSubItem();
            }}
          >
            {saving || (rowSearch.isLoading && !rowCreation) ? (
              <Spinner className="size-4 shrink-0 text-muted-foreground" />
            ) : (
              <IconPlus
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground"
              />
            )}
            <input
              ref={inputRef}
              value={title}
              disabled={saving}
              aria-label={dbText("newSubItemTitle")}
              placeholder={dbText("newPage")}
              onChange={(event) => setTitle(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  setTitle("");
                  setAdding(false);
                }
              }}
              className="h-8 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
            />
          </form>
        ) : (
          <button
            type="button"
            className="flex min-h-8 w-full items-center gap-2 rounded px-1.5 text-start text-sm text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => {
              setAdding(true);
              requestAnimationFrame(() => inputRef.current?.focus());
            }}
          >
            <IconPlus aria-hidden="true" className="size-4 shrink-0" />
            {dbText("addSubItem")}
          </button>
        )
      ) : null}
    </section>
  );
}
