import {
  isAgentChatAiSetupRequiredError,
  requireAgentEngineConfiguredForDispatch,
  useAgentEngineConfigured,
} from "@agent-native/core/client/agent-chat";
import {
  callAction,
  useActionQuery,
  useActionMutation,
  useSession,
} from "@agent-native/core/client/hooks";
import { useFormatters, useT } from "@agent-native/core/client/i18n";
import { useLab } from "@agent-native/core/client/labs";
import { warmRoute } from "@agent-native/core/client/route-warmup";
import { scheduleAfterPaint } from "@agent-native/core/client/use-after-paint";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import {
  PromptHome,
  useFirstPaintPromptDraft,
  useSetPageTitle,
  writeHomeSuggestionRole,
} from "@agent-native/toolkit/app-shell";
import { BuilderSetupCard } from "@agent-native/toolkit/app/chat/chat/run-recovery";
import {
  PromptComposer,
  snapshotComposerContextItems,
  type ComposerContextMenuItem,
  type PromptComposerSubmitOptions,
  type TiptapComposerHandle,
} from "@agent-native/toolkit/app/chat/composer/index";
import { useFirstRunOnboardingGateOwnsSurface } from "@agent-native/toolkit/app/onboarding";
import { ClientOnly } from "@agent-native/toolkit/app/shared";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "@agent-native/toolkit/ui/base-ui/alert-dialog";
import {
  Button,
  ButtonLink,
  IconButton,
} from "@agent-native/toolkit/ui/base-ui/button";
import { Callout, CalloutText } from "@agent-native/toolkit/ui/base-ui/callout";
import { Card } from "@agent-native/toolkit/ui/base-ui/card";
import { Heading } from "@agent-native/toolkit/ui/base-ui/heading";
import { Input } from "@agent-native/toolkit/ui/base-ui/input";
import { Separator } from "@agent-native/toolkit/ui/base-ui/separator";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Cross2Icon,
  TrashIcon,
  UploadIcon,
} from "@radix-ui/react-icons";
import type { DesignBrief } from "@shared/design-briefs";
import { designTemplateRetryKey } from "@shared/design-template-retry";
import { FULL_APP_BUILDING_LAB } from "@shared/labs";
import { derivePromptTitle } from "@shared/prompt-title";
import { IconChecks } from "@tabler/icons-react";
import { useMutationState, useQueryClient } from "@tanstack/react-query";
import { nanoid } from "nanoid";
import {
  useState,
  useRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
} from "react";
import {
  useLocation,
  useNavigate,
  Link,
  useNavigationType,
  useSearchParams,
} from "react-router";

import { trace } from "@/components/design/design-trace";
import { useDetectedFigmaComposerLink } from "@/components/editor/FigmaLinkComposerBubble";
import { HomeFigmaLinkBubble } from "@/components/editor/HomeFigmaLinkBubble";
import { useHomeImport } from "@/components/editor/HomeImportButton";
import { useHomePromptContext } from "@/components/editor/HomePromptContext";
import PromptPopover, {
  type PromptTemplateOption,
  type UploadedFile,
} from "@/components/editor/PromptDialog";
import {
  DesignHomeLibrary,
  type DesignHomeLibraryTab,
} from "@/components/home/DesignHomeLibrary";
import { DesignLibraryControls } from "@/components/home/DesignLibraryControls";
import {
  DesignLibraryItems,
  DesignLibrarySkeleton,
} from "@/components/home/DesignLibraryItems";
import { type DesignActivePerson } from "@/components/home/DesignPresenceAvatars";
import { homeGreetingName } from "@/components/home/home-greeting";
import { HomeHero } from "@/components/home/HomeHero";
import { LimitDialog, type AppStartLimit } from "@/components/home/LimitDialog";
import { QueryErrorState } from "@/components/QueryErrorState";
import { DesignTemplateLibrary } from "@/components/templates/DesignTemplateLibrary";
import { useDesignArchive } from "@/hooks/use-design-archive";
import { sendToDesignAgentChat } from "@/lib/agent-chat";
import {
  anStudioLimitNotice,
  DELETE_OLD_APP_CONTEXT,
  isAnStudioAppLimit,
} from "@/lib/an-studio-limit";
import {
  ATTACHMENT_ONLY_DIRECTIVE,
  resolveAttachmentOnlyGenerationPrompt,
} from "@/lib/attachment-only-generation";
import { formatComposerContext } from "@/lib/composer-context";
import { pickForToday } from "@/lib/daily-pick";
import { openDesignPath } from "@/lib/design-editor-route";
import {
  parseDesignFilter,
  readStoredDesignFilter,
  writeStoredDesignFilter,
  type DesignFilter,
} from "@/lib/design-filter";
import {
  designPromptReferenceTypes,
  trackDesignPromptSubmitted,
} from "@/lib/design-funnel-tracking";
import {
  readDesignLibraryPrefs,
  writeDesignLibraryPrefs,
  type DesignLibraryPrefs,
} from "@/lib/design-library-prefs";
import {
  holdWarmUntilCreated,
  warmDesignOpen,
} from "@/lib/design-open-prefetch";
import {
  clearPendingGeneration,
  writePendingGeneration,
} from "@/lib/pending-generation";

import {
  clearDesignHomeLibraryTabSelection,
  readDesignHomeLibraryInitialState,
  subscribeToDesignHomeLibraryTab,
  writeHomeLibraryHasRecents,
} from "../home-library-state";
import { useAnStudioFlag } from "../lib/an-studio";
import {
  formatUploadedFileContext,
  imageAttachmentsFromUploadedFiles,
  referenceImageContextDirectives,
} from "./design-editor/generation-prompt-directives";

type ProjectType = "prototype" | "other";
interface Design {
  id: string;
  title: string;
  description?: string;
  projectType: ProjectType;
  ownerEmail?: string | null;
  ownerName?: string | null;
  createdAt?: string;
  updatedAt?: string;
  previewHtml?: string | null;
}

interface DesignListResult {
  count: number;
  totalCount: number;
  hasMore: boolean;
  page: number;
  pageSize: number;
  totalPages: number;
  designs: Design[];
}

const DESIGN_PAGE_SIZE = 50;
const DELETE_DESIGN_MUTATION_KEY = ["design-home", "delete-design"];
const RENAME_DESIGN_MUTATION_KEY = ["design-home", "rename-design"];
const DESIGN_SEARCH_MAX_LENGTH = 200;
const HOME_TEMPLATE_LIMIT = 8;
const RETURNING_DESIGN_PROMPT_TITLES = [
  "home.designNextPromptTitle",
  "home.designSomethingNewPromptTitle",
  "home.designTodayPromptTitle",
  "home.designNextAppPromptTitle",
] as const;

const HOME_TEMPLATE_PREVIEW_PARAM = "previewTemplateId";

function designMutationId(variables: unknown) {
  return (variables as { id: string } | undefined)?.id;
}

function readDesignSearchFilter(search: string, urlFilter?: DesignFilter) {
  if (urlFilter) return urlFilter;
  const stored = readStoredDesignFilter() ?? "all";
  return search.trim() && stored === "mine" ? "all" : stored;
}

async function readAppStartLimit(): Promise<AppStartLimit | null> {
  try {
    const { limit, onWaitlist } = await callAction(
      "check-app-limits",
      {},
      { method: "GET", timeoutMs: 5_000 },
    );
    return limit ? { ...limit, onWaitlist } : null;
  } catch {
    // coercion-ok: this check only spares an empty design; starting the app still enforces every limit.
    return null;
  }
}

