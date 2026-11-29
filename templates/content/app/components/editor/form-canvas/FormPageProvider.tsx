import { useT } from "@agent-native/core/client/i18n";
import type { Document } from "@shared/api";
import { contentFormAnswerType } from "@shared/content-forms";
import {
  isChoiceFormQuestionKind,
  type FormQuestionKind,
} from "@shared/form-canvas";
import {
  isCollectionFormPage,
  type ContentFormPage,
  type SharedContentFormPage,
} from "@shared/form-page-schemas";
import { FORM_QUESTION_TAG } from "@shared/form-question-block";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import {
  callContentFormQuestionAction,
  contentFormQuestionErrorMessage,
  useContentFormPage,
  useInvalidateContentFormPage,
} from "@/hooks/use-content-form-page";

import {
  FormCanvasContext,
  type FormCanvasColumn,
  type FormCanvasEditValue,
} from "./form-canvas-context";
import { mintQuestionColumnId, nextUntitledQuestionName } from "./form-columns";
import { createLatestWinsQueue } from "./latest-wins-queue";

type Overlay = {
  [Key in keyof Omit<FormCanvasColumn, "id">]?:
    | FormCanvasColumn[Key]
    | undefined;
} & { id: string };

export function mayBeFormPage(
  document: Pick<Document, "parentId" | "database" | "contextPath"> & {
    content?: string | undefined;
    databaseMembership?: { databaseId?: string | null } | undefined;
  },
) {
  if (document.database) return false;
  const path = document.contextPath ?? [];
  if (path.length === 0) {
    return !!document.content?.includes(`<${FORM_QUESTION_TAG}`);
  }
  const membership = document.databaseMembership?.databaseId;
  return (
    !!document.parentId &&
    path.some((entry) => entry.kind === "database" && entry.id !== membership)
  );
}

export function mergeFormCanvasColumns(
  form: ContentFormPage | SharedContentFormPage | null,
  overlays: ReadonlyMap<string, Overlay>,
): Map<string, FormCanvasColumn> {
  const columns = new Map<string, FormCanvasColumn>();
  for (const column of form?.columns ?? []) {
    columns.set(column.id, { ...column, status: "ready" });
  }
  for (const overlay of overlays.values()) {
    const base = columns.get(overlay.id);
    if (base) {
      const type = overlay.type ?? base.type;
      columns.set(overlay.id, {
        ...base,
        name: overlay.name ?? base.name,
        type,
        answerType:
          overlay.type === undefined
            ? base.answerType
            : contentFormAnswerType(type),
        choices: overlay.choices ?? base.choices,
        status: overlay.status ?? base.status,
      });
    } else if (overlay.type && overlay.name !== undefined) {
      columns.set(overlay.id, {
        name: overlay.name,
        type: overlay.type,
        answerType: contentFormAnswerType(overlay.type),
        choices: overlay.choices ?? [],
        primaryBody: false,
        status: overlay.status ?? "creating",
        id: overlay.id,
      });
    }
  }
  return columns;
}

export function FormPageProvider({
  document,
  canEdit,
  children,
}: {
  document: Document;
  canEdit: boolean;
  children: ReactNode;
}) {
  const enabled = mayBeFormPage(document);
  const query = useContentFormPage(
    enabled ? { documentId: document.id } : undefined,
  );
  const form = query.data?.form ?? null;
  return (
    <FormPageCanvas
      active={enabled && (query.isLoading || !!form)}
      form={form}
      loading={query.isLoading}
      canEdit={canEdit}
    >
      {children}
    </FormPageCanvas>
  );
}

