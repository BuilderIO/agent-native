import { appBasePath } from "@agent-native/core/client/api-path";
import {
  callAction,
  notifySessionInvalidated,
  useActionQuery,
  useSession,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { signInJourney } from "@agent-native/core/shared";
import { BlockRegistryProvider } from "@agent-native/toolkit/app/blocks";
import {
  CONTENT_FORM_ANSWERING_ANONYMOUSLY,
  type ContentFormAnswerEntry,
  type ContentFormDraft,
  type ContentFormProblem,
  type ContentFormRead,
  type ContentFormReceipt,
} from "@shared/content-forms";
import { formPageFillBlocks } from "@shared/form-canvas";
import {
  IconCheck,
  IconLink,
  IconLock,
  IconUsersGroup,
} from "@tabler/icons-react";
import {
  createContext,
  lazy,
  Suspense,
  useCallback,
  useContext,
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
  formMediaLinks,
  FormMediaLinksContext,
} from "@/components/editor/form-canvas/form-media-links";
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

const MEDIA_LINK_REFRESH_LEAD_MS = 5 * 60_000;
const MEDIA_LINK_REFRESH_MIN_MS = 60_000;
const MEDIA_LINK_RETRY_FIRST_MS = 15_000;
const MEDIA_LINK_RETRY_MAX_MS = 5 * 60_000;

const FORM_REFUSALS: ReadonlySet<string> = new Set([
  "form_not_found",
  "form_unavailable",
  "sign_in_required",
  "organization_only",
  "sender_changed",
]);

type SenderChange = "now_records_you" | "changed";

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

export type FormLinkLayout = "page" | "inline";

const FormLinkLayoutContext = createContext<FormLinkLayout>("page");
const FormLinkEditSpaceContext = createContext(false);

export function FormLinkInline({ children }: { children: ReactNode }) {
  return (
    <FormLinkLayoutContext.Provider value="inline">
      {children}
    </FormLinkLayoutContext.Provider>
  );
}

export const FORM_LINK_INLINE_FRAME =
  "not-prose my-2 rounded-lg border border-border bg-card px-4 py-4 text-card-foreground sm:px-5 sm:py-5";

function FormLinkFrame({
  children,
  label,
}: {
  children: ReactNode;
  label?: string | undefined;
}) {
  if (useContext(FormLinkLayoutContext) === "inline") {
    return (
      <section
        aria-label={label}
        data-content-form-inline=""
        className={FORM_LINK_INLINE_FRAME}
      >
        {children}
      </section>
    );
  }
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-16">
        {children}
      </div>
    </main>
  );
}

