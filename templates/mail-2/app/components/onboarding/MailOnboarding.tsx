import { trackEvent } from "@agent-native/core/client/analytics";
import { useDelayedLoading } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useOrgRole } from "@agent-native/core/client/org/hooks";
import { IconCheck } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import type { MailSplitConfiguration } from "../../../shared/mail-local-types";
import {
  isMailFirstRunPastSplitSetup,
  sameMailOnboardingState,
  resolveMailOnboardingFlowIndex,
  shouldOpenMailFirstRun,
  type MailOnboardingPatch,
  type MailOnboardingState,
} from "../../../shared/mail-onboarding-state";
import { MailHousePart, useMailHouseRoot } from "../../house/mail-house";
import { isEditableKeyTarget, useKeyContext } from "../../lib/key-dispatcher";
import {
  isTerminalActionError,
  useActionMutation,
  useActionQuery,
  useSession,
} from "../../lib/mail-action-hooks";
import { saveMailSetting } from "../settings/mail-settings-store";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import { MailOnboardingLabels } from "./MailOnboardingLabels";
import { MailOnboardingMailboxLabels } from "./MailOnboardingMailboxLabels";
import { MailOnboardingReminderSetup } from "./MailOnboardingReminderSetup";
import {
  MailOnboardingShell as SplitShell,
  MailOnboardingSkipContext,
} from "./MailOnboardingShell";
import { MailOnboardingSplits } from "./MailOnboardingSplits";

import "./mail-onboarding.css";

type OnboardingReadResult = { state: MailOnboardingState | null };
type OnboardingWriteResult = { state: MailOnboardingState };

const PENDING_ONBOARDING_SKIP_PREFIX = "mail-2.onboarding-pending-skip:";
const pendingOnboardingSkipsMemory = new Set<string>();

function pendingSkipStorageKey(scope: string): string {
  return `${PENDING_ONBOARDING_SKIP_PREFIX}${scope}`;
}

function hasPendingOnboardingSkip(scope: string | null): boolean {
  if (!scope) return false;
  if (pendingOnboardingSkipsMemory.has(scope)) return true;
  try {
    return (
      typeof window !== "undefined" &&
      window.localStorage.getItem(pendingSkipStorageKey(scope)) === "1"
    );
  } catch {
    return false;
  }
}

function markPendingOnboardingSkip(scope: string | null): void {
  if (!scope) return;
  pendingOnboardingSkipsMemory.add(scope);
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(pendingSkipStorageKey(scope), "1");
    }
  } catch {}
}

function clearPendingOnboardingSkip(scope: string | null): void {
  if (!scope) return;
  pendingOnboardingSkipsMemory.delete(scope);
  try {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(pendingSkipStorageKey(scope));
    }
  } catch {}
}

export function resetPendingOnboardingSkipsForTests(): void {
  for (const scope of pendingOnboardingSkipsMemory) {
    try {
      if (typeof window !== "undefined") {
        window.localStorage.removeItem(pendingSkipStorageKey(scope));
      }
    } catch {}
  }
  pendingOnboardingSkipsMemory.clear();
}

type FlowStepId =
  | "welcome"
  | "auto-archive"
  | "split-inbox"
  | "write-with-ai"
  | "reminder-defaults"
  | "ask-ai"
  | "invite-teammate";

const FLOW_STEP_IDS: readonly FlowStepId[] = [
  "welcome",
  "auto-archive",
  "split-inbox",
  "write-with-ai",
  "reminder-defaults",
  "ask-ai",
  "invite-teammate",
];

type ChapterId = "connect" | "organize" | "accelerate";

export const CHAPTERS: readonly {
  id: ChapterId;
  labelKey: string;
  steps: readonly (FlowStepId | "done")[];
}[] = [
  {
    id: "connect",
    labelKey: "mail.onboarding.chapterConnect",
    steps: [],
  },
  {
    id: "organize",
    labelKey: "mail.onboarding.chapterOrganize",
    steps: ["auto-archive", "split-inbox"],
  },
  {
    id: "accelerate",
    labelKey: "mail.onboarding.chapterAccelerate",
    steps: [
      "write-with-ai",
      "reminder-defaults",
      "ask-ai",
      "invite-teammate",
      "done",
    ],
  },
];

function chapterCount(
  chapter: (typeof CHAPTERS)[number],
  canInvite: boolean,
): number {
  if (chapter.id === "connect") return 1;
  return chapter.steps.filter((step) => canInvite || step !== "invite-teammate")
    .length;
}

function flowSteps(canInvite: boolean): readonly FlowStepId[] {
  return FLOW_STEP_IDS.filter(
    (step) => canInvite || step !== "invite-teammate",
  );
}

function chapterStepIds(
  chapter: (typeof CHAPTERS)[number],
  steps: readonly FlowStepId[],
): FlowStepId[] {
  return chapter.steps.filter(
    (step): step is FlowStepId => step !== "done" && steps.includes(step),
  );
}

export function chapterState(
  chapter: (typeof CHAPTERS)[number],
  position: number,
  canInvite: boolean,
  connected: boolean,
): "completed" | "active" | "upcoming" {
  // A mailbox is only connected once the account is. Claiming the connect
  // chapter is done while the inbox still says "Gmail is not connected" is a
  // contradiction the setup header must not print.
  if (chapter.id === "connect") return connected ? "completed" : "active";
  const steps = flowSteps(canInvite);
  const ids = chapterStepIds(chapter, steps);
  const start = Math.min(...ids.map((id) => steps.indexOf(id)));
  const end = Math.max(...ids.map((id) => steps.indexOf(id)));
  if (position > end) return "completed";
  if (position >= start) return "active";
  return "upcoming";
}

export function chapterFilledBlocks(
  chapter: (typeof CHAPTERS)[number],
  position: number,
  canInvite: boolean,
  connected: boolean,
): number {
  if (chapter.id === "connect") return connected ? 1 : 0;
  const steps = flowSteps(canInvite);
  const ids = chapterStepIds(chapter, steps);
  const start = Math.min(...ids.map((id) => steps.indexOf(id)));
  const count = chapterCount(chapter, canInvite);
  return Math.max(0, Math.min(count, position - start + 1));
}