export default function Index() {
  const t = useT();
  const { formatResetTime } = useFormatters();
  const [startLimit, setStartLimit] = useState<AppStartLimit | null>(null);
  const location = useLocation();
  const navigationType = useNavigationType();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const previewTemplateId = searchParams.get(HOME_TEMPLATE_PREVIEW_PARAM);
  const isSaveTemplateGettingStarted =
    searchParams.get("gettingStarted") === "save-template";
  const queryClient = useQueryClient();
  const urlSearch = searchParams.get("search") ?? "";
  const urlFilter = parseDesignFilter(searchParams.get("filter"));
  const lastUrlSearchRef = useRef({ search: urlSearch, filter: urlFilter });
  const [designFilter, setDesignFilter] = useState<DesignFilter>(() =>
    readDesignSearchFilter(urlSearch, urlFilter),
  );
  const [libraryPrefs, setLibraryPrefs] = useState<DesignLibraryPrefs>(
    readDesignLibraryPrefs,
  );
  const [page, setPage] = useState(1);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [selectedDesignIds, setSelectedDesignIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [initialHomeLibraryState] = useState(() =>
    readDesignHomeLibraryInitialState(isSaveTemplateGettingStarted),
  );
  const [homeSection, setHomeSection] = useState<DesignHomeLibraryTab>(
    initialHomeLibraryState.tab,
  );
  const homeLibraryTabWasSelectedRef = useRef(
    initialHomeLibraryState.userSelected,
  );
  const checklistSearch = searchParams.toString();
  const previousChecklistLocationRef = useRef({
    isSaveTemplateGettingStarted,
    search: checklistSearch,
    hash: location.hash,
    key: location.key,
  });
  const designFilterWasSelectedRef = useRef(urlFilter !== undefined);
  const composerRef = useRef<TiptapComposerHandle>(null);
  const focusComposer = useCallback(() => composerRef.current?.focus(), []);
  const submissionErrorRef = useRef(false);
  const anStudioFlag = useAnStudioFlag();
  const anStudioEnabled = anStudioFlag.value;
  const fullAppBuildingEnabled =
    useLab(FULL_APP_BUILDING_LAB) || anStudioEnabled;
  const [newDesignHandoffPending, setNewDesignHandoffPending] = useState(false);
  const [newTemplateId, setNewTemplateId] = useState<string | null>(null);
  const newDesignMode: "design" | "app" = anStudioEnabled ? "app" : "design";
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const renameOriginalTitleRef = useRef("");
  const renameInputRef = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    const unsubscribe = subscribeToDesignHomeLibraryTab((tab) => {
      homeLibraryTabWasSelectedRef.current = true;
      setHomeSection(tab);
      clearDesignHomeLibraryTabSelection();
    });
    clearDesignHomeLibraryTabSelection();
    return unsubscribe;
  }, []);

  useEffect(() => {
    const previousLocation = previousChecklistLocationRef.current;
    const checklistQueryReplace =
      navigationType === "REPLACE" &&
      previousLocation.isSaveTemplateGettingStarted &&
      isSaveTemplateGettingStarted &&
      previousLocation.search !== checklistSearch;
    const locationChanged =
      previousLocation.key !== location.key ||
      previousLocation.search !== checklistSearch ||
      previousLocation.hash !== location.hash;
    previousChecklistLocationRef.current = {
      isSaveTemplateGettingStarted,
      search: checklistSearch,
      hash: location.hash,
      key: location.key,
    };

    if (
      isSaveTemplateGettingStarted &&
      !checklistQueryReplace &&
      (locationChanged || !homeLibraryTabWasSelectedRef.current)
    ) {
      homeLibraryTabWasSelectedRef.current = true;
      setHomeSection("recent");
    }

    const targetId = location.hash.slice(1);
    if (
      !targetId ||
      (checklistQueryReplace && previousLocation.hash === location.hash)
    ) {
      return;
    }
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(targetId)?.scrollIntoView({ block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [
    isSaveTemplateGettingStarted,
    checklistSearch,
    location.hash,
    location.key,
    navigationType,
  ]);

  const skipToEditorPendingRef = useRef(false);
  const templateCopyIdsRef = useRef(
    new Map<string, { key: string; id: string }>(),
  );

  const normalizedSearch = urlSearch.trim().slice(0, DESIGN_SEARCH_MAX_LENGTH);
  const listDesignsParams = useMemo(
    () => ({
      page,
      pageSize: DESIGN_PAGE_SIZE,
      createdBy:
        designFilter === "mine"
          ? "me"
          : designFilter === "not-mine"
            ? "not-me"
            : "all",
      search: normalizedSearch || undefined,
      sortBy: libraryPrefs.sortBy,
      order: libraryPrefs.order,
      includePreview: "true",
    }),
    [
      designFilter,
      libraryPrefs.order,
      libraryPrefs.sortBy,
      normalizedSearch,
      page,
    ],
  );

  const {
    data: designsData,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useActionQuery<DesignListResult>("list-designs", listDesignsParams);
  const accessibleDesignsSummary = useActionQuery<
    Pick<DesignListResult, "totalCount">
  >("list-designs", {
    page: 1,
    pageSize: 1,
    createdBy: "all",
    compact: "true",
    includePreview: "false",
  });
  const accessibleDesignCount = accessibleDesignsSummary.data?.totalCount;
  const hasAccessibleDesigns =
    accessibleDesignsSummary.isSuccess &&
    accessibleDesignCount !== undefined &&
    accessibleDesignCount > 0;
  const ownedDesignsSummary = useActionQuery<
    Pick<DesignListResult, "totalCount">
  >("list-designs", {
    page: 1,
    pageSize: 1,
    createdBy: "me",
    compact: "true",
    includePreview: "false",
  });
  const [returningPromptTitle] = useState(() =>
    pickForToday(RETURNING_DESIGN_PROMPT_TITLES),
  );
  const homePromptTitle =
    ownedDesignsSummary.isSuccess && ownedDesignsSummary.data.totalCount === 0
      ? "home.designTodayPromptTitle"
      : returningPromptTitle;
  const hasSearchResultsSection = normalizedSearch.length > 0;
  useEffect(() => {
    if (
      !accessibleDesignsSummary.isSuccess ||
      accessibleDesignCount === undefined
    ) {
      return;
    }

    writeHomeLibraryHasRecents(hasAccessibleDesigns);
    if (!hasAccessibleDesigns) {
      if (isSaveTemplateGettingStarted || hasSearchResultsSection) return;
      homeLibraryTabWasSelectedRef.current = false;
      setHomeSection("templates");
      return;
    }
    if (homeLibraryTabWasSelectedRef.current) return;

    setHomeSection("recent");
  }, [
    accessibleDesignCount,
    accessibleDesignsSummary.isSuccess,
    hasAccessibleDesigns,
    hasSearchResultsSection,
    isSaveTemplateGettingStarted,
  ]);
  useEffect(() => {
    if (hasSearchResultsSection) setHomeSection("recent");
  }, [hasSearchResultsSection]);
  const {
    data: templatesData,
    isLoading: templatesLoading,
    isError: templatesError,
    isFetching: templatesFetching,
    refetch: refetchTemplates,
  } = useActionQuery("list-design-templates", {
    includePreview: "true",
    includeSavedPreview: "false",
  });
  const createMutation = useActionMutation("create-design");
  const createFromTemplateMutation = useActionMutation(
    "create-design-from-template",
  );
  const createFusionAppMutation = useActionMutation("create-builder-app");
  const refreshDesigns = useCallback(
    () =>
      queryClient.invalidateQueries({ queryKey: ["action", "list-designs"] }),
    [queryClient],
  );
  const deleteMutation = useActionMutation("delete-design", {
    errorNotification: "shared",
    mutationKey: DELETE_DESIGN_MUTATION_KEY,
    onSettled: refreshDesigns,
  });
  const deletingDesignIds = useMutationState({
    filters: { mutationKey: DELETE_DESIGN_MUTATION_KEY, status: "pending" },
    select: (mutation) => designMutationId(mutation.state.variables),
  });
  const duplicateMutation = useActionMutation("duplicate-design", {
    errorNotification: "shared",
  });
  const updateMutation = useActionMutation("update-design", {
    errorNotification: "shared",
    mutationKey: RENAME_DESIGN_MUTATION_KEY,
    onSettled: refreshDesigns,
  });
  const renamingDesignIds = useMutationState({
    filters: { mutationKey: RENAME_DESIGN_MUTATION_KEY, status: "pending" },
    select: (mutation) => designMutationId(mutation.state.variables),
  });
  const isRenamePending = useCallback(
    (id: string) =>
      queryClient.isMutating({
        mutationKey: RENAME_DESIGN_MUTATION_KEY,
        predicate: (mutation) =>
          designMutationId(mutation.state.variables) === id,
      }) > 0,
    [queryClient],
  );
  const generateTitleMutation = useActionMutation("generate-design-title");
  const designArchive = useDesignArchive();
  const userRenamedDesignIdsRef = useRef<Set<string>>(new Set());
  const agentEngine = useAgentEngineConfigured();
  const agentEngineConfigured = agentEngine.canChat;
  const agentEngineSetupHint = agentEngine.setupHint;
  const [setupCardBouncePulse, setSetupCardBouncePulse] = useState(0);
  // Portaled menus (the model picker) bubble their events through React to
  // this wrapper; only a click or focus inside its own DOM should bounce.
  const bounceSetupCard = (event: React.SyntheticEvent) => {
    if (!event.currentTarget.contains(event.target as Node)) return;
    if (agentEngineSetupHint) setSetupCardBouncePulse((pulse) => pulse + 1);
  };
  const retryAgentEngineStatus = useCallback(() => {
    window.dispatchEvent(new Event("agent-engine:configured-changed"));
  }, []);
  const quickActionsEnabled = agentEngineConfigured;
  const {
    session: suggestionSession,
    isLoading: suggestionSessionLoading,
    status: suggestionSessionStatus,
  } = useSession();
  const homeComposerMounted = suggestionSessionStatus !== "loading";
  const greetingName = homeGreetingName(suggestionSession?.name);
  const homeSuggestionsIdentity = [
    suggestionSession?.authUserId ??
      suggestionSession?.userId ??
      suggestionSession?.email ??
      "anonymous",
    suggestionSession?.orgId ?? "",
  ];
  const homeSuggestionsIdentityScope = JSON.stringify(homeSuggestionsIdentity);
  const homeSuggestionRoleScope =
    suggestionSession?.authUserId || suggestionSession?.userId
      ? JSON.stringify([
          suggestionSession.authUserId ?? suggestionSession.userId,
          suggestionSession.orgId ?? "",
        ])
      : null;
  const homeSuggestionDraftScope = homeSuggestionRoleScope ?? "anonymous";
  const firstPaintPromptDraft = useFirstPaintPromptDraft(
    "design",
    homeSuggestionDraftScope,
  );
  const firstPaintPrompt =
    firstPaintPromptDraft.status === "present"
      ? firstPaintPromptDraft.draft
      : null;
  const [homePromptInitialText] = useState(() => firstPaintPrompt?.text);
  const [homePromptInitialTextKey] = useState(() => firstPaintPrompt?.revision);
  const homeSuggestionPromptSourceRef = useRef(
    firstPaintPrompt?.source === "home_suggestion",
  );
  const homeSuggestionPromptTextRef = useRef(
    firstPaintPrompt?.source === "home_suggestion"
      ? firstPaintPrompt.text
      : null,
  );
  const { link: detectedFigmaLink, onComposerTextChange: detectFigmaLink } =
    useDetectedFigmaComposerLink();
  const homePromptTextRef = useRef<string | null>(null);
  const handleHomePromptTextChange = useCallback(
    (text: string) => {
      homePromptTextRef.current = text;
      detectFigmaLink(text);
      if (
        homeSuggestionPromptSourceRef.current &&
        homeSuggestionPromptTextRef.current !== null &&
        homeSuggestionPromptTextRef.current !== text
      ) {
        homeSuggestionPromptSourceRef.current = false;
        homeSuggestionPromptTextRef.current = null;
      }
    },
    [detectFigmaLink],
  );
  const firstRunOwnsSurface = useFirstRunOnboardingGateOwnsSurface();
  const homeSuggestionsProfile = useActionQuery<{
    onboardingRole?: string | null;
  }>(
    "get-user-profile",
    {},
    {
      enabled: !suggestionSessionLoading,
      queryKeyScope: [homeSuggestionsIdentityScope],
      staleTime: 0,
    },
  );
  useEffect(() => {
    const handleFirstRunCompleted = () => void homeSuggestionsProfile.refetch();
    window.addEventListener(
      "agent-native:first-run-completed",
      handleFirstRunCompleted,
    );
    return () =>
      window.removeEventListener(
        "agent-native:first-run-completed",
        handleFirstRunCompleted,
      );
  }, [homeSuggestionsProfile.refetch]);
  useEffect(() => {
    if (homeSuggestionsProfile.data === undefined) return;
    writeHomeSuggestionRole(
      "design",
      homeSuggestionsProfile.data.onboardingRole,
      homeSuggestionRoleScope,
    );
  }, [homeSuggestionRoleScope, homeSuggestionsProfile.data]);
  const firstPaintSubmitRevisionRef = useRef<number | null>(null);
  useEffect(() => {
    if (
      !firstPaintPrompt?.submitted ||
      !firstPaintPrompt.text.trim() ||
      !quickActionsEnabled ||
      firstRunOwnsSurface ||
      !homeComposerMounted ||
      anStudioFlag.status === "loading" ||
      firstPaintSubmitRevisionRef.current === firstPaintPrompt.revision
    ) {
      return;
    }
    firstPaintSubmitRevisionRef.current = firstPaintPrompt.revision;
    const composer = composerRef.current;
    if (!composer) {
      firstPaintSubmitRevisionRef.current = null;
      return;
    }
    submissionErrorRef.current = false;
    void (async () => {
      try {
        for (const file of firstPaintPrompt.files ?? []) {
          await composer.addAttachment(file);
        }
      } catch {
        toast.add({ type: "error", title: t("home.failedToCreateDesign") });
        return;
      }
      if (anStudioFlag.status === "error") {
        toast.add({ type: "error", title: t("home.anStudioFlagUnavailable") });
        return;
      }
      if (
        homePromptTextRef.current !== null &&
        homePromptTextRef.current !== firstPaintPrompt.text
      ) {
        return;
      }
      try {
        const accepted = await composer.submitWithText(firstPaintPrompt.text);
        if (!accepted && !submissionErrorRef.current) {
          toast.add({ type: "error", title: t("homeContext.notReady") });
        }
      } catch {
        if (!submissionErrorRef.current) {
          toast.add({ type: "error", title: t("home.failedToCreateDesign") });
        }
      } finally {
        homeSuggestionPromptSourceRef.current = false;
        homeSuggestionPromptTextRef.current = null;
      }
    })();
  }, [
    firstPaintPrompt?.revision,
    firstPaintPrompt?.submitted,
    firstPaintPrompt?.text,
    firstPaintPrompt?.files,
    firstRunOwnsSurface,
    homeComposerMounted,
    anStudioFlag.status,
    quickActionsEnabled,
    t,
  ]);
  const designs = useMemo(() => {
    const items = designsData?.designs ?? [];
    if (deletingDesignIds.length === 0) return items;
    const deletingIds = new Set(deletingDesignIds);
    return items.filter((design) => !deletingIds.has(design.id));
  }, [deletingDesignIds, designsData?.designs]);
  const mostRecentDesignId = designs[0]?.id;
  useEffect(() => {
    if (!mostRecentDesignId) return;
    const connection = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;
    if (connection?.saveData) return;
    return scheduleAfterPaint(() => {
      warmRoute(`/design/${mostRecentDesignId}`, { intent: false });
      warmDesignOpen(mostRecentDesignId);
      void import("@/components/design/design-canvas/canvas-image-sources").then(
        (module) => module.primeCanvasImageToken(),
      );
    });
  }, [mostRecentDesignId]);
  const presenceDesignIds = useMemo(
    () => designs.map((design) => design.id).join(","),
    [designs],
  );
  const designPresence = useActionQuery<{
    presence: Record<string, DesignActivePerson[]>;
  }>(
    "list-design-presence",
    { designIds: presenceDesignIds },
    { enabled: presenceDesignIds.length > 0, refetchInterval: 20_000 },
  );
  const templateOptions = useMemo<PromptTemplateOption[]>(
    () =>
      (templatesData?.templates ?? []).map((template) => ({
        id: template.id,
        title: template.title,
        description: template.description,
        category: template.category,
        width: template.width,
        height: template.height,
        previewHtml: template.previewHtml,
        isBuiltIn: template.isBuiltIn,
      })),
    [templatesData?.templates],
  );
  const homeTemplates = useMemo(
    () =>
      templateOptions
        .filter((template) => template.isBuiltIn)
        .slice(0, HOME_TEMPLATE_LIMIT),
    [templateOptions],
  );
  const hasTemplatePreview = homeTemplates.some(
    (template) => template.id === previewTemplateId,
  );
  useEffect(() => {
    if (!hasTemplatePreview) return;
    homeLibraryTabWasSelectedRef.current = true;
    setHomeSection("templates");
  }, [hasTemplatePreview]);
  const selectedTemplate =
    templateOptions.find((template) => template.id === newTemplateId) ?? null;

  const selectedDesignCount = selectedDesignIds.size;
  const allVisibleSelected =
    designs.length > 0 &&
    designs.every((design) => selectedDesignIds.has(design.id));
  const totalPages = Math.max(1, designsData?.totalPages ?? 1);

  useEffect(() => {
    setSelectedDesignIds((current) => {
      if (current.size === 0) return current;
      const visibleIds = new Set(designs.map((design) => design.id));
      const next = new Set(
        Array.from(current).filter((id) => visibleIds.has(id)),
      );
      return next.size === current.size ? current : next;
    });
  }, [designs]);

  useEffect(() => {
    if (!designsData || page <= totalPages) return;
    setPage(totalPages);
    setSelectedDesignIds(new Set());
  }, [designsData, page, totalPages]);

  const syncSelectedTemplate = useCallback(
    (templateId: string | null) => {
      setNewTemplateId(templateId);
      const next = new URLSearchParams(searchParams);
      if (templateId) next.set("templateId", templateId);
      else next.delete("templateId");
      if (next.toString() === searchParams.toString()) return;
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const handleTemplateChange = useCallback(
    (templateId: string | null) => {
      syncSelectedTemplate(templateId);
    },
    [syncSelectedTemplate],
  );

  const homeContext = useHomePromptContext({
    templates: templateOptions,
    templateId: newTemplateId,
    onTemplateChange: handleTemplateChange,
  });
  const { briefsFor: homeBriefsFor } = homeContext;
  const homeImport = useHomeImport();
  const startMenuItems: ComposerContextMenuItem[] = agentEngineConfigured
    ? [
        {
          id: "import-file",
          order: 1,
          section: "commands",
          icon: <UploadIcon aria-hidden="true" />,
          label: t("designEditor.fileMenu.import"),
          onSelect: homeImport.pickFile,
        },
      ]
    : [];
  const handleNewFile = () => {
    void startBlankDesign().catch((error: unknown) => {
      trace("persist", "skip-to-editor-failed", {
        message: error instanceof Error ? error.message : String(error),
      });
    });
  };
  // Submitting navigates away, and unmounting discards every Figma
  // attachment the context still holds; accepting hands the sent ones over.
  const acceptHomeContext = useRef(homeContext.submissionAccepted);
  acceptHomeContext.current = homeContext.submissionAccepted;

  const toggleVisibleSelection = useCallback(() => {
    setSelectedDesignIds((current) => {
      const next = new Set(current);
      const shouldClear =
        designs.length > 0 && designs.every((design) => next.has(design.id));

      designs.forEach((design) => {
        if (shouldClear) {
          next.delete(design.id);
        } else {
          next.add(design.id);
        }
      });

      return next;
    });
  }, [designs]);

  const syncDesignSearch = useCallback(
    (query: string, filter: DesignFilter) => {
      const next = new URLSearchParams(searchParams);
      if (query) {
        next.set("search", query);
        next.set("filter", filter);
      } else {
        next.delete("search");
        next.delete("filter");
      }
      if (next.toString() === searchParams.toString()) return;
      lastUrlSearchRef.current = {
        search: query,
        filter: query ? filter : undefined,
      };
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  useEffect(() => {
    const previous = lastUrlSearchRef.current;
    if (previous.search === urlSearch && previous.filter === urlFilter) return;
    lastUrlSearchRef.current = { search: urlSearch, filter: urlFilter };
    if (urlFilter) designFilterWasSelectedRef.current = true;
    setDesignFilter(readDesignSearchFilter(urlSearch, urlFilter));
    if (urlSearch.trim()) setHomeSection("recent");
    setPage(1);
    setSelectedDesignIds((current) =>
      current.size === 0 ? current : new Set(),
    );
  }, [urlFilter, urlSearch]);

  const updateLibraryPrefs = useCallback(
    (change: Partial<DesignLibraryPrefs>) => {
      setLibraryPrefs((current) => {
        const next = { ...current, ...change };
        writeDesignLibraryPrefs(next);
        return next;
      });
      if (change.view === undefined) setPage(1);
    },
    [],
  );

  const handleDesignFilterChange = useCallback(
    (nextFilter: DesignFilter) => {
      designFilterWasSelectedRef.current = true;
      setDesignFilter(nextFilter);
      writeStoredDesignFilter(nextFilter);
      syncDesignSearch(urlSearch, nextFilter);
      setPage(1);
      setSelectedDesignIds((current) =>
        current.size === 0 ? current : new Set(),
      );
    },
    [urlSearch, syncDesignSearch],
  );

  useEffect(() => {
    if (
      designFilterWasSelectedRef.current ||
      designFilter !== "mine" ||
      !accessibleDesignsSummary.isSuccess ||
      !ownedDesignsSummary.isSuccess ||
      accessibleDesignsSummary.data.totalCount === 0 ||
      ownedDesignsSummary.data.totalCount !== 0
    ) {
      return;
    }
    handleDesignFilterChange("all");
  }, [
    accessibleDesignsSummary.data?.totalCount,
    accessibleDesignsSummary.isSuccess,
    designFilter,
    handleDesignFilterChange,
    ownedDesignsSummary.data?.totalCount,
    ownedDesignsSummary.isSuccess,
  ]);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      setPage(Math.min(Math.max(nextPage, 1), totalPages));
      setSelectedDesignIds((current) =>
        current.size === 0 ? current : new Set(),
      );
    },
    [totalPages],
  );

  const clearSelection = useCallback(() => {
    setSelectedDesignIds(new Set());
  }, []);

  const createDesign = useCallback(
    (
      title: string,
      creationMethod: "prompt" | "blank",
      briefs: readonly DesignBrief[] = [],
    ): { id: string; title: string; ready: Promise<void> } => {
      const id = nanoid();
      const projectType: ProjectType = "prototype";
      const finalTitle = title.trim() || "Untitled Design";

      queryClient.setQueryData(
        ["action", "list-designs", listDesignsParams],
        (old: any) => {
          if (!old) return old;
          const newDesign: Design = {
            id,
            title: finalTitle,
            projectType,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          const matchesSearch =
            !normalizedSearch ||
            finalTitle.toLowerCase().includes(normalizedSearch.toLowerCase());
          if (!matchesSearch) return old;

          const totalCount = (old.totalCount ?? old.count ?? 0) + 1;
          const pageSize = old.pageSize ?? DESIGN_PAGE_SIZE;
          const totalPages = Math.max(Math.ceil(totalCount / pageSize), 1);
          const nextDesigns =
            page === 1
              ? [newDesign, ...(old.designs ?? [])].slice(0, pageSize)
              : (old.designs ?? []);
          return {
            ...old,
            count: totalCount,
            totalCount,
            totalPages,
            hasMore: page < totalPages,
            designs: nextDesigns,
          };
        },
      );

      const ready = createMutation
        .mutateAsync({
          id,
          title: finalTitle,
          projectType,
          creationMethod,
          ...(briefs.length ? { briefs } : {}),
        } as any)
        .then(() => {
          void queryClient.invalidateQueries({
            queryKey: ["action", "list-designs"],
          });
        })
        .catch((error) => {
          clearPendingGeneration(id);
          void queryClient.invalidateQueries({
            queryKey: ["action", "list-designs"],
          });
          throw error;
        });
      holdWarmUntilCreated(id, ready);
      void ready.catch(() => {});
      return { id, title: finalTitle, ready };
    },
    [listDesignsParams, normalizedSearch, page, queryClient, createMutation],
  );

  const handleGenerateDesignTitle = useCallback(
    (designId: string, prompt: string, previousTitle: string) => {
      generateTitleMutation
        .mutateAsync({ designId, prompt, previousTitle } as any)
        .then((result: any) => {
          if (!result?.updated || !result.title) return;
          if (userRenamedDesignIdsRef.current.has(designId)) return;
          queryClient.setQueriesData(
            { queryKey: ["action", "list-designs"] },
            (old: any) => {
              if (!old || typeof old !== "object") return old;
              return {
                ...old,
                count: old.count ?? (old.designs ?? []).length,
                designs: (old.designs ?? []).map((d: Design) =>
                  d.id === designId ? { ...d, title: result.title } : d,
                ),
              };
            },
          );
        })
        .catch(() => {
          // Best-effort background enhancement — the placeholder title
          // already saved at creation time stays as the final title.
        });
    },
    [generateTitleMutation, queryClient],
  );

  const handleSubmitPrompt = useCallback(
    async (
      prompt: string,
      files: UploadedFile[],
      options: PromptComposerSubmitOptions,
      pendingOptions?: { skipQuestions?: boolean; fromSkip?: boolean },
    ) => {
      if (anStudioFlag.status !== "ready") {
        anStudioFlag.refetch();
        throw new Error(t("home.anStudioFlagUnavailable"));
      }
      const promptSource = homeSuggestionPromptSourceRef.current
        ? "home_suggestion"
        : "composer";
      const trimmedPrompt = prompt.trim();
      const { attachmentOnly, message } = resolveAttachmentOnlyGenerationPrompt(
        prompt,
        files,
      );
      const fileContext = formatUploadedFileContext(files);
      const reportPromptSubmitted = (outputId: string) => {
        if (pendingOptions?.fromSkip) return;
        try {
          trackDesignPromptSubmitted({
            outputId,
            source: promptSource,
            prompt,
            referenceTypes: designPromptReferenceTypes({
              contextItems: options.contextItems,
              files,
              templateSelected: Boolean(selectedTemplate),
            }),
            startMode: selectedTemplate ? "template" : newDesignMode,
          });
        } catch {
          // coercion-ok: analytics must never block opening the new design.
        }
      };

      if (attachmentOnly && newDesignMode === "app") {
        const images = imageAttachmentsFromUploadedFiles(files);
        sendToDesignAgentChat({
          message,
          images,
          ...(options.model ? { model: options.model } : {}),
          ...(options.engine ? { engine: options.engine } : {}),
          ...(options.effort ? { effort: options.effort } : {}),
          ...(options.references ? { references: options.references } : {}),
          context: [
            "The user chose to build a full app from the attached context.",
            formatComposerContext(options.contextItems),
            fileContext,
            ...referenceImageContextDirectives(images.length),
            ATTACHMENT_ONLY_DIRECTIVE,
            "If the attachment is a task asking for a full app, create a design and call create-builder-app with its instructions. If it is reference material or unclear, summarize it and ask what the user wants before creating anything.",
          ]
            .filter(Boolean)
            .join("\n\n"),
          submit: true,
        });
        if (options.contextItems)
          acceptHomeContext.current(options.contextItems);
        homeSuggestionPromptSourceRef.current = false;
        homeSuggestionPromptTextRef.current = null;
        return;
      }

      if (selectedTemplate && newDesignMode === "design") {
        setNewDesignHandoffPending(true);
        const title =
          trimmedPrompt && !attachmentOnly
            ? derivePromptTitle(trimmedPrompt)
            : selectedTemplate.title;
        const templatePrompt = files.length ? undefined : prompt;
        const templateBriefs = homeBriefsFor(options.contextItems);
        const retryKey = designTemplateRetryKey({
          templateId: selectedTemplate.id,
          title,
          prompt: templatePrompt,
          briefs: templateBriefs,
        });
        const previousRetry = templateCopyIdsRef.current.get(
          selectedTemplate.id,
        );
        const newId =
          previousRetry?.key === retryKey ? previousRetry.id : nanoid();
        templateCopyIdsRef.current.set(selectedTemplate.id, {
          key: retryKey,
          id: newId,
        });
        try {
          const result = await createFromTemplateMutation.mutateAsync({
            templateId: selectedTemplate.id,
            title,
            newId,
            retryKey,
            ...(templatePrompt ? { prompt: templatePrompt } : {}),
            ...(templateBriefs.length ? { briefs: templateBriefs } : {}),
          });
          if (!result.id) {
            throw new Error("Template copy did not return a design ID");
          }
          const currentRetry = templateCopyIdsRef.current.get(
            selectedTemplate.id,
          );
          if (currentRetry?.id === newId && currentRetry.key === retryKey) {
            templateCopyIdsRef.current.delete(selectedTemplate.id);
          }
          if (trimmedPrompt && !attachmentOnly) {
            handleGenerateDesignTitle(
              result.id,
              trimmedPrompt,
              result.title ?? title,
            );
          }
          void queryClient
            .invalidateQueries({
              queryKey: ["action", "list-designs"],
            })
            .catch(() => {});
          if (files.length) {
            writePendingGeneration(result.id, {
              prompt: message,
              files,
              title: result.title,
              source: "template",
              templateId: selectedTemplate.id,
              templateBaselineFiles: result.templateBaselineFiles,
              ...options,
            });
          }
          reportPromptSubmitted(result.id);
          openDesignPath(navigate, `/design/${result.id}`);
          return;
        } catch (error) {
          setNewDesignHandoffPending(false);
          toast.add({
            type: "error",
            title:
              error instanceof Error
                ? error.message
                : t("templatesPage.createFailed"),
          });
          throw error;
        }
      }

      const derivedTitle = attachmentOnly
        ? t("home.untitledDesign")
        : derivePromptTitle(prompt);

      const { id, title, ready } = createDesign(
        derivedTitle,
        "prompt",
        homeBriefsFor(options.contextItems),
      );
      // The title action needs the saved design, and create-design is still in flight.
      if (!attachmentOnly)
        void ready.then(
          () => handleGenerateDesignTitle(id, prompt, title),
          // coercion-ok: a failed create reports itself, and there is no design to title.
          () => {},
        );

      if (
        fullAppBuildingEnabled &&
        newDesignMode === "app" &&
        !attachmentOnly
      ) {
        const appPrompt = [message, fileContext].filter(Boolean).join("\n\n");
        try {
          await ready;
        } catch (error) {
          setNewDesignHandoffPending(false);
          trace("persist", "create-design-failed", {
            id,
            message: error instanceof Error ? error.message : String(error),
          });
          reportWriteFailure(error, { label: t("home.failedToCreateDesign") });
          throw error;
        }
        void createFusionAppMutation
          .mutateAsync({
            designId: id,
            prompt: appPrompt,
          } as any)
          .then((result: any) => {
            if (result?.status !== "not-configured") return;
            sendToDesignAgentChat({
              message: appPrompt,
              context:
                `The user's request is to build this design as a full app. ` +
                `create-builder-app returned status "not-configured" for design ` +
                `${id}. ${result?.message ?? ""} Help the user connect ` +
                `Builder.io (see connect-builder-app), then retry ` +
                `create-builder-app with the user's prompt.`,
              submit: true,
            });
          })
          .catch((error) => {
            const message =
              error instanceof Error && error.message
                ? error.message
                : String(error);
            const limitNotice = anStudioLimitNotice(error, t, formatResetTime);
            if (limitNotice) {
              sendToDesignAgentChat({
                message: appPrompt,
                context:
                  `Design ${id} could not start its app. ` +
                  (isAnStudioAppLimit(error)
                    ? `Tell the user: "${limitNotice}" ${DELETE_OLD_APP_CONTEXT} Only then retry create-builder-app.`
                    : `Tell the user exactly this and nothing else: "${limitNotice}" Do not retry, and do not offer an upgrade.`),
                submit: true,
              });
              return;
            }
            if (
              (error as { errorCode?: unknown } | null)?.errorCode ===
              "app_limit_reached"
            ) {
              sendToDesignAgentChat({
                message: appPrompt,
                context:
                  `Design ${id} could not start its app: ${message} ` +
                  `Offer to delete one of the user's older apps (list-designs, ` +
                  `then delete-design once they pick one), and only then ` +
                  `retry create-builder-app.`,
                submit: true,
              });
              return;
            }
            sendToDesignAgentChat({
              message: appPrompt,
              context:
                `The user's request is to build this design as a full app. ` +
                `Starting the full-app build for design ${id} failed: ` +
                `${message}. Check whether the design row exists, Builder is ` +
                `connected, and create-builder-app can be retried safely.`,
              submit: true,
            });
          });
      } else {
        writePendingGeneration(id, {
          prompt: message,
          files,
          title,
          skipQuestions: pendingOptions?.skipQuestions ?? false,
          outputBaselineFiles: [],
          ...options,
        });
        try {
          await ready;
        } catch (error) {
          clearPendingGeneration(id);
          setNewDesignHandoffPending(false);
          trace("persist", "create-design-failed", {
            id,
            message: error instanceof Error ? error.message : String(error),
          });
          reportWriteFailure(error, { label: t("home.failedToCreateDesign") });
          throw error;
        }
      }

      if (
        !(fullAppBuildingEnabled && newDesignMode === "app") &&
        options.contextItems
      )
        acceptHomeContext.current(options.contextItems);
      reportPromptSubmitted(id);
      homeSuggestionPromptSourceRef.current = false;
      homeSuggestionPromptTextRef.current = null;
      trace("persist", "new-design-handoff", { id });
      setNewDesignHandoffPending(true);
      openDesignPath(navigate, `/design/${id}`);
    },
    [
      createDesign,
      createFromTemplateMutation,
      anStudioFlag.status,
      createFusionAppMutation,
      formatResetTime,
      fullAppBuildingEnabled,
      handleGenerateDesignTitle,
      homeBriefsFor,
      navigate,
      newDesignMode,
      queryClient,
      selectedTemplate,
      t,
    ],
  );

  const startBlankDesign = useCallback(async () => {
    if (skipToEditorPendingRef.current) return;
    skipToEditorPendingRef.current = true;
    setNewDesignHandoffPending(true);

    try {
      const { id, ready } = createDesign(t("home.untitledDesign"), "blank");
      await ready;
      openDesignPath(navigate, `/design/${id}`);
    } catch (error) {
      skipToEditorPendingRef.current = false;
      setNewDesignHandoffPending(false);
      reportWriteFailure(error, { label: t("home.failedToCreateDesign") });
      throw error;
    }
  }, [createDesign, navigate, t]);

  const checkAppStartLimit = useCallback(async () => {
    if (!fullAppBuildingEnabled || newDesignMode !== "app") return true;
    const limit = await readAppStartLimit();
    if (limit) setStartLimit(limit);
    return !limit;
  }, [fullAppBuildingEnabled, newDesignMode]);

  const handleSkipToEditor = useCallback(async () => {
    if (selectedTemplate && newDesignMode === "design") {
      if (anStudioFlag.status !== "ready") {
        if (anStudioFlag.status === "error") {
          anStudioFlag.refetch();
          toast.add({
            type: "error",
            title: t("home.anStudioFlagUnavailable"),
          });
          throw new Error(t("home.anStudioFlagUnavailable"));
        }
        return false;
      }
      try {
        await requireAgentEngineConfiguredForDispatch();
      } catch (error) {
        if (!isAgentChatAiSetupRequiredError(error)) {
          reportWriteFailure(error, { label: t("home.failedToCreateDesign") });
          return false;
        }
        if (error.state === "missing" || agentEngine.setupHint) {
          setSetupCardBouncePulse((pulse) => pulse + 1);
        }
        return false;
      }
      await handleSubmitPrompt(
        "",
        [],
        {
          contextItems: await homeContext.prepareSubmission(
            snapshotComposerContextItems(homeContext.contextItems),
          ),
        },
        { fromSkip: true },
      );
      return false;
    }
    await startBlankDesign();
    return false;
  }, [
    handleSubmitPrompt,
    anStudioFlag,
    agentEngine.setupHint,
    homeContext.contextItems,
    newDesignMode,
    selectedTemplate,
    startBlankDesign,
  ]);

  const handleDelete = useCallback(() => {
    if (!deleteId) return;
    setDeleteId(null);
    deleteMutation.mutate({ id: deleteId });
  }, [deleteId, deleteMutation]);

  const handleBulkDelete = useCallback(() => {
    setBulkDeleteOpen(false);
    setSelectedDesignIds(new Set());
    for (const id of selectedDesignIds) deleteMutation.mutate({ id });
  }, [selectedDesignIds, deleteMutation]);

  const handleDuplicate = useCallback(
    (id: string) => {
      if (newDesignHandoffPending) return;
      setNewDesignHandoffPending(true);
      duplicateMutation.mutate({ id } as any, {
        onSuccess: (data: any) => {
          void queryClient.invalidateQueries({
            queryKey: ["action", "list-designs"],
          });
          if (data?.id) {
            openDesignPath(navigate, `/design/${data.id}`);
          } else {
            setNewDesignHandoffPending(false);
          }
        },
        onError: () => {
          setNewDesignHandoffPending(false);
          void queryClient.invalidateQueries({
            queryKey: ["action", "list-designs"],
          });
        },
      });
    },
    [duplicateMutation, newDesignHandoffPending, queryClient, navigate],
  );

  const startRename = useCallback(
    (design: Design) => {
      if (isRenamePending(design.id)) return;
      renameOriginalTitleRef.current = design.title;
      setRenameId(design.id);
      setRenameDraft(design.title);
    },
    [isRenamePending],
  );

  const commitRename = useCallback(() => {
    if (!renameId || isRenamePending(renameId)) return;
    const id = renameId;
    const next = renameDraft.trim();
    if (!next) return;
    setRenameId(null);
    if (next === renameOriginalTitleRef.current) return;

    userRenamedDesignIdsRef.current.add(id);

    queryClient.setQueriesData(
      { queryKey: ["action", "list-designs"] },
      (old: any) => {
        if (!old || typeof old !== "object") return old;
        return {
          ...old,
          count: old.count ?? (old.designs ?? []).length,
          designs: (old.designs ?? []).map((d: Design) =>
            d.id === id ? { ...d, title: next } : d,
          ),
        };
      },
    );

    updateMutation.mutate({ id, title: next });
  }, [renameId, isRenamePending, renameDraft, queryClient, updateMutation]);

  useSetPageTitle(t("home.pageTitle"));

  return (
    <>
      {homeContext.dialogs}
      {homeImport.input}
      <HomeHero>
        <PromptHome
          title={
            greetingName
              ? t("home.designGreeting", { name: greetingName })
              : t(homePromptTitle)
          }
          focusComposer={focusComposer}
          connectionAttached={agentEngine.state !== "configured"}
          connection={
            agentEngineConfigured ? null : agentEngineSetupHint ? (
              <BuilderSetupCard
                attached
                fullWidth
                layout="sidebar"
                bouncePulse={setupCardBouncePulse}
                onConnected={retryAgentEngineStatus}
                statusUnavailable={agentEngine.state === "unavailable"}
                onRetry={
                  agentEngine.state === "unavailable"
                    ? retryAgentEngineStatus
                    : undefined
                }
              />
            ) : null
          }
          composer={
            <div
              id="design-home-composer"
              data-design-home-composer
              className={
                agentEngineSetupHint
                  ? "agent-composer-area--attached-above"
                  : undefined
              }
              onFocusCapture={bounceSetupCard}
              onPointerDownCapture={bounceSetupCard}
            >
              {!homeComposerMounted ? (
                <Skeleton className="h-28 w-full rounded-2xl" />
              ) : (
                <PromptPopover
                  inline
                  open
                  onOpenChange={() => {}}
                  showDesignControls={
                    newDesignMode === "design" && !newTemplateId
                  }
                  composerComponent={PromptComposer}
                  composerRef={composerRef}
                  showModelSelector
                  modelStatusChecksEnabled
                  requireAgentEngine
                  showMissingApiKeySetup={false}
                  hideProviderStatusNotice={
                    agentEngine.state === "unavailable" && agentEngine.setupHint
                  }
                  title={t("home.newDesignLower")}
                  draftScope={`design:new:0:${homeSuggestionDraftScope}`}
                  initialText={homePromptInitialText}
                  initialTextKey={homePromptInitialTextKey}
                  initialTextOverridesSavedDraft={
                    homePromptInitialText !== undefined
                  }
                  onPromptTextChange={handleHomePromptTextChange}
                  composerHeaderSlot={
                    detectedFigmaLink ? (
                      <HomeFigmaLinkBubble link={detectedFigmaLink} />
                    ) : null
                  }
                  placeholder={
                    selectedTemplate
                      ? t("promptDialog.templatePromptPlaceholder", {
                          title: selectedTemplate.title,
                        })
                      : t("home.describeBuild")
                  }
                  onSkip={handleSkipToEditor}
                  showInlineSkip={false}
                  skipLabel={
                    selectedTemplate
                      ? t("templatesPage.useTemplate")
                      : t("promptDialog.goToCanvas")
                  }
                  submissionDisabled={anStudioFlag.status === "loading"}
                  onBeforeSubmit={checkAppStartLimit}
                  onSubmit={handleSubmitPrompt}
                  onSubmitError={() => {
                    submissionErrorRef.current = true;
                  }}
                  beforeSubmitContext={homeContext.prepareSubmission}
                  onPasteContext={homeContext.onPasteContext}
                  submissionIdentity={homeContext.identity}
                  contextItems={homeContext.contextItems}
                  contextMenuItems={[
                    ...startMenuItems,
                    ...homeContext.menuItems,
                  ]}
                  includeDefaultMentionSearch={false}
                  onRemoveContextItem={homeContext.remove}
                  onRetryContextItem={homeContext.retry}
                  templateOptions={templateOptions}
                  templatesLoading={templatesLoading}
                  selectedTemplateId={newTemplateId}
                  onTemplateChange={handleTemplateChange}
                  loading={newDesignHandoffPending}
                />
              )}
            </div>
          }
          connectPillAbove
        >
          {accessibleDesignsSummary.isError &&
          !(homeSection === "recent" && isError) ? (
            <QueryErrorState
              onRetry={() => void accessibleDesignsSummary.refetch()}
              retrying={accessibleDesignsSummary.isFetching}
            />
          ) : null}
          <ClientOnly>
            <DesignHomeLibrary
              value={
                previewTemplateId && (templatesLoading || hasTemplatePreview)
                  ? "templates"
                  : hasAccessibleDesigns &&
                      !homeLibraryTabWasSelectedRef.current
                    ? "recent"
                    : homeSection
              }
              onValueChange={(value) => {
                homeLibraryTabWasSelectedRef.current = true;
                setHomeSection(value);
                clearDesignHomeLibraryTabSelection();
              }}
              labels={{
                templates: t("navigation.templates"),
                recent: t("home.recent"),
              }}
              browseAll={
                <>
                  <ButtonLink
                    variant="ghost"
                    size="sm"
                    render={<Link to="/templates" />}
                  >
                    {t("home.browseAllTemplates")}
                    <ArrowRightIcon />
                  </ButtonLink>
                  {newDesignHandoffPending ? null : (
                    <Button
                      type="button"
                      variant="solid"
                      size="md"
                      onClick={handleNewFile}
                    >
                      {t("home.newFile")}
                    </Button>
                  )}
                </>
              }
              recentActions={
                <DesignLibraryControls
                  filter={designFilter}
                  onFilterChange={handleDesignFilterChange}
                  prefs={libraryPrefs}
                  onPrefsChange={updateLibraryPrefs}
                  onNewFile={
                    newDesignHandoffPending ? undefined : handleNewFile
                  }
                />
              }
              templates={
                templatesError ? (
                  <QueryErrorState
                    onRetry={() => void refetchTemplates()}
                    retrying={templatesFetching}
                  />
                ) : (
                  <DesignTemplateLibrary
                    templates={homeTemplates}
                    loading={templatesLoading}
                    previewParam={HOME_TEMPLATE_PREVIEW_PARAM}
                  />
                )
              }
              recent={
                <>
                  {isLoading || (isFetching && designs.length === 0) ? (
                    <DesignLibrarySkeleton view={libraryPrefs.view} />
                  ) : isError ? (
                    <QueryErrorState
                      onRetry={() => {
                        void refetch();
                        if (accessibleDesignsSummary.isError) {
                          void accessibleDesignsSummary.refetch();
                        }
                      }}
                      retrying={isFetching}
                    />
                  ) : designs.length === 0 ? (
                    normalizedSearch ? (
                      <SearchEmptyState />
                    ) : (
                      <Callout color="gray">
                        <CalloutText>
                          {t("home.noDesignsMatchFilter")}
                        </CalloutText>
                      </Callout>
                    )
                  ) : (
                    <>
                      {selectedDesignCount > 1 ? (
                        <div className="mb-3 flex w-full flex-wrap items-center justify-between gap-3 px-1 py-1">
                          <Text as="div" textStyle="label-strong">
                            {t("home.selected", { count: selectedDesignCount })}
                          </Text>
                          <div className="flex min-w-0 flex-wrap items-center justify-end gap-1">
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <IconButton
                                    variant="ghost"
                                    onClick={toggleVisibleSelection}
                                    aria-label={
                                      allVisibleSelected
                                        ? t("home.clearVisibleSelection")
                                        : t("home.selectVisibleDesigns")
                                    }
                                    color="gray"
                                  />
                                }
                              >
                                <IconChecks />
                              </TooltipTrigger>
                              <TooltipPopup>
                                {allVisibleSelected
                                  ? t("home.clearVisibleSelection")
                                  : t("home.selectVisibleDesigns")}
                              </TooltipPopup>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <IconButton
                                    variant="ghost"
                                    onClick={clearSelection}
                                    aria-label={t("home.clearSelection")}
                                    color="gray"
                                  />
                                }
                              >
                                <Cross2Icon />
                              </TooltipTrigger>
                              <TooltipPopup>
                                {t("home.clearSelection")}
                              </TooltipPopup>
                            </Tooltip>
                            <Button
                              variant="solid"
                              color="danger"
                              size="sm"
                              onClick={() => setBulkDeleteOpen(true)}
                            >
                              <TrashIcon />
                              {t("home.delete")}
                            </Button>
                          </div>
                        </div>
                      ) : null}
                      <DesignLibraryItems
                        view={libraryPrefs.view}
                        items={designs}
                        selectedIds={selectedDesignIds}
                        onSelectedIdsChange={setSelectedDesignIds}
                        onOpen={(id) =>
                          openDesignPath(navigate, `/design/${id}`)
                        }
                        onIntent={warmDesignOpen}
                        presence={designPresence.data?.presence}
                        actions={{
                          onRename: (design) => startRename(design as Design),
                          renamingIds: renamingDesignIds.filter(
                            (id): id is string => id !== undefined,
                          ),
                          onDuplicate: handleDuplicate,
                          onArchive: (ids) => {
                            ids.forEach((id) => designArchive.archive(id));
                            clearSelection();
                          },
                          onDelete: (ids) => {
                            if (ids.length > 1) {
                              setSelectedDesignIds(new Set(ids));
                              setBulkDeleteOpen(true);
                            } else setDeleteId(ids[0] ?? null);
                          },
                        }}
                      />
                      {totalPages > 1 ? (
                        <nav
                          aria-label={t("home.paginationPage", {
                            page,
                            totalPages,
                          })}
                          className="mt-6 flex flex-col gap-3"
                        >
                          <Separator />
                          <div className="flex items-center justify-between gap-3">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handlePageChange(page - 1)}
                              disabled={page <= 1 || isFetching}
                              color="gray"
                            >
                              <ChevronLeftIcon />
                              {t("home.paginationPrevious")}
                            </Button>
                            <Text
                              as="span"
                              textStyle="caption"
                              aria-live="polite"
                              className="text-fg-muted"
                            >
                              {t("home.paginationPage", { page, totalPages })}
                            </Text>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handlePageChange(page + 1)}
                              disabled={page >= totalPages || isFetching}
                              color="gray"
                            >
                              {t("home.paginationNext")}
                              <ChevronRightIcon />
                            </Button>
                          </div>
                        </nav>
                      ) : null}
                    </>
                  )}
                </>
              }
            />
          </ClientOnly>
        </PromptHome>
      </HomeHero>

      <LimitDialog limit={startLimit} onClose={() => setStartLimit(null)} />

      <AlertDialog
        open={!!deleteId || bulkDeleteOpen}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteId(null);
            setBulkDeleteOpen(false);
          }
        }}
      >
        <AlertDialogPopup>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {bulkDeleteOpen
                ? selectedDesignCount === 1
                  ? t("home.deleteSingleDesignsTitle", {
                      count: selectedDesignCount,
                    })
                  : t("home.deleteDesignsTitle", {
                      count: selectedDesignCount,
                    })
                : t("home.deleteDesignTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {bulkDeleteOpen
                ? selectedDesignCount === 1
                  ? t("home.deleteDesignDescription")
                  : t("home.deleteDesignsDescription", {
                      count: selectedDesignCount,
                    })
                : t("home.deleteDesignDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("home.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={bulkDeleteOpen ? handleBulkDelete : handleDelete}
              variant="solid"
              color="danger"
            >
              {t("home.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>

      <AlertDialog
        open={!!renameId}
        onOpenChange={(open) => {
          if (!open) setRenameId(null);
        }}
      >
        <AlertDialogPopup
          initialFocus={() => {
            const input = renameInputRef.current;
            input?.select();
            return input ?? true;
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{t("home.renameDesign")}</AlertDialogTitle>
          </AlertDialogHeader>
          <Input
            ref={renameInputRef}
            value={renameDraft}
            onChange={(e) => setRenameDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitRename();
              }
            }}
            placeholder={t("home.designName")}
            aria-label={t("home.designName")}
          />
          <AlertDialogFooter>
            <AlertDialogCancel>{t("home.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={commitRename}
              disabled={!renameDraft.trim()}
            >
              {t("home.save")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </>
  );
}

function SearchEmptyState() {
  const t = useT();
  return (
    <Card aria-live="polite" className="grid gap-1 text-center">
      <Heading as="h2" textStyle="label-strong">
        {t("home.searchNoResultsTitle")}
      </Heading>
      <Text as="p" className="text-fg-muted">
        {t("home.searchNoResultsDescription")}
      </Text>
    </Card>
  );
}