function FormPageCanvas({
  active,
  form,
  loading,
  canEdit,
  children,
}: {
  active: boolean;
  form: ContentFormPage | SharedContentFormPage | null;
  loading: boolean;
  canEdit: boolean;
  children: ReactNode;
}) {
  const t = useT();
  const refresh = useInvalidateContentFormPage();
  const [overlays, setOverlays] = useState<ReadonlyMap<string, Overlay>>(
    () => new Map(),
  );
  const collectionForm = form && isCollectionFormPage(form) ? form : null;
  const formRef = useRef(collectionForm);
  formRef.current = collectionForm;
  const creating = useRef(new Map<string, Promise<boolean>>());
  const pendingCreates = useRef(
    new Map<string, { kind: FormQuestionKind; name: string }>(),
  );

  const setOverlay = useCallback(
    (overlay: Overlay | { id: string; clear: true }) => {
      setOverlays((current) => {
        const next = new Map(current);
        if ("clear" in overlay) next.delete(overlay.id);
        else next.set(overlay.id, { ...current.get(overlay.id), ...overlay });
        return next;
      });
    },
    [],
  );

  const columns = useMemo(
    () => mergeFormCanvasColumns(form, overlays),
    [form, overlays],
  );
  const columnsRef = useRef(columns);
  columnsRef.current = columns;

  useEffect(() => {
    if (!form) return;
    setOverlays((current) => {
      let changed = false;
      const next = new Map(current);
      for (const [id, overlay] of current) {
        const server = form.columns.find((column) => column.id === id);
        if (
          server &&
          overlay.status !== "creating" &&
          overlay.status !== "failed" &&
          (overlay.name === undefined || overlay.name === server.name) &&
          (overlay.type === undefined || overlay.type === server.type)
        ) {
          next.delete(id);
          changed = true;
        }
      }
      return changed ? next : current;
    });
  }, [form]);

  const createColumn = useCallback(
    (propertyId: string) => {
      const target = formRef.current;
      const request = pendingCreates.current.get(propertyId);
      if (!target || !request) return Promise.resolve(false);
      setOverlay({ id: propertyId, status: "creating" });
      const made = callContentFormQuestionAction("add-content-form-question", {
        databaseId: target.databaseId,
        viewId: target.viewId,
        kind: request.kind,
        wording: columnsRef.current.get(propertyId)?.name ?? request.name,
        propertyId,
        placeOnPage: false,
      }).then(
        (result) => {
          setOverlay({ ...result.column, status: "ready" });
          refresh(target.databaseDocumentId);
          return true;
        },
        () => {
          setOverlay({ id: propertyId, status: "failed" });
          return false;
        },
      );
      creating.current.set(propertyId, made);
      return made;
    },
    [refresh, setOverlay],
  );

  const renames = useMemo(
    () =>
      createLatestWinsQueue<string, string>(
        async (propertyId, wording) => {
          const made = creating.current.get(propertyId);
          if (made && !(await made)) return;
          const target = formRef.current;
          if (!target) return;
          await callContentFormQuestionAction("update-content-form-question", {
            databaseId: target.databaseId,
            viewId: target.viewId,
            propertyId,
            wording,
          });
          refresh(target.databaseDocumentId);
        },
        (propertyId, _wording, error) => {
          toast.error(t("formCanvas.renameFailed"), {
            description: contentFormQuestionErrorMessage(error, t),
          });
          setOverlay({ id: propertyId, name: undefined });
        },
      ),
    [refresh, setOverlay, t],
  );

  const value = useMemo<FormCanvasEditValue>(
    () => ({
      mode: "edit",
      form,
      loading,
      canEdit: canEdit && !!collectionForm?.canEdit,
      columns,
      prepareQuestion: (kind) => {
        const propertyId = mintQuestionColumnId();
        const name = nextUntitledQuestionName(
          [...columnsRef.current.values()].map((column) => column.name),
          t("formCanvas.untitledQuestion"),
        );
        pendingCreates.current.set(propertyId, { kind, name });
        setOverlay({
          id: propertyId,
          name,
          type: kind,
          choices: [],
          status: "creating",
        });
        return {
          propertyId,
          commit: () => void createColumn(propertyId),
          cancel: () => {
            pendingCreates.current.delete(propertyId);
            setOverlay({ id: propertyId, clear: true });
          },
        };
      },
      retryColumn: (propertyId) => {
        void createColumn(propertyId);
      },
      renameQuestion: (propertyId, wording) => {
        const name = wording.trim();
        if (!name || columnsRef.current.get(propertyId)?.name === name) return;
        setOverlay({ id: propertyId, name });
        renames.push(propertyId, name);
      },
      changeKind: async (propertyId, kind) => {
        const target = formRef.current;
        if (!target) return false;
        await creating.current.get(propertyId);
        await renames.settled(propertyId);
        const before = columnsRef.current.get(propertyId);
        setOverlay({
          id: propertyId,
          type: kind,
          answerType: contentFormAnswerType(kind),
          ...(before && !isChoiceFormQuestionKind(kind) ? { choices: [] } : {}),
        });
        try {
          const result = await callContentFormQuestionAction(
            "update-content-form-question",
            {
              databaseId: target.databaseId,
              viewId: target.viewId,
              propertyId,
              kind,
            },
          );
          setOverlay(result.column);
          refresh(target.databaseDocumentId);
          return true;
        } catch (error) {
          setOverlay({
            id: propertyId,
            type: before?.type,
            answerType: before?.answerType,
            choices: before?.choices,
          });
          toast.error(t("formCanvas.kindFailed"), {
            description: contentFormQuestionErrorMessage(error, t),
          });
          return false;
        }
      },
      editChoices: async (propertyId, change) => {
        const target = formRef.current;
        if (!target) return false;
        await creating.current.get(propertyId);
        try {
          const result = await callContentFormQuestionAction(
            "update-content-form-question",
            {
              databaseId: target.databaseId,
              viewId: target.viewId,
              propertyId,
              ...(change.add ? { addChoices: change.add } : {}),
              ...(change.remove ? { removeChoices: change.remove } : {}),
            },
          );
          setOverlay({ id: propertyId, choices: result.column.choices });
          refresh(target.databaseDocumentId);
          return true;
        } catch (error) {
          toast.error(t("formCanvas.choicesFailed"), {
            description: contentFormQuestionErrorMessage(error, t),
          });
          return false;
        }
      },
    }),
    [
      canEdit,
      collectionForm,
      columns,
      createColumn,
      form,
      loading,
      refresh,
      renames,
      setOverlay,
      t,
    ],
  );

  return (
    <FormCanvasContext.Provider value={active ? value : null}>
      <div
        className={active ? "form-canvas-page contents" : "contents"}
        style={
          {
            "--form-canvas-welcome": JSON.stringify(
              t("formCanvas.welcomePlaceholder"),
            ),
          } as CSSProperties
        }
      >
        {children}
      </div>
    </FormCanvasContext.Provider>
  );
}
