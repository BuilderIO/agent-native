import { useT } from "@agent-native/core/client/i18n";
import { BlockRegistryProvider } from "@agent-native/toolkit/app/blocks";
import type {
  ContentDatabaseView,
  DocumentProperty,
  DocumentPropertyValue,
} from "@shared/api";
import {
  formPageFillBlocks,
  type FormPageFillBlock,
} from "@shared/form-canvas";
import type {
  ContentFormPage,
  ContentFormPageFill,
} from "@shared/form-page-schemas";
import { FORM_TITLE_QUESTION_KEY } from "@shared/form-question-block";
import { IconExternalLink, IconPencil } from "@tabler/icons-react";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";

import {
  contentBlockRegistry,
  createContentBlockRenderContext,
} from "@/blocks/contentBlockRegistry";
import { QueryErrorState } from "@/components/QueryErrorState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSubmitContentDatabaseForm } from "@/hooks/use-content-database";
import {
  isReadOfContentFormPage,
  useContentFormPage,
  useCreateContentFormPage,
} from "@/hooks/use-content-form-page";

import { DatabaseFormView } from "../database/FormView";
import {
  FormCanvasContext,
  type FormCanvasColumn,
  type FormCanvasFillQuestion,
  type FormCanvasFillValue,
} from "./form-canvas-context";
import { mergeFormCanvasColumns } from "./FormPageProvider";
import { ShareFormButton } from "./ShareFormPanel";

const VisualEditor = lazy(async () => {
  const module = await import("../VisualEditor");
  return { default: module.VisualEditor };
});

function isEmptyAnswer(value: unknown) {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

function FormSkeleton() {
  return (
    <div className="mx-auto grid w-full max-w-2xl gap-6 px-4 py-10 sm:px-6">
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-4 w-3/4" />
      {[0, 1, 2].map((index) => (
        <div key={index} className="grid gap-2">
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-9 w-full" />
        </div>
      ))}
    </div>
  );
}

export function useMakeFormPage(
  databaseId: string,
  databaseDocumentId: string,
) {
  const t = useT();
  const navigate = useNavigate();
  const create = useCreateContentFormPage(databaseDocumentId);
  const make = useCallback(
    async (viewId: string) => {
      try {
        const made = await create.mutateAsync({
          databaseId,
          viewId,
          idempotencyKey: `form-page-${crypto.randomUUID()}`,
        });
        void navigate(`/page/${made.documentId}`);
        return true;
      } catch {
        toast.error(t("formCanvas.makePageFailed"));
        return false;
      }
    },
    [create, databaseId, navigate, t],
  );
  return { make, pending: create.isPending };
}

interface FormCanvasViewProps {
  databaseId: string;
  databaseDocumentId: string;
  databaseTitle: string;
  view: ContentDatabaseView;
  properties: DocumentProperty[];
  canEdit: boolean;
  makingPage?: boolean;
}

export function canvasFormSessionKey(form: ContentFormPage) {
  return JSON.stringify([form.databaseId, form.viewId, form.pageDocumentId]);
}

export function FormCanvasView(props: FormCanvasViewProps) {
  const t = useT();
  const params = props.makingPage
    ? undefined
    : { databaseId: props.databaseId, viewId: props.view.id };
  const read = useContentFormPage(params, { refetchOnMount: "always" });
  const { make, pending } = useMakeFormPage(
    props.databaseId,
    props.databaseDocumentId,
  );
  if (props.makingPage || read.isLoading) return <FormSkeleton />;
  if (read.isError) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
        <QueryErrorState
          compact
          onRetry={() => void read.refetch()}
          retrying={read.isFetching}
        />
      </div>
    );
  }
  const form = isReadOfContentFormPage(read.data, params)
    ? read.data.form
    : null;
  if (!form) return <FormSkeleton />;
  if (!form.pageDocumentId) {
    return (
      <DatabaseFormView
        key={JSON.stringify([props.databaseId, props.view.id])}
        {...props}
        action={
          props.canEdit ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => void make(props.view.id)}
            >
              <IconPencil />
              {t("formCanvas.makePage")}
            </Button>
          ) : null
        }
      />
    );
  }
  if (!form.page) {
    return (
      <div className="mx-auto grid w-full max-w-2xl justify-items-start gap-3 px-4 py-10 sm:px-6">
        <p className="text-sm text-muted-foreground">
          {t("formCanvas.pageMissing")}
        </p>
        {props.canEdit ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => void make(props.view.id)}
          >
            {t("formCanvas.newPage")}
          </Button>
        ) : null}
      </div>
    );
  }
  return (
    <CanvasForm
      key={canvasFormSessionKey(form)}
      form={form}
      page={form.page}
      pageDocumentId={form.pageDocumentId}
      databaseTitle={props.databaseTitle}
      canEdit={props.canEdit}
    />
  );
}

