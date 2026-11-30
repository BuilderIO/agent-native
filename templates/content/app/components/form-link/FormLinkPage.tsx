import { appBasePath } from "@agent-native/core/client/api-path";
import {
  callAction,
  useActionQuery,
  useSession,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { signInJourney } from "@agent-native/core/shared";
import { BlockRegistryProvider } from "@agent-native/toolkit/app/blocks";
import type {
  ContentFormDraft,
  ContentFormProblem,
  ContentFormRead,
  ContentFormReceipt,
} from "@shared/content-forms";
import { formPageFillBlocks } from "@shared/form-canvas";
import { withContentFormMediaLinks } from "@shared/form-link-canvas";
import {
  IconCheck,
  IconLink,
  IconLock,
  IconUsersGroup,
} from "@tabler/icons-react";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { formLinkBlockRegistry } from "@/blocks/formLinkBlockRegistry";
import { ClipFormLinkContext } from "@/components/editor/clip-embed/clip-form-link";
import {
  FormCanvasContext,
  type FormCanvasFillValue,
} from "@/components/editor/form-canvas/form-canvas-context";
import {
  createLatestWinsQueue,
  type LatestWinsQueue,
} from "@/components/editor/form-canvas/latest-wins-queue";
import { QueryErrorState } from "@/components/QueryErrorState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import {
  formLinkAnswerEntries,
  formLinkAnswersFromEntries,
  formLinkColumns,
  formLinkProblemsByQuestion,
  formLinkQuestionsByBlock,
  formLinkQuestionsPage,
  type FormLinkAnswers,
} from "./form-link-answers";
import {
  clearFormLinkBrowserDraft,
  formLinkBrowserStorage,
  formLinkDraftOwner,
  formLinkTabStorage,
  markFormLinkSignIn,
  newFormLinkIdempotencyKey,
  restoreFormLinkBrowserDraft,
  writeFormLinkBrowserDraft,
} from "./form-link-drafts";

const VisualEditor = lazy(async () => {
  const module = await import("@/components/editor/VisualEditor");
  return { default: module.VisualEditor };
});

const SERVER_DRAFT_DELAY_MS = 800;

interface ActionFailure {
  status?: unknown;
  errorCode?: unknown;
  details?: { retryAfterSeconds?: unknown; receipt?: unknown };
}

function failureOf(error: unknown): ActionFailure {
  return error && typeof error === "object" ? (error as ActionFailure) : {};
}

function errorCodeOf(error: unknown): string | null {
  const code = failureOf(error).errorCode;
  return typeof code === "string" ? code : null;
}

export function formLinkSignInHref(): string {
  const { pathname, search, hash } = window.location;
  const here = `${pathname}${search}${hash}`;
  return (
    signInJourney({ at: here, basePath: appBasePath() }).signInHref ?? here
  );
}

function formatDate(iso: string, locale: string | undefined) {
  return new Date(iso).toLocaleDateString(locale, { dateStyle: "medium" });
}

function FormLinkFrame({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-16">
        {children}
      </div>
    </main>
  );
}

function FormLinkSkeleton() {
  return (
    <FormLinkFrame>
      <div className="grid gap-6" aria-busy="true">
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-4 w-full" />
        {[0, 1, 2].map((index) => (
          <div key={index} className="grid gap-2">
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-9 w-full" />
          </div>
        ))}
        <Skeleton className="h-9 w-24" />
      </div>
    </FormLinkFrame>
  );
}

function FormLinkNotice({
  icon,
  message,
  detail,
  action,
}: {
  icon: ReactNode;
  message: string;
  detail?: string | undefined;
  action?: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <section className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="flex size-12 items-center justify-center rounded-xl border border-border bg-muted text-muted-foreground">
          {icon}
        </div>
        <h1 className="text-lg font-medium">{message}</h1>
        {detail ? (
          <p className="text-sm text-muted-foreground">{detail}</p>
        ) : null}
        {action}
      </section>
    </main>
  );
}

function SignInButton({ token }: { token: string }) {
  const t = useT();
  return (
    <Button
      type="button"
      onClick={() => {
        markFormLinkSignIn(formLinkTabStorage(), token);
        window.location.assign(formLinkSignInHref());
      }}
    >
      {t("formShare.signIn")}
    </Button>
  );
}