function useMailOnboarding() {
  const { session, status: sessionStatus } = useSession();
  const userId = session?.authUserId ?? session?.userId;
  const orgId = session?.orgId;
  const readReady =
    sessionStatus === "authenticated" &&
    Boolean(userId?.trim()) &&
    Boolean(orgId?.trim());
  const readScope = readReady
    ? JSON.stringify([userId?.trim(), orgId?.trim()])
    : null;
  const activeRead = useRef({ scope: readScope, generation: 0 });
  if (activeRead.current.scope !== readScope)
    activeRead.current = {
      scope: readScope,
      generation: activeRead.current.generation + 1,
    };
  const readGeneration = activeRead.current.generation;
  const completionInstance = useId();
  const mounted = useRef(true);
  const stoppedReads = useRef(new Set<string>());
  const [, setStopRevision] = useState(0);
  const stopRead = useCallback((scope: string) => {
    if (stoppedReads.current.has(scope)) return;
    stoppedReads.current.add(scope);
    if (mounted.current) setStopRevision((revision) => revision + 1);
  }, []);
  const sameIdentity = useCallback(
    () =>
      mounted.current &&
      readScope !== null &&
      activeRead.current.scope === readScope &&
      activeRead.current.generation === readGeneration,
    [readGeneration, readScope],
  );
  const currentReadIdentity = useCallback(
    () => sameIdentity() && !stoppedReads.current.has(readScope ?? ""),
    [readScope, sameIdentity],
  );
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const queryClient = useQueryClient();
  const setupQueryKey = useMemo(
    () => ["action", "get-mail-onboarding-state", {}, userId, orgId],
    [userId, orgId],
  );
  const stateRevision = useRef(0);
  const writing = useRef(false);
  const readContext = useRef<{
    scope: string | null;
    generation: number;
    revision: number;
    duringWrite: boolean;
    dataUpdates: number;
  } | null>(null);
  const [canonicalRead, setCanonicalRead] = useState<{
    scope: string;
    generation: number;
    state: MailOnboardingState | null;
  } | null>(null);
  const initialReadVerified = useRef(false);
  const repairedRevision = useRef<number | null>(null);
  const writeAcknowledged = useRef(false);
  const bookkeepingGeneration = useRef(readGeneration);
  if (bookkeepingGeneration.current !== readGeneration) {
    bookkeepingGeneration.current = readGeneration;
    stateRevision.current = 0;
    writing.current = false;
    readContext.current = null;
    initialReadVerified.current = false;
    repairedRevision.current = null;
    writeAcknowledged.current = false;
  }
  const beforeSend = useCallback(() => {
    if (!currentReadIdentity())
      throw new Error("Setup read identity is inactive or stopped.");
    readContext.current = {
      scope: readScope,
      generation: readGeneration,
      revision: stateRevision.current,
      duringWrite: writing.current,
      dataUpdates:
        queryClient.getQueryState(setupQueryKey)?.dataUpdateCount ?? 0,
    };
    return Promise.resolve();
  }, [
    currentReadIdentity,
    queryClient,
    readGeneration,
    readScope,
    setupQueryKey,
  ]);
  // A failed completion read cannot be treated as an unfinished mailbox.
  const establishedQuery = useActionQuery<{ established: boolean }>(
    "get-mail-mailbox-established",
    {},
    {
      enabled: readReady,
      queryKeyScope: [userId, orgId, readGeneration, completionInstance],
      retry: false,
      refetchOnReconnect: false,
      refetchOnMount: false,
      retryOnMount: false,
    },
  );
  const recordCanonicalRead = useCallback(
    (result: OnboardingReadResult) => {
      if (!currentReadIdentity() || readScope === null) return;
      setCanonicalRead({
        scope: readScope,
        generation: readGeneration,
        state: result.state,
      });
    },
    [currentReadIdentity, readGeneration, readScope],
  );
  const query = useActionQuery<OnboardingReadResult>(
    "get-mail-onboarding-state",
    {},
    {
      enabled: readReady && !stoppedReads.current.has(readScope ?? ""),
      beforeSend,
      onServerResult: recordCanonicalRead,
      queryKeyScope: [userId, orgId],
      retry: false,
      refetchOnReconnect: false,
      refetchOnMount: "always",
      staleTime: 0,
      retryOnMount: false,
    },
  );
  const newlyStoppedRead = Boolean(
    readScope &&
    query.error &&
    isTerminalActionError(query.error) &&
    !stoppedReads.current.has(readScope),
  );
  if (readScope && newlyStoppedRead) stoppedReads.current.add(readScope);
  const readStopped = readScope !== null && stoppedReads.current.has(readScope);
  useEffect(() => {
    if (newlyStoppedRead) setStopRevision((revision) => revision + 1);
  }, [newlyStoppedRead]);
  const mutation = useActionMutation<
    OnboardingWriteResult,
    MailOnboardingPatch
  >("update-mail-onboarding-state");
  const [overlay, setOverlay] = useState<
    | {
        scope: string | null;
        generation: number;
        state: MailOnboardingState | null;
      }
    | undefined
  >(undefined);
  const savedState =
    overlay?.scope === readScope && overlay.generation === readGeneration
      ? overlay.state
      : undefined;
  const setSavedState = useCallback(
    (value: MailOnboardingState | null | undefined) => {
      if (!sameIdentity()) return;
      setOverlay(
        value === undefined
          ? undefined
          : { scope: readScope, generation: readGeneration, state: value },
      );
    },
    [readGeneration, readScope, sameIdentity],
  );
  // A deferred query can be pending without fetching; unread is not a missing SQL row.
  const state = savedState === undefined ? query.data?.state : savedState;
  const receipt = canonicalRead;
  const cachedState = query.data?.state;
  // Cache hydration also counts as a fetch after mount, so eligibility needs a server receipt.
  if (
    !initialReadVerified.current &&
    receipt !== null &&
    receipt.scope === readScope &&
    receipt.generation === readGeneration &&
    !query.isFetching &&
    !query.error &&
    cachedState !== undefined &&
    (cachedState === receipt.state ||
      (cachedState !== null &&
        receipt.state !== null &&
        sameMailOnboardingState(cachedState, receipt.state)))
  )
    initialReadVerified.current = true;

  const update = useCallback(
    async (patch: MailOnboardingPatch) => {
      if (
        !currentReadIdentity() ||
        state === undefined ||
        !initialReadVerified.current
      )
        throw new Error("Setup identity is inactive, stopped, or unread.");
      const previous = state;
      stateRevision.current += 1;
      writing.current = true;
      writeAcknowledged.current = false;
      // Keep the acknowledged screen visible until this save is confirmed.
      setSavedState(previous);
      try {
        const result = await mutation.mutateAsync(patch);
        if (sameIdentity()) {
          writeAcknowledged.current = true;
          setSavedState(result.state);
        }
        return result.state;
      } catch (error) {
        setSavedState(previous);
        throw error;
      } finally {
        if (sameIdentity()) {
          stateRevision.current += 1;
          writing.current = false;
        }
      }
    },
    [
      currentReadIdentity,
      mutation.mutateAsync,
      sameIdentity,
      setSavedState,
      state,
    ],
  );

  const refetch = useCallback(async () => {
    if (!currentReadIdentity() || !readScope)
      throw new Error("Setup read identity is inactive or stopped.");
    const revision = stateRevision.current;
    const startedDuringWrite = writing.current;
    const dataUpdates =
      queryClient.getQueryState(setupQueryKey)?.dataUpdateCount ?? 0;
    let result: Awaited<ReturnType<typeof query.refetch>>;
    try {
      result = await query.refetch();
    } catch (error) {
      if (isTerminalActionError(error)) stopRead(readScope);
      throw error;
    }
    if (result.error && isTerminalActionError(result.error))
      stopRead(readScope);
    if (
      currentReadIdentity() &&
      !startedDuringWrite &&
      !writing.current &&
      revision === stateRevision.current &&
      (queryClient.getQueryState(setupQueryKey)?.dataUpdateCount ?? 0) >
        dataUpdates &&
      result.data &&
      !result.error
    ) {
      setSavedState(result.data.state);
    }
    return result;
  }, [
    currentReadIdentity,
    query.refetch,
    queryClient,
    readScope,
    setupQueryKey,
    setSavedState,
    stopRead,
  ]);

  useEffect(() => {
    if (
      !currentReadIdentity() ||
      readStopped ||
      savedState === undefined ||
      writing.current ||
      query.isFetching ||
      query.error ||
      !query.data
    )
      return;
    const cached = query.data.state;
    const matches =
      cached === savedState ||
      (cached !== null &&
        savedState !== null &&
        sameMailOnboardingState(cached, savedState));
    const read = readContext.current;
    const currentRead =
      read !== null &&
      read.scope === readScope &&
      read.generation === readGeneration &&
      read.revision === stateRevision.current &&
      !read.duringWrite &&
      (queryClient.getQueryState(setupQueryKey)?.dataUpdateCount ?? 0) >
        read.dataUpdates;
    if (matches || currentRead) {
      setSavedState(undefined);
      return;
    }
    // A read that overlapped an acknowledged save cannot settle its result.
    // Verify once after that save rather than applying the older snapshot.
    if (
      writeAcknowledged.current &&
      repairedRevision.current !== stateRevision.current
    ) {
      repairedRevision.current = stateRevision.current;
      void refetch().catch(() => undefined);
    }
  }, [
    currentReadIdentity,
    readScope,
    readGeneration,
    readStopped,
    query.data,
    query.error,
    query.isFetching,
    queryClient,
    setupQueryKey,
    refetch,
    savedState,
    setSavedState,
  ]);

  const awaitingRead =
    !query.error && (state === undefined || !initialReadVerified.current);
  // The split step sets completion before the wizard ends.
  const entryCompletion = useRef<{
    generation: number;
    established: boolean | undefined;
  }>({
    generation: readGeneration,
    established: undefined,
  });
  if (entryCompletion.current.generation !== readGeneration)
    entryCompletion.current = {
      generation: readGeneration,
      established: undefined,
    };
  if (
    readReady &&
    entryCompletion.current.established === undefined &&
    !establishedQuery.isLoading &&
    !establishedQuery.isFetching &&
    !establishedQuery.error &&
    typeof establishedQuery.data?.established === "boolean"
  )
    entryCompletion.current.established = establishedQuery.data.established;
  const completion = entryCompletion.current.established;
  // A finished state seen once for this user stays finished: a later read for another scope or a
  // failed-open read that comes back empty is absent data, not a reset.
  const finishedUser = useRef<string | null>(null);
  if (userId && state && state.status !== "in_progress")
    finishedUser.current = userId;
  const finishedBefore =
    state === null && Boolean(userId) && finishedUser.current === userId;
  const establishedPending =
    readReady &&
    completion === undefined &&
    (establishedQuery.isLoading || establishedQuery.isFetching);
  const establishedError =
    completion === undefined &&
    (Boolean(establishedQuery.error) ||
      (readReady &&
        !establishedPending &&
        typeof establishedQuery.data?.established !== "boolean"));
  const retryReads = async () => {
    await Promise.all([
      refetch(),
      ...(establishedError ? [establishedQuery.refetch()] : []),
    ]);
  };

  return {
    state,
    readScope,
    readReady,
    readStopped,
    identityGeneration: readGeneration,
    sameIdentity,
    currentReadIdentity,
    loading: query.isLoading || awaitingRead,
    loadError: Boolean(query.error) || establishedError,
    mailboxEstablished:
      (completion === true && !isMailFirstRunPastSplitSetup(state)) ||
      finishedBefore,
    establishedPending,
    readPending:
      query.isLoading || query.isFetching || awaitingRead || establishedPending,
    refetch: retryReads,
    saving: writing.current,
    update,
  };
}