function fillBlockId(
  question: { key: string; blockId: string | null },
  blocks: readonly FormPageFillBlock[],
): string | null {
  if (question.blockId) return question.blockId;
  const first = blocks.find((block) => block.propertyId === question.key);
  return first && !first.given ? first.blockId : null;
}

export function fillQuestionsByBlock(
  fill: ContentFormPageFill | null,
  blocks: readonly FormPageFillBlock[],
): ReadonlyMap<string, FormCanvasFillQuestion> | null {
  if (fill?.status !== "ready") return null;
  const byBlock = new Map<string, FormCanvasFillQuestion>();
  for (const question of fill.questions) {
    const blockId = fillBlockId(question, blocks);
    if (!blockId || byBlock.has(blockId)) return null;
    byBlock.set(blockId, {
      key: question.key,
      required: question.required,
    });
  }
  return byBlock;
}

export function collectCanvasAnswers(
  questions: Iterable<FormCanvasFillQuestion>,
  answers: Readonly<Record<string, DocumentPropertyValue>>,
): {
  missing: Record<string, string>;
  title: string | undefined;
  propertyValues: Record<string, DocumentPropertyValue>;
} {
  const asked = new Map<string, boolean>();
  for (const question of questions) {
    if (!asked.has(question.key)) asked.set(question.key, question.required);
  }
  const missing: Record<string, string> = {};
  const propertyValues: Record<string, DocumentPropertyValue> = {};
  for (const [propertyId, required] of asked) {
    const answer = answers[propertyId];
    if (isEmptyAnswer(answer)) {
      if (required) missing[propertyId] = "required";
    } else if (propertyId !== FORM_TITLE_QUESTION_KEY) {
      propertyValues[propertyId] = answer ?? null;
    }
  }
  const title = asked.has(FORM_TITLE_QUESTION_KEY)
    ? answers[FORM_TITLE_QUESTION_KEY]
    : undefined;
  return {
    missing,
    title: typeof title === "string" ? title : undefined,
    propertyValues,
  };
}

function submitProblems(error: unknown): Record<string, string> | null {
  const details = (error as { details?: { problems?: unknown } } | null)
    ?.details;
  if (!Array.isArray(details?.problems)) return null;
  const found: Record<string, string> = {};
  for (const problem of details.problems as unknown[]) {
    const { question, message } = (problem ?? {}) as {
      question?: unknown;
      message?: unknown;
    };
    if (typeof question === "string" && typeof message === "string") {
      found[question] ??= message;
    }
  }
  return Object.keys(found).length > 0 ? found : null;
}

function EditorReady({ onReady }: { onReady: () => void }) {
  useEffect(onReady, [onReady]);
  return null;
}