function FormLinkSkeleton() {
  const inline = useContext(FormLinkLayoutContext) === "inline";
  return (
    <FormLinkFrame>
      <div className={inline ? "grid gap-4" : "grid gap-6"} aria-busy="true">
        <Skeleton className={inline ? "h-6 w-1/2" : "h-9 w-2/3"} />
        <Skeleton className="h-4 w-full" />
        {(inline ? [0, 1] : [0, 1, 2]).map((index) => (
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

export function FormLinkNotice({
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
  if (useContext(FormLinkLayoutContext) === "inline") {
    return (
      <div
        role="status"
        data-content-form-inline=""
        className="not-prose my-2 flex items-start gap-3 rounded-lg border border-border bg-muted/30 px-4 py-3 text-foreground"
      >
        <div className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground">
          {icon}
        </div>
        <div className="grid min-w-0 flex-1 gap-1.5">
          <p className="text-sm font-medium">{message}</p>
          {detail ? (
            <p className="text-xs text-muted-foreground">{detail}</p>
          ) : null}
          {action ? <div className="pt-0.5">{action}</div> : null}
        </div>
      </div>
    );
  }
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
  const inline = useContext(FormLinkLayoutContext) === "inline";
  return (
    <Button
      type="button"
      {...(inline ? { size: "sm" as const } : {})}
      onClick={() => {
        markFormLinkSignIn(formLinkTabStorage(), token);
        window.location.assign(formLinkSignInHref());
      }}
    >
      {t("formShare.signIn")}
    </Button>
  );
}

export type FormLinkUnreadable = "form_not_found" | "form_unavailable";

export interface FormLinkHost {
  documentId: string;
  formPage: ReactNode;
}

export function FormLinkPage({ token }: { token: string }) {
  return <FormLinkView token={token} />;
}

export function FormLinkView({
  token,
  layout = "page",
  unreadable,
  controls,
  reserveEditSpace = false,
  host,
  laterCopy,
}: {
  token: string;
  layout?: FormLinkLayout | undefined;
  unreadable?: ((code: FormLinkUnreadable) => ReactNode) | undefined;
  controls?: ReactNode;
  reserveEditSpace?: boolean | undefined;
  host?: FormLinkHost | undefined;
  laterCopy?: ReactNode;
}) {
  return (
    <FormLinkLayoutContext.Provider value={layout}>
      <FormLinkEditSpaceContext.Provider value={reserveEditSpace}>
        <FormLinkRead
          key={token}
          token={token}
          unreadable={unreadable}
          controls={controls}
          host={host}
          laterCopy={laterCopy}
        />
      </FormLinkEditSpaceContext.Provider>
    </FormLinkLayoutContext.Provider>
  );
}

function FormLinkRead({
  token,
  unreadable,
  controls,
  host,
  laterCopy,
}: {
  token: string;
  unreadable: ((code: FormLinkUnreadable) => ReactNode) | undefined;
  controls: ReactNode;
  host: FormLinkHost | undefined;
  laterCopy: ReactNode;
}) {
  const t = useT();
  const layout = useContext(FormLinkLayoutContext);
  const { session, status, retry } = useSession();
  const known = status === "authenticated" || status === "unauthenticated";
  const signedInEmail =
    status === "authenticated" ? (session?.email ?? null) : null;
  const owner = formLinkDraftOwner(signedInEmail);
  const read = useActionQuery<ContentFormRead>(
    "get-content-form",
    {
      link: token,
      answeringAs: signedInEmail ?? CONTENT_FORM_ANSWERING_ANONYMOUSLY,
      ...(host ? { hostDocumentId: host.documentId } : {}),
    },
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
    if (title && layout === "page") document.title = title;
  }, [layout, title]);
  const mediaExpiresAt = read.data?.media?.expiresAt;
  const refetchRead = read.refetch;
  useEffect(() => {
    if (!mediaExpiresAt) return;
    const expiresAt = Date.parse(mediaExpiresAt);
    if (!Number.isFinite(expiresAt)) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = async (retryMs: number) => {
      const result = await refetchRead();
      if (cancelled || !result.isError) return;
      if (FORM_REFUSALS.has(errorCodeOf(result.error) ?? "")) return;
      timer = setTimeout(
        () => void refresh(Math.min(retryMs * 2, MEDIA_LINK_RETRY_MAX_MS)),
        retryMs,
      );
    };
    timer = setTimeout(
      () => void refresh(MEDIA_LINK_RETRY_FIRST_MS),
      Math.max(
        expiresAt - Date.now() - MEDIA_LINK_REFRESH_LEAD_MS,
        MEDIA_LINK_REFRESH_MIN_MS,
      ),
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mediaExpiresAt, refetchRead]);

  const [senderChange, setSenderChange] = useState<SenderChange | null>(null);
  const [refreshingSender, setRefreshingSender] = useState(false);
  const [senderRefreshes, setSenderRefreshes] = useState(0);
  const refreshing = useRef(false);
  const senderMoved = useCallback((change: SenderChange | null) => {
    if (change) setSenderChange(change);
    if (refreshing.current) return;
    refreshing.current = true;
    setRefreshingSender(true);
    void notifySessionInvalidated().finally(() => {
      refreshing.current = false;
      setRefreshingSender(false);
      setSenderRefreshes((count) => count + 1);
    });
  }, []);
  const refetchedFor = useRef(0);
  useEffect(() => {
    if (senderRefreshes === refetchedFor.current) return;
    refetchedFor.current = senderRefreshes;
    void read.refetch();
  }, [read, senderRefreshes]);
  const readMoved =
    read.isError && errorCodeOf(read.error) === "sender_changed";
  const shown =
    read.isError && FORM_REFUSALS.has(errorCodeOf(read.error) ?? "")
      ? undefined
      : read.data;
  const hadForm = read.data !== undefined;
  const [movedFor, setMovedFor] = useState<string | null>(null);
  useEffect(() => {
    if (!readMoved || movedFor === owner) return;
    setMovedFor(owner);
    senderMoved(hadForm ? "changed" : null);
  }, [hadForm, movedFor, owner, readMoved, senderMoved]);

  if (status === "unavailable") {
    return (
      <QueryErrorFrame>
        <QueryErrorState onRetry={retry} retrying={false} />
      </QueryErrorFrame>
    );
  }
  if (
    !known ||
    read.isPending ||
    (readMoved && (refreshingSender || movedFor !== owner))
  ) {
    return <FormLinkSkeleton />;
  }
  if (read.isError && shown === undefined) {
    const code = errorCodeOf(read.error);
    if (
      unreadable &&
      (code === "form_not_found" || code === "form_unavailable")
    ) {
      return unreadable(code);
    }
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
      <QueryErrorFrame>
        <QueryErrorState
          onRetry={() => (readMoved ? senderMoved(null) : void read.refetch())}
          retrying={read.isFetching || refreshingSender}
        />
      </QueryErrorFrame>
    );
  }
  if (shown === undefined) return <FormLinkSkeleton />;
  if (host && shown.hostIsFormPage) return host.formPage;
  if (laterCopy) return laterCopy;
  return (
    <FormLinkAnswering
      key={owner}
      controls={controls}
      token={token}
      owner={owner}
      read={shown}
      signedInEmail={signedInEmail}
      reload={() => void read.refetch()}
      senderChange={senderChange}
      onSenderChanged={senderMoved}
      onSend={() => setSenderChange(null)}
    />
  );
}

function QueryErrorFrame({ children }: { children: ReactNode }) {
  if (useContext(FormLinkLayoutContext) === "inline") {
    return (
      <div
        data-content-form-inline=""
        className="not-prose my-2 flex rounded-lg border border-border"
      >
        {children}
      </div>
    );
  }
  return <main className="flex min-h-screen bg-background">{children}</main>;
}

type Failure =
  | { kind: "needs_changes"; problems: ContentFormProblem[] }
  | { kind: "sender_changed"; change: SenderChange }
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
      <h2 className="content-form-inline-label text-sm font-medium text-foreground">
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
  entries: ContentFormAnswerEntry[];
  answeringAs: string;
  sequence: number;
}

function FormLinkAnswering({
  token,
  controls,
  owner,
  read,
  signedInEmail,
  reload,
  senderChange,
  onSenderChanged,
  onSend,
}: {
  token: string;
  controls: ReactNode;
  owner: string;
  read: ContentFormRead;
  signedInEmail: string | null;
  reload: () => void;
  senderChange: SenderChange | null;
  onSenderChanged: (change: SenderChange) => void;
  onSend: () => void;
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
  const [attempt, setAttempt] = useState<ContentFormAnswerEntry[] | null>(() =>
    initial.status === "draft" ? (initial.draft.attempt ?? null) : null,
  );
  const attemptRef = useRef(attempt);
  attemptRef.current = attempt;
  const [browserKeeps, setBrowserKeeps] = useState(
    initial.status !== "unavailable",
  );
  const draftAt = useRef(
    initial.status === "draft" ? initial.draft.updatedAt : null,
  );
  const touched = useRef(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<Failure | null>(() =>
    initial.status === "draft" && initial.draft.attempt
      ? { kind: "connection" }
      : null,
  );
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
  const halted = useRef(false);
  const saveQueue = useRef<LatestWinsQueue<string, DraftSaveRequest> | null>(
    null,
  );
  const draftSaves = useCallback(() => {
    saveQueue.current ??= createLatestWinsQueue<string, DraftSaveRequest>(
      async (link, request) => {
        if (unmounted.current || halted.current) return;
        await callAction("save-content-form-draft", {
          link,
          answers: request.entries,
          answeringAs: request.answeringAs,
        });
        if (request.sequence === saveSequence.current) setDraftSave("saved");
      },
      (_link, request, error) => {
        if (errorCodeOf(error) === "sender_changed") {
          halted.current = true;
          setDraftSave("idle");
          onSenderChanged("changed");
          return;
        }
        if (request.sequence === saveSequence.current) setDraftSave("failed");
      },
    );
    return saveQueue.current;
  }, [onSenderChanged]);
  const rootRef = useRef<HTMLDivElement>(null);
  const thanksRef = useRef<HTMLHeadingElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const [generation, setGeneration] = useState(0);

  const refusal = read.answering.refusal;
  const answeringAs =
    read.answering.as === "signed_in" && signedInEmail
      ? signedInEmail
      : CONTENT_FORM_ANSWERING_ANONYMOUSLY;
  const serverDrafts =
    read.answering.as === "signed_in" &&
    read.answering.canSubmit &&
    !!signedInEmail;
  const serverDraft = useActionQuery<ContentFormDraft | null>(
    "get-content-form-draft",
    { link: token, answeringAs },
    {
      enabled: serverDrafts,
      queryKeyScope: [owner],
      retry: false,
      refetchOnWindowFocus: false,
      staleTime: Number.POSITIVE_INFINITY,
    },
  );
  const [draftApplied, setDraftApplied] = useState(false);
  const [draftSkipped, setDraftSkipped] = useState(false);

  useEffect(() => {
    const draft = serverDraft.data;
    if (draft === undefined) return;
    if (
      draft &&
      !touched.current &&
      !(
        draftAt.current &&
        Date.parse(draftAt.current) >= Date.parse(draft.updatedAt)
      )
    ) {
      draftAt.current = draft.updatedAt;
      setAnswers(formLinkAnswersFromEntries(read.questions, draft.answers));
    }
    setDraftApplied(true);
  }, [read.questions, serverDraft.data]);

  const draftError = serverDraft.isError ? serverDraft.error : null;
  const draftMoved = errorCodeOf(draftError) === "sender_changed";
  useEffect(() => {
    if (draftMoved) onSenderChanged("changed");
  }, [draftMoved, onSenderChanged]);
  const draftLoading =
    serverDrafts && !draftApplied && !draftSkipped && !draftError;
  const draftUnread =
    serverDrafts && !draftApplied && !draftSkipped && !!draftError;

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
  const mediaLinks = useMemo(
    () => formMediaLinks(read.media?.links ?? []),
    [read.media],
  );
  const placed = useMemo(
    () => (page === null ? null : formPageFillBlocks(page)),
    [page],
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
        answeringAs,
        sequence: saveSequence.current,
      };
      saveTimer.current = {
        request,
        timer: setTimeout(flushDraftSave, SERVER_DRAFT_DELAY_MS),
      };
    },
    [answeringAs, flushDraftSave, read.questions, serverDrafts],
  );

  useEffect(() => {
    unmounted.current = false;
    return () => {
      unmounted.current = true;
      if (saveTimer.current) clearTimeout(saveTimer.current.timer);
      saveTimer.current = null;
    };
  }, []);

  useEffect(() => {
    if (receipt) thanksRef.current?.focus();
  }, [receipt]);

  const keep = useCallback(
    (
      next: FormLinkAnswers,
      key: string,
      sent: ContentFormAnswerEntry[] | null,
    ) => {
      const updatedAt = new Date().toISOString();
      draftAt.current = updatedAt;
      setBrowserKeeps(
        writeFormLinkBrowserDraft(storage, token, owner, {
          answers: next,
          idempotencyKey: key,
          updatedAt,
          ...(sent ? { attempt: sent } : {}),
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
      if (sending.current || attemptRef.current) return;
      touched.current = true;
      halted.current = false;
      const next = { ...answersRef.current, [key]: value };
      answersRef.current = next;
      setAnswers(next);
      keep(next, keyRef.current, null);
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

  function settle(key: string) {
    attemptRef.current = null;
    setAttempt(null);
    keep(answersRef.current, key, null);
  }

  async function send(key = idempotencyKey) {
    if (sending.current || !questions || draftLoading || draftUnread) return;
    sending.current = true;
    halted.current = false;
    setPending(true);
    setFailure(null);
    onSend();
    const carried = attemptRef.current !== null && key === keyRef.current;
    const entries =
      carried && attemptRef.current
        ? attemptRef.current
        : formLinkAnswerEntries(read.questions, answersRef.current);
    attemptRef.current = entries;
    setAttempt(entries);
    keep(answersRef.current, key, entries);
    flushDraftSave();
    try {
      await draftSaves().settled(token);
      const result = await callAction("submit-content-form", {
        link: token,
        idempotencyKey: key,
        answers: entries,
        answeringAs,
      });
      if (result.outcome === "submitted") {
        clearFormLinkBrowserDraft(storage, token, owner);
        attemptRef.current = null;
        setAttempt(null);
        setErrors({});
        setReceipt(result.receipt);
        reload();
        if (serverDrafts) void serverDraft.refetch();
        return;
      }
      settle(key);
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
        attemptRef.current = null;
        setAttempt(null);
        reload();
        return;
      }
      const outcomeUnknown =
        typeof failed.status !== "number" ||
        failed.status >= 500 ||
        (carried && FORM_REFUSALS.has(code ?? ""));
      if (!outcomeUnknown) settle(key);
      if (code === "sender_changed") {
        onSenderChanged(
          answeringAs === CONTENT_FORM_ANSWERING_ANONYMOUSLY
            ? "now_records_you"
            : "changed",
        );
        requestAnimationFrame(() => alertRef.current?.focus());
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
    attemptRef.current = null;
    setAttempt(null);
    setReceipt(null);
    setAnswers({});
    setErrors({});
    setFailure(null);
    setIdempotencyKey(key);
    setGeneration((current) => current + 1);
  }

  const inline = useContext(FormLinkLayoutContext) === "inline";
  const editSpace = useContext(FormLinkEditSpaceContext);
  const title = inline ? (
    <div
      className={`flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 sm:flex-nowrap${editSpace ? " pe-9" : ""}`}
    >
      <h2 className="content-form-inline-title min-w-0 break-words font-semibold tracking-tight text-foreground">
        {read.title}
      </h2>
      {controls}
    </div>
  ) : (
    <h1 className="break-words text-3xl font-semibold tracking-tight text-foreground">
      {read.title}
    </h1>
  );

  if (receipt) {
    const thanks =
      receipt.thankYouMessage.trim() || t("formShare.defaultThanks");
    const ThanksHeading = inline ? "h2" : "h1";
    return (
      <FormLinkFrame label={read.title}>
        <div
          className={`grid justify-items-center gap-4 text-center ${inline ? "py-4" : "py-10"}`}
        >
          <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
            <IconCheck className="size-5" aria-hidden />
          </div>
          <ThanksHeading
            ref={thanksRef}
            tabIndex={-1}
            className={`${inline ? "content-form-inline-title " : ""}whitespace-pre-line break-words text-lg font-medium text-foreground outline-none`}
          >
            {thanks}
          </ThanksHeading>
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
      <FormLinkFrame label={read.title}>
        <div className={inline ? "grid gap-4" : "grid gap-6"}>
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
      <FormLinkFrame label={read.title}>
        <div className={inline ? "grid gap-4" : "grid gap-6"}>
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
  const kept = draftLoading
    ? t("formShare.loadingSaved")
    : !browserKeeps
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
    <FormLinkFrame label={read.title}>
      <div ref={rootRef} className="grid gap-4">
        {title}
        <ClipFormLinkContext.Provider value={token}>
          <FormCanvasContext.Provider value={fill}>
            <FormMediaLinksContext.Provider value={mediaLinks}>
              <BlockRegistryProvider
                registry={formLinkBlockRegistry}
                ctx={blockContext}
              >
                <div
                  className="form-canvas--fill min-w-0"
                  inert={pending || attempt !== null}
                >
                  {page !== null ? (
                    <Suspense fallback={<Skeleton className="h-24 w-full" />}>
                      <VisualEditor
                        key={`${generation}:${page}`}
                        content={placed?.content ?? page}
                        onChange={() => {}}
                        editable={false}
                      />
                    </Suspense>
                  ) : null}
                </div>
              </BlockRegistryProvider>
            </FormMediaLinksContext.Provider>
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
            failure={
              senderChange
                ? { kind: "sender_changed", change: senderChange }
                : failure
            }
            hasErrors={Object.keys(errors).length > 0}
            alertRef={alertRef}
            onRetry={() => void send()}
            onSendAsNew={sendAsNew}
            token={token}
          />
          {draftUnread ? (
            <div
              role="alert"
              className="grid gap-2 rounded-md border border-border bg-muted/35 px-3 py-2 text-sm text-foreground"
            >
              <p>{t("formShare.draftLoadFailed")}</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void serverDraft.refetch()}
                >
                  {t("formShare.retry")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setDraftSkipped(true)}
                >
                  {t("formShare.continueWithShown")}
                </Button>
              </div>
            </div>
          ) : null}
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
              <Button
                type="submit"
                disabled={pending || draftLoading || draftUnread}
              >
                {pending ? t("formShare.sending") : t("formShare.submit")}
              </Button>
            </div>
          )}
          {noQuestions || !questions ? null : (
            <p role="status" className="text-xs text-muted-foreground">
              {identity} {kept}
            </p>
          )}
        </form>
      </div>
    </FormLinkFrame>
  );
}

function failureMessage(
  failure: Failure | null,
  t: ReturnType<typeof useT>,
): string {
  switch (failure?.kind) {
    case undefined:
    case "needs_changes":
      return t("formShare.needsChanges");
    case "sender_changed":
      return failure.change === "now_records_you"
        ? t("formShare.nowRecordsYou")
        : t("formShare.answeringChanged");
    case "too_many":
      return t("formShare.tooManyAnswers", { seconds: failure.seconds });
    case "connection":
      return t("formShare.connectionDropped");
    case "changed":
      return t("formShare.formChanged");
    case "conflict":
      return t("formShare.idempotencyConflict");
    case "sign_in":
      return t("formShare.signInAgain");
    case "closed":
      return t("formShare.closed");
    case "gone":
      return t("formShare.linkBroken");
    case "other":
      return t("formShare.sendFailed");
  }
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
  const message = failureMessage(failure, t);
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