export type MailOnboardingRead = ReturnType<typeof useMailOnboarding>;
const MailOnboardingContext = createContext<MailOnboardingRead | null>(null);

export function MailOnboardingProvider({ children }: { children: ReactNode }) {
  const onboarding = useMailOnboarding();
  return (
    <MailOnboardingContext.Provider value={onboarding}>
      {children}
    </MailOnboardingContext.Provider>
  );
}

function ProgressHeader({
  position,
  connected,
}: {
  position: number;
  connected: boolean;
}) {
  const t = useT();
  const orgRole = useOrgRole();
  const canInvite = orgRole.canInviteMembers;
  return (
    <div className="mail-onboarding-progress" aria-hidden="true">
      {CHAPTERS.map((chapter) => {
        const status = chapterState(chapter, position, canInvite, connected);
        const filled = chapterFilledBlocks(
          chapter,
          position,
          canInvite,
          connected,
        );
        const blocks = chapterCount(chapter, canInvite);
        const label = t(chapter.labelKey);
        const [firstWord, ...rest] = label.split(" ");
        return (
          <div
            key={chapter.id}
            className={`mail-onboarding-chapter mail-onboarding-chapter--${status}`}
          >
            <span className="mail-onboarding-chapter-label">
              <span className="mail-onboarding-chapter-label-ghost">
                {firstWord}
                {rest.length > 0 ? ` ${rest.join(" ")}` : ""}
              </span>
              <span className="mail-onboarding-chapter-label-text">
                <span className="mail-onboarding-chapter-label-word">
                  {firstWord}
                </span>
                {rest.length > 0 ? (
                  <span className="mail-onboarding-chapter-label-rest">
                    {` ${rest.join(" ")}`}
                  </span>
                ) : null}
              </span>
            </span>
            <span className="mail-onboarding-chapter-indicator">
              <span className="mail-onboarding-chapter-blocks">
                {Array.from({ length: blocks }, (_, index) => (
                  <span
                    key={index}
                    className={`mail-onboarding-chapter-block${
                      index < filled
                        ? " mail-onboarding-chapter-block--filled"
                        : ""
                    }`}
                  />
                ))}
              </span>
              <IconCheck
                aria-hidden="true"
                className="mail-onboarding-chapter-check"
                size={16}
                stroke={2}
              />
            </span>
          </div>
        );
      })}
    </div>
  );
}

const WELCOME_STEP_KEYS = [
  "mail.onboarding.welcomeStepSort",
  "mail.onboarding.welcomeStepLearn",
  "mail.onboarding.welcomeStepPersonalize",
] as const;