function CanvasForm({
  form,
  page,
  pageDocumentId,
  databaseTitle,
  canEdit,
}: {
  form: ContentFormPage;
  page: NonNullable<ContentFormPage["page"]>;
  pageDocumentId: string;
  databaseTitle: string;
  canEdit: boolean;
}) {
  const t = useT();
  const submit = useSubmitContentDatabaseForm(form.databaseDocumentId);
  const [shareOpen, setShareOpen] = useState(false);
  const shareTarget = useMemo(
    () => ({ databaseId: form.databaseId, viewId: form.viewId }),
    [form.databaseId, form.viewId],
  );
  const [answers, setAnswers] = useState<Record<string, DocumentPropertyValue>>(
    {},
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sentDocumentId, setSentDocumentId] = useState<string | null>(null);
  const [generation, setGeneration] = useState(0);
  const [editorReady, setEditorReady] = useState(false);
  const markEditorReady = useCallback(() => setEditorReady(true), []);
  const placed = useMemo(
    () => formPageFillBlocks(page.content),
    [page.content],
  );
  const questions = useMemo(
    () => (placed ? fillQuestionsByBlock(form.fill, placed.blocks) : null),
    [form.fill, placed],
  );
  const keys = useRef(new Map<string, string>());
  const rootRef = useRef<HTMLDivElement>(null);
  const columns = useMemo<ReadonlyMap<string, FormCanvasColumn>>(
    () => mergeFormCanvasColumns(form, new Map()),
    [form],
  );
  const ctx = useMemo(
    () =>
      createContentBlockRenderContext({
        documentId: pageDocumentId,
        canEdit: false,
      }),
    [pageDocumentId],
  );
  const setAnswer = useCallback(
    (propertyId: string, value: DocumentPropertyValue) => {
      setAnswers((current) => ({ ...current, [propertyId]: value }));
      setErrors((current) => {
        if (!(propertyId in current)) return current;
        const next = { ...current };
        delete next[propertyId];
        return next;
      });
    },
    [],
  );
  const fill = useMemo<FormCanvasFillValue>(
    () => ({
      mode: "fill",
      columns,
      questions: questions ?? new Map(),
      answers,
      errors,
      setAnswer,
    }),
    [answers, columns, errors, questions, setAnswer],
  );
  const ready = !!questions && editorReady;

  const focusFirstProblem = (found: Record<string, string>) => {
    requestAnimationFrame(() => {
      const target = [
        ...(rootRef.current?.querySelectorAll<HTMLElement>(
          "[data-form-question]",
        ) ?? []),
      ].find((element) => {
        const key = element.dataset.formQuestion;
        return key !== undefined && key in found;
      });
      target?.scrollIntoView({ block: "center" });
      target
        ?.querySelector<HTMLElement>("input, textarea, button")
        ?.focus({ preventScroll: true });
    });
  };

  async function send() {
    if (!questions || !ready) return;
    const collected = collectCanvasAnswers(questions.values(), answers);
    setErrors(collected.missing);
    if (Object.keys(collected.missing).length > 0) {
      focusFirstProblem(collected.missing);
      return;
    }
    const { title, propertyValues } = collected;
    const payload = JSON.stringify([form.viewId, title, propertyValues]);
    const idempotencyKey = keys.current.get(payload) ?? crypto.randomUUID();
    keys.current.set(payload, idempotencyKey);
    try {
      const result = await submit.mutateAsync({
        databaseId: form.databaseId,
        viewId: form.viewId,
        ...(title !== undefined ? { title } : {}),
        propertyValues,
        idempotencyKey,
      });
      keys.current.clear();
      setSentDocumentId(result.createdDocumentId);
      setAnswers({});
      setErrors({});
      setGeneration((current) => current + 1);
    } catch (error) {
      const problems = submitProblems(error);
      if (problems) {
        setErrors(problems);
        focusFirstProblem(problems);
      }
    }
  }

  const submitError = submit.error as { errorCode?: unknown } | null;
  return (
    <div ref={rootRef} className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex items-start justify-between gap-3">
        <h2 className="min-w-0 break-words text-2xl font-semibold tracking-tight text-foreground">
          {page.title.trim() || databaseTitle}
        </h2>
        {canEdit ? (
          <div className="flex shrink-0 items-center gap-2">
            <ShareFormButton
              form={shareTarget}
              formName={form.viewName}
              open={shareOpen}
              onOpenChange={setShareOpen}
            />
            {page.canOpen ? (
              <Button asChild type="button" variant="outline" size="sm">
                <Link to={`/page/${pageDocumentId}`}>
                  <IconPencil />
                  {t("formCanvas.editForm")}
                </Link>
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
      {canEdit && !page.canOpen ? (
        <p className="-mt-4 mb-6 text-xs text-muted-foreground">
          {t("formCanvas.pageNotShared")}
        </p>
      ) : null}
      {sentDocumentId ? (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/35 p-4">
          <div className="grid gap-0.5">
            <div className="text-sm font-medium">
              {t("database.formSubmitted")}
            </div>
            <div className="text-xs text-muted-foreground">
              {t("database.formSubmittedDescription")}
            </div>
          </div>
          <Button asChild type="button" variant="outline" size="sm">
            <Link to={`/page/${sentDocumentId}`}>
              <IconExternalLink />
              {t("database.openPage")}
            </Link>
          </Button>
        </div>
      ) : null}
      <FormCanvasContext.Provider value={fill}>
        <BlockRegistryProvider registry={contentBlockRegistry} ctx={ctx}>
          <div className="form-canvas--fill">
            <Suspense fallback={<FormSkeleton />}>
              <VisualEditor
                key={`${page.revision}:${generation}`}
                content={placed?.content ?? page.content}
                onChange={() => {}}
                editable={false}
              />
              <EditorReady onReady={markEditorReady} />
            </Suspense>
          </div>
        </BlockRegistryProvider>
      </FormCanvasContext.Provider>
      <div className="mt-6 grid gap-2">
        {!questions ? (
          <p role="alert" className="text-sm text-destructive">
            {t("formCanvas.cantAnswer")}
          </p>
        ) : Object.keys(errors).length > 0 ? (
          <p role="alert" className="text-sm text-destructive">
            {t("formCanvas.someAnswersNeedLook")}
          </p>
        ) : submit.error && !submitProblems(submit.error) ? (
          <p role="alert" className="text-sm text-destructive">
            {submitError?.errorCode === "form_changed"
              ? t("formCanvas.formChanged")
              : submit.error instanceof Error
                ? submit.error.message
                : t("database.formSubmitFailed")}
          </p>
        ) : null}
        <div>
          <Button
            type="button"
            disabled={!canEdit || !ready || submit.isPending}
            onClick={() => void send()}
          >
            {submit.isPending
              ? t("database.formSubmitting")
              : t("database.formSubmit")}
          </Button>
          {!canEdit ? (
            <p className="mt-2 text-xs text-muted-foreground">
              {t("database.formEditorAccessRequired")}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