export function FormLinkPage({ token }: { token: string }) {
  const t = useT();
  const { session, status, retry } = useSession();
  const known = status === "authenticated" || status === "unauthenticated";
  const signedInEmail =
    status === "authenticated" ? (session?.email ?? null) : null;
  const owner = formLinkDraftOwner(signedInEmail);
  const read = useActionQuery<ContentFormRead>(
    "get-content-form",
    { link: token },
    {
      enabled: known,
      queryKeyScope: [owner],
      retry: false,
      refetchOnWindowFocus: false,
      staleTime: 5 * 60_000,
    },
  );
  const title = read.data?.title;
  useEffect(() => {
    if (title) document.title = title;
  }, [title]);

  if (status === "unavailable") {
    return (
      <main className="flex min-h-screen bg-background">
        <QueryErrorState onRetry={retry} retrying={false} />
      </main>
    );
  }
  if (!known || read.isPending) return <FormLinkSkeleton />;
  if (read.isError) {
    const code = errorCodeOf(read.error);
    if (code === "form_not_found") {
      return (
        <FormLinkNotice
          icon={<IconLink size={22} />}
          message={t("formShare.linkBroken")}
        />
      );
    }
    if (code === "form_unavailable") {
      return (
        <FormLinkNotice
          icon={<IconLink size={22} />}
          message={t("formShare.unavailable")}
        />
      );
    }
    if (code === "sign_in_required") {
      return (
        <FormLinkNotice
          icon={<IconLock size={22} />}
          message={t("formShare.signInRequired")}
          action={<SignInButton token={token} />}
        />
      );
    }
    if (code === "organization_only") {
      return (
        <FormLinkNotice
          icon={<IconUsersGroup size={22} />}
          message={t("formShare.organizationOnly")}
          detail={
            signedInEmail
              ? t("formShare.signedInAs", { email: signedInEmail })
              : undefined
          }
        />
      );
    }
    return (
      <main className="flex min-h-screen bg-background">
        <QueryErrorState
          onRetry={() => void read.refetch()}
          retrying={read.isFetching}
        />
      </main>
    );
  }
  return (
    <FormLinkAnswering
      key={owner}
      token={token}
      owner={owner}
      read={read.data}
      signedInEmail={signedInEmail}
      reload={() => void read.refetch()}
    />
  );
}

type Failure =
  | { kind: "needs_changes"; problems: ContentFormProblem[] }
  | { kind: "too_many"; seconds: number }
  | { kind: "connection" }
  | { kind: "changed" }
  | { kind: "conflict" }
  | { kind: "sign_in" }
  | { kind: "closed" }
  | { kind: "gone" }
  | { kind: "other" };

type DraftSave = "idle" | "saving" | "saved" | "failed";