function LoadingWelcome({
  onComplete,
  connected,
}: {
  onComplete: () => void;
  connected: boolean;
}) {
  const t = useT();
  const [current, setCurrent] = useState(0);
  const [finished, setFinished] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const startedRef = useRef(false);

  useEffect(() => {
    if (finished && !startedRef.current) {
      startedRef.current = true;
      const timer = setTimeout(() => onCompleteRef.current(), 1000);
      return () => clearTimeout(timer);
    }
  }, [finished]);

  useEffect(() => {
    if (current >= WELCOME_STEP_KEYS.length - 1) {
      const timer = setTimeout(() => setFinished(true), 2000);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => setCurrent((index) => index + 1), 2000);
    return () => clearTimeout(timer);
  }, [current]);

  return (
    <div className="mail-onboarding-welcome">
      <div className="mail-onboarding-welcome-spinner" />
      <h1 className="mail-onboarding-welcome-title">
        {t("mail.onboarding.welcomeTitle")}
      </h1>
      <p className="mail-onboarding-welcome-subtitle">
        {connected
          ? t("mail.onboarding.welcomeSubtitle")
          : t("mail.onboarding.welcomeSubtitleNoAccount")}
      </p>
      <div className="mail-onboarding-welcome-steps">
        {WELCOME_STEP_KEYS.map((key, index) => {
          const complete = finished || index < current;
          return (
            <div
              key={key}
              className={`mail-onboarding-welcome-step${
                complete ? " is-complete" : ""
              }`}
            >
              <span className="mail-onboarding-welcome-step-label">
                {t(key)}
              </span>
              {complete ? (
                <IconCheck
                  aria-hidden="true"
                  className="mail-onboarding-welcome-step-check"
                  size={20}
                  stroke={2}
                />
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SplitToggle({
  enabled,
  onChange,
  ariaLabel,
}: {
  enabled: boolean;
  onChange: () => void;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-label={ariaLabel}
      className={`mail-onboarding-toggle${enabled ? " is-enabled" : ""}`}
      onClick={(event) => {
        event.stopPropagation();
        onChange();
      }}
    >
      <span className="mail-onboarding-toggle-thumb" />
    </button>
  );
}

type PreviewThread = {
  id: string;
  sender: string;
  subject?: string;
  subjectKey?: string;
  date: string;
  label?: "marketing" | "news" | "pitch" | "social";
  split?: "team" | "vip" | "calendar";
};

const PREVIEW_THREADS: readonly PreviewThread[] = [
  {
    id: "t1",
    sender: "Maria Howard",
    subject: "Sales contract",
    date: "12 OCT",
  },
  {
    id: "t2",
    sender: "Arlene McCoy",
    subjectKey: "mail.onboarding.previewJob",
    date: "12 OCT",
    split: "vip",
  },
  {
    id: "t3",
    sender: "Savannah Nguyen",
    subject: "Q2 review agenda",
    date: "11 OCT",
    split: "team",
  },
  {
    id: "t4",
    sender: "Kristin Watson",
    subjectKey: "mail.onboarding.previewContract",
    date: "11 OCT",
  },
  {
    id: "t5",
    sender: "Jenny Wilson",
    subject: "Roadmap updates",
    date: "10 OCT",
    split: "team",
  },
  {
    id: "t6",
    sender: "Paper Trail",
    subject: "Your weekly newsletter is here",
    date: "10 OCT",
    label: "news",
  },
  {
    id: "t7",
    sender: "Esther Ruan",
    subject: "Customer survey results",
    date: "9 OCT",
  },
  {
    id: "t8",
    sender: "United Airlines",
    subject: "eTicket itinerary and receipt",
    date: "9 OCT",
    split: "calendar",
  },
  {
    id: "t9",
    sender: "Nimbus Store",
    subject: "Weekend sale: 40% off everything",
    date: "8 OCT",
    label: "marketing",
  },
  {
    id: "t10",
    sender: "Marcus Webb",
    subject: "Partnership proposal — next steps?",
    date: "8 OCT",
    label: "pitch",
  },
  {
    id: "t11",
    sender: "Priya Anand",
    subject: "Budget sign-off due Friday",
    date: "7 OCT",
  },
  {
    id: "t12",
    sender: "Circles App",
    subject: "You have 3 new invitations",
    date: "7 OCT",
    label: "social",
  },
];

function PreviewWindow({
  tabs,
  activeTab,
  onSelectTab,
  threads,
  hiddenThreadIds,
}: {
  tabs: readonly string[];
  activeTab: string;
  onSelectTab?: (tab: string) => void;
  threads: readonly PreviewThread[];
  hiddenThreadIds?: ReadonlySet<string>;
}) {
  const t = useT();
  return (
    <div className="mail-onboarding-preview-window">
      <div className="mail-onboarding-preview-chrome">
        <span className="mail-onboarding-preview-lights">
          <span className="mail-onboarding-preview-dot" />
          <span className="mail-onboarding-preview-dot" />
          <span className="mail-onboarding-preview-dot" />
        </span>
      </div>
      {tabs.length > 0 ? (
        <div className="mail-onboarding-preview-tabs" role="tablist">
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={tab === activeTab}
              className={`mail-onboarding-preview-tab${
                tab === activeTab ? " is-active" : ""
              }`}
              onClick={onSelectTab ? () => onSelectTab(tab) : undefined}
            >
              {tab}
            </button>
          ))}
        </div>
      ) : null}
      <div className="mail-onboarding-preview-threads">
        {threads.map((thread) => (
          <div
            key={thread.id}
            className={`mail-onboarding-preview-thread${
              hiddenThreadIds?.has(thread.id) ? " is-hidden" : ""
            }`}
          >
            <span className="mail-onboarding-preview-from">
              {thread.sender}
            </span>
            <span className="mail-onboarding-preview-subject">
              {thread.subjectKey ? t(thread.subjectKey) : thread.subject}
            </span>
            <span className="mail-onboarding-preview-date">{thread.date}</span>
          </div>
        ))}
        {threads.length === 0 ? (
          <p className="mail-onboarding-preview-empty"> </p>
        ) : null}
      </div>
    </div>
  );
}

const AUTO_ARCHIVE_LABELS = [
  { id: "marketing", labelKey: "mail.onboarding.autoArchiveMarketing" },
  { id: "news", labelKey: "mail.onboarding.autoArchiveNews" },
  { id: "pitch", labelKey: "mail.onboarding.autoArchivePitch" },
  { id: "social", labelKey: "mail.onboarding.autoArchiveSocial" },
] as const;

function AutoArchiveStep({
  onContinue,
  accountEmail,
}: {
  onContinue: () => void;
  accountEmail?: string | null;
}) {
  const t = useT();
  const [archived, setArchived] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  // Hold Continue until the label read lands, so the splits step shows a loading screen first. A
  // failed read keeps it held so the step shows its alert and Retry instead of advancing into an
  // empty review.
  const [labelsState, setLabelsState] = useState({
    pending: true,
    failed: false,
  });
  const toggle = (id: string) => {
    setArchived((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const [showArchivePreview, setShowArchivePreview] = useState(false);
  const hiddenThreadIds = new Set(
    PREVIEW_THREADS.filter(
      (thread) => thread.label && archived.has(thread.label),
    ).map((thread) => thread.id),
  );
  return (
    <SplitShell
      onContinue={onContinue}
      continueDisabled={Boolean(
        accountEmail?.trim() && (labelsState.pending || labelsState.failed),
      )}
      continueDisabledReason={t(
        labelsState.failed
          ? "mail.onboarding.labelsLoadFailed"
          : "mail.onboarding.labelsLoading",
      )}
      left={
        <div className="mail-onboarding-step">
          <MailOnboardingLabels
            accountEmail={accountEmail ?? null}
            onStateChange={setLabelsState}
          />
          <MailOnboardingMailboxLabels accountEmail={accountEmail ?? null} />
          <details
            className="mail-onboarding-archive-preview"
            onToggle={(event) =>
              setShowArchivePreview(event.currentTarget.open)
            }
          >
            <summary>{t("mail.onboarding.archivePreviewTitle")}</summary>
            <h2 className="mail-onboarding-step-intro">
              {t("mail.onboarding.autoArchiveTitle")}
            </h2>
            <p className="mail-onboarding-step-subtitle">
              {t("mail.onboarding.archivePreviewDescription")}
            </p>
            <div className="mail-onboarding-step-cards">
              <p className="mail-onboarding-step-intro">
                {t("mail.onboarding.archivePreviewOnly")}
              </p>
              {AUTO_ARCHIVE_LABELS.map(({ id, labelKey }) => {
                const selected = archived.has(id);
                return (
                  <div
                    key={id}
                    className={`mail-onboarding-archive-card${
                      selected ? " is-selected" : ""
                    }`}
                    role="button"
                    tabIndex={0}
                    aria-pressed={selected}
                    onClick={() => toggle(id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        toggle(id);
                      }
                    }}
                  >
                    <span className="mail-onboarding-archive-card-text">
                      <span className="mail-onboarding-archive-chip">
                        {t(labelKey)}
                      </span>
                      <span className="mail-onboarding-archive-card-description">
                        {t(`${labelKey}Description`)}
                      </span>
                    </span>
                    <span className="mail-onboarding-archive-card-control">
                      {selected ? (
                        <span className="mail-onboarding-archive-card-status">
                          {t("mail.onboarding.autoArchived")}
                        </span>
                      ) : null}
                      <span
                        className={`mail-onboarding-checkbox${
                          selected ? " is-checked" : ""
                        }`}
                        aria-hidden="true"
                      >
                        {selected ? (
                          <IconCheck
                            aria-hidden="true"
                            size={12}
                            stroke={2.5}
                          />
                        ) : null}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </details>
        </div>
      }
      right={
        showArchivePreview ? (
          <PreviewWindow
            tabs={[]}
            activeTab=""
            threads={PREVIEW_THREADS}
            hiddenThreadIds={hiddenThreadIds}
          />
        ) : (
          <div className="mail-onboarding-labels-explanation">
            <h2>{t("mail.onboarding.labelsExplainerTitle")}</h2>
            <p>{t("mail.onboarding.labelsExplainerBody")}</p>
          </div>
        )
      }
    />
  );
}

function OptionCard({
  title,
  description,
  tag,
  control,
  selected,
  onClick,
}: {
  title: string;
  description?: string;
  tag?: string;
  control?: ReactNode;
  selected?: boolean;
  onClick?: () => void;
}) {
  return (
    <div
      className={`mail-onboarding-option-card${
        selected ? " is-selected" : ""
      }${onClick ? " is-clickable" : ""}`}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-pressed={onClick ? selected : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      <span className="mail-onboarding-option-card-text">
        <span className="mail-onboarding-option-card-title">{title}</span>
        {description ? (
          <span className="mail-onboarding-option-card-description">
            {description}
          </span>
        ) : null}
      </span>
      <span className="mail-onboarding-option-card-actions">
        {tag ? (
          <span className="mail-onboarding-option-card-tag">{tag}</span>
        ) : null}
        {control ? (
          <span
            className="mail-onboarding-option-card-control"
            onClick={(event) => event.stopPropagation()}
          >
            {control}
          </span>
        ) : null}
      </span>
    </div>
  );
}

function DraftMock() {
  const t = useT();
  return (
    <div className="mail-onboarding-mock">
      <div className="mail-onboarding-mock-card">
        <p className="mail-onboarding-mock-label">
          {t("mail.onboarding.autoDraftMockLabel")}
        </p>
        <p className="mail-onboarding-mock-body">
          {t("mail.onboarding.autoDraftMockBody")}
        </p>
        <div className="mail-onboarding-mock-actions">
          <span className="mail-onboarding-mock-button">
            {t("mail.onboarding.autoDraftMockAction")}
          </span>
        </div>
      </div>
    </div>
  );
}

function AutoDraftStep({ onContinue }: { onContinue: () => void }) {
  const t = useT();
  const [followUps, setFollowUps] = useState(true);
  const saveAndContinue = () => {
    try {
      saveMailSetting("autoDraftResponses", true);
      saveMailSetting("autoDraftFollowups", followUps);
    } catch (error) {
      console.warn("Could not save the auto draft choices.", error);
      toast.error(t("mail.onboarding.saveFailed"));
      return;
    }
    onContinue();
  };
  return (
    <SplitShell
      onContinue={saveAndContinue}
      left={
        <div className="mail-onboarding-step">
          <div className="mail-onboarding-step-title">
            <h1 className="mail-onboarding-step-heading">
              {t("mail.onboarding.autoDraftTitle")}
            </h1>
            <p className="mail-onboarding-step-subtitle">
              {t("mail.onboarding.autoDraftSubtitle")}
            </p>
          </div>
          <div className="mail-onboarding-step-cards">
            <p className="mail-onboarding-step-intro">
              {t("mail.onboarding.autoDraftIntro")}
            </p>
            <OptionCard
              title={t("mail.onboarding.autoDraftResponses")}
              description={t("mail.onboarding.autoDraftResponsesDescription")}
              tag={t("mail.onboarding.defaultTag")}
            />
            <OptionCard
              title={t("mail.onboarding.autoDraftFollowUps")}
              description={t("mail.onboarding.autoDraftFollowUpsDescription")}
              selected={followUps}
              onClick={() => setFollowUps((value) => !value)}
              control={
                <SplitToggle
                  enabled={followUps}
                  onChange={() => setFollowUps((value) => !value)}
                  ariaLabel={t("mail.onboarding.autoDraftFollowUps")}
                />
              }
            />
          </div>
        </div>
      }
      right={<DraftMock />}
    />
  );
}

const ASK_AI_PROMPTS = [
  "mail.onboarding.askAiPromptWhere",
  "mail.onboarding.askAiPromptSummarize",
  "mail.onboarding.askAiPromptSchedule",
] as const;

function AskAiStep({ onContinue }: { onContinue: () => void }) {
  const t = useT();
  const [active, setActive] = useState(0);
  const activePrompt = ASK_AI_PROMPTS[active];
  return (
    <SplitShell
      keepRightWhenNarrow
      onContinue={onContinue}
      left={
        <div className="mail-onboarding-step">
          <div className="mail-onboarding-step-title">
            <h1 className="mail-onboarding-step-heading">
              {t("mail.onboarding.askAiTitle")}
            </h1>
            <p className="mail-onboarding-step-subtitle">
              {t("mail.onboarding.askAiSubtitle")}
            </p>
          </div>
          <div className="mail-onboarding-step-cards">
            <p className="mail-onboarding-step-intro">
              {t("mail.onboarding.askAiIntro")}
            </p>
            {ASK_AI_PROMPTS.map((key, index) => (
              <OptionCard
                key={key}
                title={t(key)}
                selected={index === active}
                onClick={() => setActive(index)}
              />
            ))}
          </div>
        </div>
      }
      right={
        <div className="mail-onboarding-mock">
          <div className="mail-onboarding-mock-card">
            <p className="mail-onboarding-mock-label">
              {activePrompt ? t(activePrompt) : null}
            </p>
            <p className="mail-onboarding-mock-body">
              {t(`mail.onboarding.askAiAnswer${active + 1}`)}
            </p>
          </div>
        </div>
      }
    />
  );
}

function InviteStep({ onContinue }: { onContinue: () => void }) {
  const t = useT();
  return (
    <SplitShell
      keepRightWhenNarrow
      onContinue={onContinue}
      left={
        <div className="mail-onboarding-step">
          <div className="mail-onboarding-step-title">
            <h1 className="mail-onboarding-step-heading">
              {t("mail.onboarding.inviteTitle")}
            </h1>
            <p className="mail-onboarding-step-subtitle">
              {t("mail.onboarding.inviteSubtitle")}
            </p>
          </div>
        </div>
      }
      right={
        <div className="mail-onboarding-mock">
          <div className="mail-onboarding-mock-card">
            <p className="mail-onboarding-mock-body">
              {t("mail.onboarding.inviteMock")}
            </p>
          </div>
        </div>
      }
    />
  );
}

const TUTORIAL_SHORTCUTS: readonly { keys: readonly string[] }[] = [
  { keys: ["mod", "K"] },
  { keys: ["J", "K"] },
  { keys: ["E"] },
  { keys: ["H"] },
  { keys: ["S"] },
  { keys: ["C"] },
  { keys: ["R"] },
  { keys: ["?"] },
];

function KeyboardIntro({ onFinish }: { onFinish: () => void }) {
  const t = useT();
  const modKey = /Mac|iPhone|iPad|iPod/i.test(navigator.platform)
    ? "⌘"
    : "Ctrl";
  return (
    <div className="mail-onboarding-complete">
      <div className="mail-onboarding-complete-card mail-onboarding-tutorial-card">
        <div className="mail-onboarding-complete-text">
          <h1 className="mail-onboarding-welcome-title">
            {t("mail.onboarding.tutorialTitle")}
          </h1>
          <p className="mail-onboarding-welcome-subtitle">
            {t("mail.onboarding.tutorialSubtitle")}
          </p>
        </div>
        <div className="mail-onboarding-tutorial-grid">
          {TUTORIAL_SHORTCUTS.map((shortcut, index) => (
            <div key={index} className="mail-onboarding-tutorial-row">
              <span className="mail-onboarding-tutorial-keys">
                {shortcut.keys.map((key, keyIndex) => (
                  <kbd key={keyIndex} className="mail-onboarding-key">
                    {key === "mod" ? modKey : key}
                  </kbd>
                ))}
              </span>
              <span className="mail-onboarding-tutorial-label">
                {t(`mail.onboarding.tutorialAction${index + 1}`)}
              </span>
            </div>
          ))}
        </div>
        <div className="mail-onboarding-complete-actions">
          <button
            type="button"
            className="mail-onboarding-start-button"
            onClick={onFinish}
          >
            {t("mail.onboarding.goToInbox")}
          </button>
        </div>
      </div>
    </div>
  );
}

function CompleteScreen({
  onStartTutorial,
  onGoToInbox,
}: {
  onStartTutorial: () => void;
  onGoToInbox: () => void;
}) {
  const t = useT();
  return (
    <div className="mail-onboarding-complete">
      <div className="mail-onboarding-complete-card">
        <div className="mail-onboarding-complete-text">
          <h1 className="mail-onboarding-welcome-title">
            {t("mail.onboarding.completeTitle")}
          </h1>
          <p className="mail-onboarding-welcome-subtitle">
            {t("mail.onboarding.completeSubtitle")}
          </p>
        </div>
        <div className="mail-onboarding-complete-actions">
          <button
            type="button"
            className="mail-onboarding-start-button"
            onClick={onStartTutorial}
          >
            <span>{t("mail.onboarding.startTutorial")}</span>
          </button>
          <span className="mail-onboarding-or">{t("mail.onboarding.or")}</span>
          <button
            type="button"
            className="mail-onboarding-inbox-button"
            onClick={onGoToInbox}
          >
            {t("mail.onboarding.goToInbox")}
          </button>
        </div>
      </div>
    </div>
  );
}

// The overlay is a raw aria-modal element, so nothing stops focus reaching the app behind it. Mark
// every sibling along the overlay's ancestor chain inert while it is mounted, and pull back any
// focus that lands in one of them (inert is not enforced everywhere, e.g. programmatic focus
// racing the attribute).
const MODAL_INTERACTION_KEYS = new Set([
  "Tab",
  "Enter",
  " ",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
]);

const NESTED_OVERLAY_SELECTOR = [
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[role="menu"]',
  '[role="listbox"]',
  "[data-radix-popper-content-wrapper]",
  "[data-radix-portal]",
].join(",");

const NESTED_OVERLAY_HOST_SELECTOR = ".mail-command-dialog-portal";

const BROWSER_SHORTCUT_KEYS = new Set(["r", "c", "+", "-", "=", "0"]);

function isBrowserShortcut(event: KeyboardEvent): boolean {
  if (/^F\d{1,2}$/.test(event.key)) return true;
  return (
    !event.altKey &&
    (event.metaKey || event.ctrlKey) &&
    BROWSER_SHORTCUT_KEYS.has(event.key.toLowerCase())
  );
}

function useModalFocusContainment(dialog: HTMLElement | null, stepKey: string) {
  useEffect(() => {
    if (!dialog) return;
    const doc = dialog.ownerDocument;
    const previous =
      doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
    const background: Element[] = [];
    for (
      let node: Element = dialog;
      node.parentElement;
      node = node.parentElement
    ) {
      for (const sibling of Array.from(node.parentElement.children)) {
        if (sibling === node || sibling.hasAttribute("inert")) continue;
        if (["SCRIPT", "STYLE", "LINK"].includes(sibling.tagName)) continue;
        if (
          sibling.matches(NESTED_OVERLAY_SELECTOR) ||
          sibling.matches(NESTED_OVERLAY_HOST_SELECTOR) ||
          sibling.querySelector(NESTED_OVERLAY_SELECTOR)
        )
          continue;
        sibling.setAttribute("inert", "");
        background.push(sibling);
      }
    }
    // Focus the container, not its first control: that is Skip, and a stray Enter would end onboarding.
    const pullBack = () => {
      dialog.tabIndex = -1;
      dialog.focus({ preventScroll: true });
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || dialog.contains(target)) return;
      if (target.closest(NESTED_OVERLAY_SELECTOR)) return;
      pullBack();
    };
    doc.addEventListener("focusin", onFocusIn);
    if (!dialog.contains(doc.activeElement)) pullBack();
    return () => {
      doc.removeEventListener("focusin", onFocusIn);
      for (const el of background) el.removeAttribute("inert");
      const active = doc.activeElement;
      if (
        previous?.isConnected &&
        (!active || active === doc.body || dialog.contains(active))
      )
        previous.focus();
    };
  }, [dialog]);

  useEffect(() => {
    if (!dialog) return;
    const doc = dialog.ownerDocument;
    if (dialog.contains(doc.activeElement)) return;
    dialog.tabIndex = -1;
    dialog.focus({ preventScroll: true });
  }, [dialog, stepKey]);
}

export type MailFirstRunProps = {
  accountEmail?: string | null;
  onConnectMailbox?: (() => void) | undefined;
  onConfigurationVerified?: (
    configuration: MailSplitConfiguration,
  ) => Promise<void>;
  tutorialOnly?: boolean;
  onTutorialClose?: () => void;
};

function MailFirstRunSurface({
  onboarding,
  accountEmail,
  onConnectMailbox,
  onConfigurationVerified,
  tutorialOnly = false,
  onTutorialClose,
}: MailFirstRunProps & { onboarding: MailOnboardingRead }) {
  const t = useT();
  const orgRole = useOrgRole();
  const {
    state,
    readScope,
    readReady,
    readStopped,
    identityGeneration,
    sameIdentity,
    currentReadIdentity,
    loading,
    loadError,
    mailboxEstablished,
    establishedPending,
    readPending,
    refetch,
    saving,
    update,
  } = onboarding;
  const showReadProgress = useDelayedLoading(readPending, {
    scopeKey: String(identityGeneration),
  });
  const [dialogElement, setDialogElement] = useState<HTMLElement | null>(null);
  const canInvite = orgRole.canInviteMembers;
  const steps = flowSteps(canInvite);
  const storedStep = state?.step ?? "welcome";
  const position = resolveMailOnboardingFlowIndex(storedStep, steps);
  const step = steps[position] ?? "welcome";
  type Stage = "flow" | "complete" | "tutorial";
  const [uiState, setUiState] = useState({
    generation: identityGeneration,
    stage: (tutorialOnly ? "tutorial" : "flow") as Stage,
    saveFailed: false,
  });
  const stage =
    uiState.generation === identityGeneration
      ? uiState.stage
      : tutorialOnly
        ? "tutorial"
        : "flow";
  const stepKey = `${identityGeneration}-${stage}-${step}`;
  useModalFocusContainment(dialogElement, stepKey);
  const saveFailed =
    uiState.generation === identityGeneration && uiState.saveFailed;
  const setStage = useCallback(
    (next: Stage) => {
      if (!sameIdentity()) return;
      setUiState((current) => ({
        generation: identityGeneration,
        stage: next,
        saveFailed:
          current.generation === identityGeneration && current.saveFailed,
      }));
    },
    [identityGeneration, sameIdentity],
  );
  const setSaveFailed = useCallback(
    (failed: boolean) => {
      if (!sameIdentity()) return;
      setUiState((current) => ({
        generation: identityGeneration,
        stage:
          current.generation === identityGeneration ? current.stage : "flow",
        saveFailed: failed,
      }));
    },
    [identityGeneration, sameIdentity],
  );
  const flights = useRef({
    generation: identityGeneration,
    update: false,
    read: false,
  });
  if (flights.current.generation !== identityGeneration)
    flights.current = {
      generation: identityGeneration,
      update: false,
      read: false,
    };
  useEffect(() => {
    if (tutorialOnly) return;
    setSaveFailed(false);
    setStage("flow");
  }, [
    identityGeneration,
    setSaveFailed,
    setStage,
    state?.step,
    state?.status,
    tutorialOnly,
  ]);
  const [dismissedGeneration, setDismissedGeneration] = useState<number | null>(
    null,
  );
  const pendingSkip = hasPendingOnboardingSkip(readScope);
  const dismissed = dismissedGeneration === identityGeneration || pendingSkip;
  const open =
    tutorialOnly ||
    (state !== undefined &&
      !loading &&
      !loadError &&
      !dismissed &&
      shouldOpenMailFirstRun({ state, mailboxEstablished }));
  const reportedConnection = useRef<number | null>(null);
  useEffect(() => {
    if (
      tutorialOnly ||
      !open ||
      !accountEmail ||
      reportedConnection.current === identityGeneration
    )
      return;
    reportedConnection.current = identityGeneration;
    trackEvent("launch_app_connected", { provider: "gmail" });
  }, [accountEmail, identityGeneration, open, tutorialOnly]);
  useKeyContext(
    "overlay",
    open,
    (event) => {
      if (event.key === "Escape") {
        if (
          event.target instanceof Element &&
          event.target.closest(NESTED_OVERLAY_HOST_SELECTOR)
        )
          return false;
        event.preventDefault();
        if (tutorialOnly) onTutorialClose?.();
        return true;
      }
      if (isBrowserShortcut(event)) return true;
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        event.key.toLowerCase() === "k"
      )
        return false;
      const editable = isEditableKeyTarget(event.target);
      if (!event.metaKey && !event.ctrlKey && !event.altKey) {
        if (MODAL_INTERACTION_KEYS.has(event.key) || editable) return false;
      }
      if (
        !editable ||
        ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k")
      ) {
        event.preventDefault();
      }
      return true;
    },
    { editable: true },
  );
  const recordedGeneration = useRef<number | null>(null);
  useEffect(() => {
    if (
      state === undefined ||
      (!mailboxEstablished && !pendingSkip) ||
      loading ||
      loadError ||
      (state && state.status !== "in_progress") ||
      recordedGeneration.current === identityGeneration
    ) {
      if (state && state.status !== "in_progress" && pendingSkip) {
        clearPendingOnboardingSkip(readScope);
      }
      return;
    }
    recordedGeneration.current = identityGeneration;
    const scopeAtStart = readScope;
    void update({ status: "skipped" })
      .then(() => {
        clearPendingOnboardingSkip(scopeAtStart);
      })
      .catch(() => {
        if (recordedGeneration.current === identityGeneration) {
          recordedGeneration.current = null;
        }
        toast.error(t("mail.onboarding.saveFailed"));
      });
  }, [
    identityGeneration,
    loadError,
    loading,
    mailboxEstablished,
    pendingSkip,
    readScope,
    state,
    update,
  ]);

  const skip = () => {
    if (!currentReadIdentity()) return;
    const flight = flights.current;
    if (flight.update) return;
    flight.update = true;
    const scopeAtSkip = readScope;
    recordedGeneration.current = identityGeneration;
    setDismissedGeneration(identityGeneration);
    markPendingOnboardingSkip(scopeAtSkip);
    void update({ status: "skipped" })
      .then(() => {
        clearPendingOnboardingSkip(scopeAtSkip);
      })
      .catch((error) => {
        if (recordedGeneration.current === identityGeneration) {
          recordedGeneration.current = null;
        }
        console.warn("Could not persist onboarding skip.", error);
        toast.error(t("mail.onboarding.saveFailed"));
      })
      .finally(() => {
        flight.update = false;
      });
  };

  const advance = async () => {
    if (!currentReadIdentity()) return;
    const flight = flights.current;
    if (flight.update) return;
    flight.update = true;
    setSaveFailed(false);
    const next = steps[position + 1];
    try {
      if (next) {
        await update({ status: "in_progress", step: next });
      } else {
        setStage("complete");
      }
    } catch {
      setSaveFailed(true);
    } finally {
      flight.update = false;
    }
  };

  const finish = async () => {
    if (!currentReadIdentity()) return;
    const flight = flights.current;
    if (flight.update) return;
    flight.update = true;
    setSaveFailed(false);
    try {
      await update({ status: "complete" });
    } catch {
      setSaveFailed(true);
    } finally {
      flight.update = false;
    }
  };

  const houseRoot = useMailHouseRoot("onboarding");
  if (!readReady || orgRole.isLoading) return null;
  if (!tutorialOnly && (mailboxEstablished || dismissed)) return null;
  if (readStopped)
    return (
      <MailHousePart name="MailOnboarding">
        <section
          {...houseRoot}
          className="mail-onboarding-read-state"
          role="alert"
        >
          <p>{t("mail.onboarding.readStopped")}</p>
        </section>
      </MailHousePart>
    );

  if ((!state || state.status === "in_progress") && (loading || loadError)) {
    if (readPending && !showReadProgress) return null;
    const retryRead = async () => {
      if (!currentReadIdentity()) return;
      const flight = flights.current;
      if (flight.read || readPending) return;
      flight.read = true;
      try {
        await refetch();
      } catch {
        // The query retains the failure for the next explicit retry.
      } finally {
        flight.read = false;
      }
    };
    return (
      <MailHousePart name="MailOnboarding">
        <section
          {...houseRoot}
          className="mail-onboarding-read-state"
          role={readPending ? "status" : "alert"}
          aria-busy={Boolean(readPending)}
        >
          {readPending ? (
            <>
              <Skeleton className="h-4 w-48" />
              <span className="sr-only">{t("mail.onboarding.loading")}</span>
            </>
          ) : (
            <p>{t("mail.onboarding.loadFailed")}</p>
          )}
          {!readPending ? (
            <button
              type="button"
              className="mail-onboarding-continue"
              onClick={() => void retryRead()}
            >
              {t("mail.onboarding.retry")}
            </button>
          ) : null}
        </section>
      </MailHousePart>
    );
  }

  if (!open || (establishedPending && !tutorialOnly)) return null;

  const completedPosition = steps.length;
  const shellStep = stage === "flow" && step !== "welcome";

  return (
    <MailHousePart name="MailOnboarding">
      <MailOnboardingSkipContext.Provider
        value={!tutorialOnly && shellStep ? { skip, disabled: saving } : null}
      >
        <div
          {...houseRoot}
          ref={setDialogElement}
          className="mail-onboarding"
          role="dialog"
          aria-modal="true"
          aria-label={t(
            tutorialOnly
              ? "mail.onboarding.tutorialTitle"
              : "mail.onboarding.dialogLabel",
          )}
          aria-busy={saving}
        >
          {!tutorialOnly && !accountEmail?.trim() && onConnectMailbox ? (
            <Button
              className="mail-onboarding-connect"
              size="sm"
              type="button"
              onClick={onConnectMailbox}
            >
              {t("mail.workspace.connectGmail")}
            </Button>
          ) : null}
          {!tutorialOnly && !shellStep ? (
            <button
              type="button"
              className="mail-onboarding-skip mail-onboarding-skip--floating"
              onClick={skip}
              disabled={saving}
            >
              {t("mail.onboarding.skip")}
            </button>
          ) : null}
          {stage === "flow" && step === "welcome" ? null : (
            <ProgressHeader
              position={stage === "flow" ? position : completedPosition}
              connected={Boolean(accountEmail)}
            />
          )}
          <div className="mail-onboarding-body" key={stepKey}>
            {stage === "complete" ? (
              <CompleteScreen
                onStartTutorial={() => {
                  if (currentReadIdentity() && !flights.current.update)
                    setStage("tutorial");
                }}
                onGoToInbox={() => void finish()}
              />
            ) : stage === "tutorial" ? (
              <KeyboardIntro
                onFinish={() => {
                  if (tutorialOnly) {
                    onTutorialClose?.();
                    return;
                  }
                  void finish();
                }}
              />
            ) : step === "welcome" ? (
              <LoadingWelcome
                connected={Boolean(accountEmail)}
                onComplete={() => {
                  if (!saveFailed) void advance();
                }}
              />
            ) : step === "auto-archive" ? (
              <AutoArchiveStep
                accountEmail={accountEmail ?? null}
                onContinue={() => void advance()}
              />
            ) : step === "split-inbox" ? (
              <MailOnboardingSplits
                key={accountEmail ?? "unselected"}
                accountEmail={accountEmail ?? null}
                onContinue={advance}
                {...(onConfigurationVerified
                  ? { onConfigurationVerified }
                  : {})}
              />
            ) : step === "write-with-ai" ? (
              <AutoDraftStep onContinue={() => void advance()} />
            ) : step === "reminder-defaults" ? (
              <MailOnboardingReminderSetup onContinue={advance} />
            ) : step === "ask-ai" ? (
              <AskAiStep onContinue={() => void advance()} />
            ) : (
              <InviteStep onContinue={() => void advance()} />
            )}
          </div>
          {saveFailed ? (
            <div className="mail-onboarding-save-error" role="alert">
              <p>{t("mail.onboarding.saveFailed")}</p>
              <button
                type="button"
                className="mail-onboarding-continue"
                disabled={saving}
                onClick={() => void (stage === "flow" ? advance() : finish())}
              >
                {t("mail.onboarding.retry")}
              </button>
            </div>
          ) : null}
          {saving ? (
            <span className="mail-onboarding-saving" role="status">
              {t("mail.onboarding.saving")}
            </span>
          ) : null}
        </div>
      </MailOnboardingSkipContext.Provider>
    </MailHousePart>
  );
}

function MailFirstRunInternal(props: MailFirstRunProps) {
  const onboarding = useMailOnboarding();
  return <MailFirstRunSurface {...props} onboarding={onboarding} />;
}

export function MailFirstRunExperience(props: MailFirstRunProps) {
  const onboarding = useContext(MailOnboardingContext);
  return onboarding ? (
    <MailFirstRunSurface {...props} onboarding={onboarding} />
  ) : (
    <MailFirstRunInternal {...props} />
  );
}