function ReceiptAnswers({ receipt }: { receipt: ContentFormReceipt }) {
  const t = useT();
  return (
    <section className="grid w-full gap-2 text-start">
      <h2 className="text-sm font-medium text-foreground">
        {t("formShare.whatYouSent")}
      </h2>
      <dl className="grid gap-3 rounded-lg border border-border p-4">
        {receipt.answers.map((answer) => (
          <div key={answer.question} className="grid min-w-0 gap-0.5">
            <dt className="break-words text-xs text-muted-foreground">
              {answer.wording}
            </dt>
            <dd className="whitespace-pre-line break-words text-sm text-foreground">
              {receiptValueText(answer.value)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function receiptValueText(value: unknown): string {
  if (Array.isArray(value)) return value.map(receiptValueText).join(", ");
  if (value === true) return "✓";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (value && typeof value === "object" && "start" in value) {
    const { start, end, includeTime } = value as {
      start?: unknown;
      end?: unknown;
      includeTime?: unknown;
    };
    return [start, end]
      .filter((part) => typeof part === "string")
      .map((part) => receiptDateText(part, includeTime === true))
      .join(" – ");
  }
  return value === null || value === undefined ? "" : JSON.stringify(value);
}

function receiptDateText(iso: string, withTime: boolean): string {
  const date = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T00:00:00` : iso,
  );
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(
    undefined,
    withTime
      ? { dateStyle: "medium", timeStyle: "short" }
      : { dateStyle: "medium" },
  );
}

function SentLine({ receipt }: { receipt: ContentFormReceipt }) {
  const t = useT();
  const date = formatDate(receipt.submittedAt, undefined);
  return (
    <p className="text-sm text-muted-foreground">
      {receipt.sender.kind === "anonymous"
        ? t("formShare.sentAnonymously", { date })
        : t("formShare.sentAs", { email: receipt.sender.email, date })}
    </p>
  );
}

interface DraftSaveRequest {
  entries: ReturnType<typeof formLinkAnswerEntries>;
  sequence: number;
}

function FormLinkAnswering({
  token,
  owner,
  read,
  signedInEmail,
  reload,
}: {
  token: string;
  owner: string;
  read: ContentFormRead;
  signedInEmail: string | null;
  reload: () => void;
}) {
  const t = useT();
  const storage = useMemo(() => formLinkBrowserStorage(), []);
  const [initial] = useState(() =>
    restoreFormLinkBrowserDraft(storage, formLinkTabStorage(), token, owner),
  );
  const [answers, setAnswers] = useState<FormLinkAnswers>(() =>
    initial.status === "draft"
      ? formLinkAnswersFromEntries(
          read.questions,
          Object.entries(initial.draft.answers).map(([question, value]) => ({
            question,
            value,
          })),
        )
      : {},
  );
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    initial.status === "draft"
      ? initial.draft.idempotencyKey
      : newFormLinkIdempotencyKey(),
  );
  const [browserKeeps, setBrowserKeeps] = useState(
    initial.status !== "unavailable",
  );
  const draftAt = useRef(
    initial.status === "draft" ? initial.draft.updatedAt : null,
  );
  const touched = useRef(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<Failure | null>(null);
  const [receipt, setReceipt] = useState<ContentFormReceipt | null>(null);
  const [pending, setPending] = useState(false);
  const sending = useRef(false);
  const [draftSave, setDraftSave] = useState<DraftSave>("idle");
  const saveTimer = useRef<{
    timer: ReturnType<typeof setTimeout>;
    request: DraftSaveRequest;
  } | null>(null);
  const saveSequence = useRef(0);
  const unmounted = useRef(false);
  const saveQueue = useRef<LatestWinsQueue<string, DraftSaveRequest> | null>(
    null,
  );
  const draftSaves = useCallback(() => {
    saveQueue.current ??= createLatestWinsQueue<string, DraftSaveRequest>(
      async (link, request) => {
        if (unmounted.current) return;
        await callAction("save-content-form-draft", {
          link,
          answers: request.entries,
        });
        if (request.sequence === saveSequence.current) setDraftSave("saved");
      },
      (_link, request) => {
        if (request.sequence === saveSequence.current) setDraftSave("failed");
      },
    );
    return saveQueue.current;
  }, []);
  const rootRef = useRef<HTMLDivElement>(null);
  const thanksRef = useRef<HTMLHeadingElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const [generation, setGeneration] = useState(0);

  const refusal = read.answering.refusal;
  const serverDrafts =
    read.answering.as === "signed_in" &&
    read.answering.canSubmit &&
    !!signedInEmail;
  const serverDraft = useActionQuery<ContentFormDraft | null>(
    "get-content-form-draft",
    { link: token },
    {
      enabled: serverDrafts,
      queryKeyScope: [owner],
      retry: false,
      refetchOnWindowFocus: false,
      staleTime: Number.POSITIVE_INFINITY,
    },
  );

  useEffect(() => {
    const draft = serverDraft.data;
    if (!draft || touched.current) return;
    if (
      draftAt.current &&
      Date.parse(draftAt.current) >= Date.parse(draft.updatedAt)
    ) {
      return;
    }
    draftAt.current = draft.updatedAt;
    setAnswers(formLinkAnswersFromEntries(read.questions, draft.answers));
  }, [read.questions, serverDraft.data]);

  useEffect(() => {
    if (refusal?.code === "already_answered") {
      clearFormLinkBrowserDraft(storage, token, owner);
    }
  }, [owner, refusal?.code, storage, token]);

  const page = useMemo(
    () =>
      read.canvas ??
      (read.questions.length > 0
        ? formLinkQuestionsPage(read.questions)
        : null),
    [read.canvas, read.questions],
  );
  const canvas = useMemo(
    () =>
      page === null
        ? null
        : withContentFormMediaLinks(page, read.media?.links ?? []),
    [page, read.media],
  );
  const placed = useMemo(
    () => (canvas === null ? null : formPageFillBlocks(canvas)),
    [canvas],
  );
  const questions = useMemo(
    () =>
      placed ? formLinkQuestionsByBlock(read.questions, placed.blocks) : null,
    [placed, read.questions],
  );
  const columns = useMemo(
    () => formLinkColumns(read.questions),
    [read.questions],
  );
  const shownKeys = useMemo(
    () => new Set(read.questions.map((question) => question.key)),
    [read.questions],
  );

  const flushDraftSave = useCallback(() => {
    const waiting = saveTimer.current;
    if (!waiting) return;
    clearTimeout(waiting.timer);
    saveTimer.current = null;
    draftSaves().push(token, waiting.request);
  }, [draftSaves, token]);

  const saveToAccount = useCallback(
    (next: FormLinkAnswers) => {
      if (!serverDrafts) return;
      if (saveTimer.current) clearTimeout(saveTimer.current.timer);
      saveSequence.current += 1;
      setDraftSave("saving");
      const request = {
        entries: formLinkAnswerEntries(read.questions, next),
        sequence: saveSequence.current,
      };
      saveTimer.current = {
        request,
        timer: setTimeout(flushDraftSave, SERVER_DRAFT_DELAY_MS),
      };
    },
    [flushDraftSave, read.questions, serverDrafts],
  );

  useEffect(() => {
    unmounted.current = false;
    return () => {
      unmounted.current = true;
      if (saveTimer.current) clearTimeout(saveTimer.current.timer);
      saveTimer.current = null;
    };
  }, []);

  const keep = useCallback(
    (next: FormLinkAnswers, key: string) => {
      const updatedAt = new Date().toISOString();
      draftAt.current = updatedAt;
      setBrowserKeeps(
        writeFormLinkBrowserDraft(storage, token, owner, {
          answers: next,
          idempotencyKey: key,
          updatedAt,
        }),
      );
    },
    [owner, storage, token],
  );

  const answersRef = useRef(answers);
  answersRef.current = answers;
  const keyRef = useRef(idempotencyKey);
  keyRef.current = idempotencyKey;
  const setAnswer = useCallback(
    (key: string, value: FormLinkAnswers[string]) => {
      if (sending.current) return;
      touched.current = true;
      const next = { ...answersRef.current, [key]: value };
      answersRef.current = next;
      setAnswers(next);
      keep(next, keyRef.current);
      saveToAccount(next);
      setErrors((current) => {
        if (!(key in current)) return current;
        const rest = { ...current };
        delete rest[key];
        return rest;
      });
    },
    [keep, saveToAccount],
  );

  const fill = useMemo<FormCanvasFillValue>(
    () => ({
      mode: "fill",
      choices: "rows",
      columns,
      questions: questions ?? new Map(),
      answers,
      errors,
      setAnswer,
    }),
    [answers, columns, errors, questions, setAnswer],
  );
  const blockContext = useMemo(
    () => ({
      dialect: "nfm" as const,
      documentId: `form-link:${token}`,
      canEdit: false,
    }),
    [token],
  );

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
      if (!target) {
        alertRef.current?.focus();
        return;
      }
      target.scrollIntoView({ block: "center" });
      target
        .querySelector<HTMLElement>("input, textarea, button")
        ?.focus({ preventScroll: true });
    });
  };

  async function send(key = idempotencyKey) {
    if (sending.current || !questions) return;
    sending.current = true;
    setPending(true);
    setFailure(null);
    const sent = answersRef.current;
    keep(sent, key);
    flushDraftSave();
    try {
      await draftSaves().settled(token);
      const result = await callAction("submit-content-form", {
        link: token,
        idempotencyKey: key,
        answers: formLinkAnswerEntries(read.questions, sent),
      });
      if (result.outcome === "submitted") {
        clearFormLinkBrowserDraft(storage, token, owner);
        setErrors({});
        setReceipt(result.receipt);
        reload();
        if (serverDrafts) void serverDraft.refetch();
        requestAnimationFrame(() => thanksRef.current?.focus());
        return;
      }
      const found = formLinkProblemsByQuestion(result.problems);
      setErrors(found);
      setFailure({
        kind: "needs_changes",
        problems: result.problems.filter(
          (problem) => !shownKeys.has(problem.question),
        ),
      });
      focusFirstProblem(found);
    } catch (error) {
      const failed = failureOf(error);
      const code = errorCodeOf(error);
      if (code === "already_answered") {
        clearFormLinkBrowserDraft(storage, token, owner);
        reload();
        return;
      }
      const next: Failure =
        typeof failed.status !== "number"
          ? { kind: "connection" }
          : code === "too_many_submissions"
            ? {
                kind: "too_many",
                seconds:
                  typeof failed.details?.retryAfterSeconds === "number"
                    ? failed.details.retryAfterSeconds
                    : 60,
              }
            : code === "form_changed"
              ? { kind: "changed" }
              : code === "idempotency_conflict"
                ? { kind: "conflict" }
                : code === "sign_in_required"
                  ? { kind: "sign_in" }
                  : code === "form_closed"
                    ? { kind: "closed" }
                    : code === "form_not_found" || code === "form_unavailable"
                      ? { kind: "gone" }
                      : { kind: "other" };
      setFailure(next);
      if (next.kind === "changed") reload();
      requestAnimationFrame(() => alertRef.current?.focus());
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  function sendAsNew() {
    const key = newFormLinkIdempotencyKey();
    setIdempotencyKey(key);
    void send(key);
  }

  function startOver() {
    const key = newFormLinkIdempotencyKey();
    touched.current = true;
    setReceipt(null);
    setAnswers({});
    setErrors({});
    setFailure(null);
    setIdempotencyKey(key);
    setGeneration((current) => current + 1);
  }

  const title = (
    <h1 className="break-words text-3xl font-semibold tracking-tight text-foreground">
      {read.title}
    </h1>
  );

  if (receipt) {
    const thanks =
      receipt.thankYouMessage.trim() || t("formShare.defaultThanks");
    return (
      <FormLinkFrame>
        <div className="grid justify-items-center gap-4 py-10 text-center">
          <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
            <IconCheck className="size-5" aria-hidden />
          </div>
          <h1
            ref={thanksRef}
            tabIndex={-1}
            className="whitespace-pre-line break-words text-lg font-medium text-foreground outline-none"
          >
            {thanks}
          </h1>
          <SentLine receipt={receipt} />
          {receipt.sender.kind === "signed_in" ? (
            <ReceiptAnswers receipt={receipt} />
          ) : null}
          {read.answering.canSubmit ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={startOver}
            >
              {t("formShare.sendAnother")}
            </Button>
          ) : null}
        </div>
      </FormLinkFrame>
    );
  }

  if (refusal?.code === "already_answered") {
    const [latest = null] = read.sent;
    return (
      <FormLinkFrame>
        <div className="grid gap-6">
          {title}
          <p className="text-sm text-muted-foreground">
            {latest
              ? t("formShare.alreadyAnswered", {
                  date: formatDate(latest.submittedAt, undefined),
                })
              : refusal.message}
          </p>
          {latest ? <ReceiptAnswers receipt={latest} /> : null}
        </div>
      </FormLinkFrame>
    );
  }

  if (refusal?.code === "form_closed") {
    return (
      <FormLinkFrame>
        <div className="grid gap-6">
          {title}
          <p className="rounded-lg border border-border bg-muted/35 p-4 text-sm text-muted-foreground">
            {t("formShare.closed")}
          </p>
        </div>
      </FormLinkFrame>
    );
  }

  const identity =
    read.answering.as === "signed_in"
      ? signedInEmail
        ? t("formShare.answeringAs", { email: signedInEmail })
        : ""
      : signedInEmail
        ? t("formShare.answeringAnonymouslySignedIn")
        : t("formShare.answeringAnonymously");
  const kept = !browserKeeps
    ? t("formShare.browserCantKeep")
    : draftSave === "saving"
      ? t("formShare.saving")
      : draftSave === "failed"
        ? t("formShare.draftSaveFailed")
        : serverDrafts
          ? t("formShare.savedEverywhere")
          : t("formShare.savedHere");
  const noQuestions = read.questions.length === 0;

  return (
    <FormLinkFrame>
      <div ref={rootRef} className="grid gap-4">
        {title}
        <ClipFormLinkContext.Provider value={token}>
          <FormCanvasContext.Provider value={fill}>
            <BlockRegistryProvider
              registry={formLinkBlockRegistry}
              ctx={blockContext}
            >
              <div className="form-canvas--fill min-w-0" inert={pending}>
                {canvas !== null ? (
                  <Suspense fallback={<Skeleton className="h-24 w-full" />}>
                    <VisualEditor
                      key={`${generation}:${canvas}`}
                      content={placed?.content ?? canvas}
                      onChange={() => {}}
                      editable={false}
                    />
                  </Suspense>
                ) : null}
              </div>
            </BlockRegistryProvider>
          </FormCanvasContext.Provider>
        </ClipFormLinkContext.Provider>
        <form
          noValidate
          className="mt-2 grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <FailureNotice
            failure={failure}
            hasErrors={Object.keys(errors).length > 0}
            alertRef={alertRef}
            onRetry={() => void send()}
            onSendAsNew={sendAsNew}
            token={token}
          />
          {noQuestions ? (
            <p className="text-sm text-muted-foreground">
              {t("formShare.noQuestions")}
            </p>
          ) : !questions ? (
            <p role="alert" className="text-sm text-destructive">
              {t("formShare.cantAnswer")}
            </p>
          ) : (
            <div>
              <Button type="submit" disabled={pending}>
                {pending ? t("formShare.sending") : t("formShare.submit")}
              </Button>
            </div>
          )}
          {noQuestions || !questions ? null : (
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {identity} {kept}
            </p>
          )}
        </form>
      </div>
    </FormLinkFrame>
  );
}

function FailureNotice({
  failure,
  hasErrors,
  alertRef,
  onRetry,
  onSendAsNew,
  token,
}: {
  failure: Failure | null;
  hasErrors: boolean;
  alertRef: React.RefObject<HTMLDivElement | null>;
  onRetry: () => void;
  onSendAsNew: () => void;
  token: string;
}) {
  const t = useT();
  if (!failure && !hasErrors) return null;
  const message =
    !failure || failure.kind === "needs_changes"
      ? t("formShare.needsChanges")
      : failure.kind === "too_many"
        ? t("formShare.tooManyAnswers", { seconds: failure.seconds })
        : failure.kind === "connection"
          ? t("formShare.connectionDropped")
          : failure.kind === "changed"
            ? t("formShare.formChanged")
            : failure.kind === "conflict"
              ? t("formShare.idempotencyConflict")
              : failure.kind === "sign_in"
                ? t("formShare.signInAgain")
                : failure.kind === "closed"
                  ? t("formShare.closed")
                  : failure.kind === "gone"
                    ? t("formShare.linkBroken")
                    : t("formShare.sendFailed");
  const extra =
    failure?.kind === "needs_changes" ? failure.problems : ([] as const);
  return (
    <div
      ref={alertRef}
      role="alert"
      tabIndex={-1}
      className="grid gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive outline-none"
    >
      <p>{message}</p>
      {extra.length > 0 ? (
        <ul className="list-disc ps-5 text-xs">
          {extra.map((problem) => (
            <li key={`${problem.question}:${problem.message}`}>
              {problem.message}
            </li>
          ))}
        </ul>
      ) : null}
      {failure?.kind === "connection" ? (
        <div>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            {t("formShare.retry")}
          </Button>
        </div>
      ) : failure?.kind === "conflict" ? (
        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onSendAsNew}
          >
            {t("formShare.sendAsNew")}
          </Button>
        </div>
      ) : failure?.kind === "sign_in" ? (
        <div>
          <SignInButton token={token} />
        </div>
      ) : null}
    </div>
  );
}
