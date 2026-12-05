import {
  requireAgentEngineConfiguredForDispatch,
  useAgentEngineConfigured,
} from "@agent-native/core/client/agent-chat";
import { emailToColor, emailToName } from "@agent-native/core/client/collab";
import {
  useActionQuery,
  useActionMutation,
  useAvatarUrl,
  useSession,
} from "@agent-native/core/client/hooks";
import { useFormatters, useT } from "@agent-native/core/client/i18n";
import { useLab } from "@agent-native/core/client/labs";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import {
  AgentSuggestionBar,
  agentSuggestionPrompt,
} from "@agent-native/toolkit/agentkit";
import {
  PromptHome,
  TemplateLibraryGrid,
  createHomeSuggestionRandom,
  normalizeHomeSuggestionRole,
  pickHomeSuggestions,
  useHomeSuggestionRole,
  useHomeSuggestionSeed,
  useFirstPaintPromptDraft,
  useHomeSearchShortcut,
  useSetPageTitle,
  writeHomeSuggestionRole,
} from "@agent-native/toolkit/app-shell";
import { BuilderSetupCard } from "@agent-native/toolkit/app/chat/chat/run-recovery";
import {
  PromptComposer,
  snapshotComposerContextItems,
  type PromptComposerSubmitOptions,
  type TiptapComposerHandle,
} from "@agent-native/toolkit/app/chat/composer/index";
import { useFirstRunOnboardingGateOwnsSurface } from "@agent-native/toolkit/app/onboarding";
import { ClientOnly } from "@agent-native/toolkit/app/shared";
import { OwnershipFilter } from "@agent-native/toolkit/app/sharing/OwnershipFilter";
import type { DesignBrief } from "@shared/design-briefs";
import { designTemplateRetryKey } from "@shared/design-template-retry";
import { FULL_APP_BUILDING_LAB } from "@shared/labs";
import { derivePromptTitle } from "@shared/prompt-title";
import {
  IconArrowRight,
  IconChecks,
  IconChevronLeft,
  IconChevronRight,
  IconSearch,
  IconDots,
  IconTrash,
  IconCopy,
  IconX,
  IconPencil,
} from "@tabler/icons-react";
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
import { toast } from "sonner";

import { trace } from "@/components/design/design-trace";
import { DesignThumbnail } from "@/components/design/DesignThumbnail";
import { useDetectedFigmaComposerLink } from "@/components/editor/FigmaLinkComposerBubble";
import { HomeFigmaLinkBubble } from "@/components/editor/HomeFigmaLinkBubble";
import { useHomePromptContext } from "@/components/editor/HomePromptContext";
import PromptPopover from "@/components/editor/PromptDialog";
import type {
  PromptTemplateOption,
  UploadedFile,
} from "@/components/editor/PromptDialog";
import {
  DesignHomeLibrary,
  type DesignHomeLibraryTab,
} from "@/components/home/DesignHomeLibrary";
import { DesignRecentSkeleton } from "@/components/home/DesignRecentSkeleton";
import { QueryErrorState } from "@/components/QueryErrorState";
import { DesignTemplateLibrary } from "@/components/templates/DesignTemplateLibrary";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DESIGN_HOME_SUGGESTION_POOLS,
  trackDesignHomeSuggestionClick,
} from "@/home-suggestions";
import { sendToDesignAgentChat } from "@/lib/agent-chat";
import { anStudioLimitNotice } from "@/lib/an-studio-limit";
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
  clearPendingGeneration,
  writePendingGeneration,
} from "@/lib/pending-generation";
import { cn } from "@/lib/utils";

import {
  clearDesignHomeLibraryTabSelection,
  readDesignHomeLibraryInitialState,
  subscribeToDesignHomeLibraryTab,
  writeHomeLibraryHasRecents,
} from "../home-library-state";
import { useAnStudioEnabled } from "../lib/an-studio";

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
  const stored = readStoredDesignFilter() ?? "mine";
  return search.trim() && stored === "mine" ? "all" : stored;
}

export default function Index() {
  const t = useT();
  const { formatDate: formatLocaleDate } = useFormatters();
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
  const [search, setSearch] = useState(urlSearch);
  const [designFilter, setDesignFilter] = useState(() =>
    readDesignSearchFilter(urlSearch, urlFilter),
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
  const [quickStartPending, setQuickStartPending] = useState(false);
  const quickStartRef = useRef(false);
  const submissionErrorRef = useRef(false);
  const anStudioEnabled = useAnStudioEnabled();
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

  const normalizedSearch = search.trim().slice(0, DESIGN_SEARCH_MAX_LENGTH);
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
      includePreview: "true",
    }),
    [designFilter, normalizedSearch, page],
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
  const [returningPromptTitle] = useState(() => {
    const utcDay = Math.floor(Date.now() / 86_400_000);
    return (
      RETURNING_DESIGN_PROMPT_TITLES[
        utcDay % RETURNING_DESIGN_PROMPT_TITLES.length
      ] ?? RETURNING_DESIGN_PROMPT_TITLES[0]
    );
  });
  const homePromptTitle =
    ownedDesignsSummary.isSuccess && ownedDesignsSummary.data.totalCount === 0
      ? "home.designTodayPromptTitle"
      : returningPromptTitle;
  const hasSearchResultsSection = normalizedSearch.length > 0;
  const revealRecentSearch = useCallback(() => {
    homeLibraryTabWasSelectedRef.current = true;
    setHomeSection("recent");
    return true;
  }, []);
  useHomeSearchShortcut(true, revealRecentSearch);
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
  const userRenamedDesignIdsRef = useRef<Set<string>>(new Set());
  const agentEngine = useAgentEngineConfigured();
  const agentEngineConfigured = agentEngine.canChat;
  const agentEngineMissing = agentEngine.missing;
  const [setupCardBouncePulse, setSetupCardBouncePulse] = useState(0);
  // Portaled menus (the model picker) bubble their events through React to
  // this wrapper; only a click or focus inside its own DOM should bounce.
  const bounceSetupCard = (event: React.SyntheticEvent) => {
    if (!event.currentTarget.contains(event.target as Node)) return;
    if (agentEngineMissing) setSetupCardBouncePulse((pulse) => pulse + 1);
  };
  const retryAgentEngineStatus = useCallback(() => {
    window.dispatchEvent(new Event("agent-engine:configured-changed"));
  }, []);
  const quickActionsEnabled = agentEngineConfigured;
  const { session: suggestionSession } = useSession();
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
  const [homePromptInitialText, setHomePromptInitialText] = useState(
    () => firstPaintPrompt?.text,
  );
  const [homePromptInitialTextKey, setHomePromptInitialTextKey] = useState(
    () => firstPaintPrompt?.revision,
  );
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
  const handleHomePromptTextChange = useCallback(
    (text: string) => {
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
  const homeSuggestionSeed = useHomeSuggestionSeed();
  const shellSuggestionRole = useHomeSuggestionRole();
  const firstRunOwnsSurface = useFirstRunOnboardingGateOwnsSurface();
  const homeSuggestionsProfile = useActionQuery<{
    onboardingRole?: string | null;
  }>(
    "get-user-profile",
    {},
    {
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
  const homeSuggestionRole =
    homeSuggestionsProfile.data !== undefined
      ? normalizeHomeSuggestionRole(homeSuggestionsProfile.data.onboardingRole)
      : (shellSuggestionRole ?? "general");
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
      firstPaintSubmitRevisionRef.current === firstPaintPrompt.revision
    ) {
      return;
    }
    const composer = composerRef.current;
    if (!composer) return;
    firstPaintSubmitRevisionRef.current = firstPaintPrompt.revision;
    submissionErrorRef.current = false;
    void (async () => {
      try {
        for (const file of firstPaintPrompt.files ?? []) {
          await composer.addAttachment(file);
        }
        const accepted = await composer.submitWithText(firstPaintPrompt.text);
        if (!accepted && !submissionErrorRef.current) {
          toast.error(t("homeContext.notReady"));
        }
      } catch {
        if (!submissionErrorRef.current) {
          toast.error(t("home.failedToCreateDesign"));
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
    quickActionsEnabled,
    t,
  ]);
  const selectedHomeSuggestionKeys = useMemo(
    () =>
      pickHomeSuggestions(
        DESIGN_HOME_SUGGESTION_POOLS,
        homeSuggestionRole,
        createHomeSuggestionRandom(homeSuggestionSeed),
      ),
    [homeSuggestionsIdentityScope, homeSuggestionRole, homeSuggestionSeed],
  );
  const homeSuggestions = selectedHomeSuggestionKeys.map(
    ({ id, label, prompt }) => {
      return { id, label: t(label), prompt: t(prompt ?? label) };
    },
  );

  const designs = useMemo(() => {
    const items = designsData?.designs ?? [];
    if (deletingDesignIds.length === 0) return items;
    const deletingIds = new Set(deletingDesignIds);
    return items.filter((design) => !deletingIds.has(design.id));
  }, [deletingDesignIds, designsData?.designs]);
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

  const showAuthors = designFilter !== "mine";
  const selectedDesignCount = selectedDesignIds.size;
  const isSelectingDesigns = selectedDesignCount > 0;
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
  // Submitting navigates away, and unmounting discards every Figma
  // attachment the context still holds; accepting hands the sent ones over.
  const acceptHomeContext = useRef(homeContext.submissionAccepted);
  acceptHomeContext.current = homeContext.submissionAccepted;

  const toggleDesignSelection = useCallback((id: string) => {
    setSelectedDesignIds((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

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

  const handleSearchChange = useCallback(
    (query: string) => {
      setSearch(query);
      if (query.trim()) setHomeSection("recent");
      setPage(1);
      setSelectedDesignIds((current) =>
        current.size === 0 ? current : new Set(),
      );
      syncDesignSearch(query, designFilter);
    },
    [designFilter, syncDesignSearch],
  );

  useEffect(() => {
    const previous = lastUrlSearchRef.current;
    if (previous.search === urlSearch && previous.filter === urlFilter) return;
    lastUrlSearchRef.current = { search: urlSearch, filter: urlFilter };
    setSearch(urlSearch);
    if (urlFilter) designFilterWasSelectedRef.current = true;
    setDesignFilter(readDesignSearchFilter(urlSearch, urlFilter));
    if (urlSearch.trim()) setHomeSection("recent");
    setPage(1);
    setSelectedDesignIds((current) =>
      current.size === 0 ? current : new Set(),
    );
  }, [urlFilter, urlSearch]);

  const handleDesignFilterChange = useCallback(
    (next: "all" | "mine" | "shared") => {
      designFilterWasSelectedRef.current = true;
      const nextFilter: DesignFilter = next === "shared" ? "not-mine" : next;
      setDesignFilter(nextFilter);
      writeStoredDesignFilter(nextFilter);
      syncDesignSearch(search, nextFilter);
      setPage(1);
      setSelectedDesignIds((current) =>
        current.size === 0 ? current : new Set(),
      );
    },
    [search, syncDesignSearch],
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
      const promptSource =
        quickStartRef.current || homeSuggestionPromptSourceRef.current
          ? "home_suggestion"
          : "composer";
      const trimmedPrompt = prompt.trim();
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

      if (selectedTemplate && newDesignMode === "design") {
        setNewDesignHandoffPending(true);
        const title = trimmedPrompt
          ? derivePromptTitle(trimmedPrompt)
          : selectedTemplate.title;
        const templateBriefs = homeBriefsFor(options.contextItems);
        const retryKey = designTemplateRetryKey({
          templateId: selectedTemplate.id,
          title,
          prompt,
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
            ...(trimmedPrompt ? { prompt } : {}),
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
          if (trimmedPrompt) {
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
          reportPromptSubmitted(result.id);
          void navigate(`/design/${result.id}`);
          return;
        } catch (error) {
          setNewDesignHandoffPending(false);
          toast.error(
            error instanceof Error
              ? error.message
              : t("templatesPage.createFailed"),
          );
          throw error;
        }
      }

      const derivedTitle = derivePromptTitle(prompt);

      const { id, title, ready } = createDesign(
        derivedTitle,
        "prompt",
        homeBriefsFor(options.contextItems),
      );
      // The title action needs the saved design, and create-design is still in flight.
      void ready.then(
        () => handleGenerateDesignTitle(id, prompt, title),
        // coercion-ok: a failed create reports itself, and there is no design to title.
        () => {},
      );

      if (fullAppBuildingEnabled && newDesignMode === "app") {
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
            prompt,
          } as any)
          .then((result: any) => {
            if (result?.status !== "not-configured") return;
            sendToDesignAgentChat({
              message: prompt,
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
            const limitNotice = anStudioLimitNotice(error, t, formatLocaleDate);
            if (limitNotice) {
              sendToDesignAgentChat({
                message: prompt,
                context:
                  `Design ${id} could not start its app. Tell the user exactly ` +
                  `this and nothing else: "${limitNotice}" Do not retry, and do not offer an upgrade.`,
                submit: true,
              });
              return;
            }
            if (
              (error as { errorCode?: unknown } | null)?.errorCode ===
              "app_limit_reached"
            ) {
              sendToDesignAgentChat({
                message: prompt,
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
              message: prompt,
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
          prompt,
          files,
          title,
          skipQuestions: pendingOptions?.skipQuestions ?? quickStartRef.current,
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
      void navigate(`/design/${id}`);
    },
    [
      createDesign,
      createFromTemplateMutation,
      createFusionAppMutation,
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
      void navigate(`/design/${id}`);
    } catch (error) {
      skipToEditorPendingRef.current = false;
      setNewDesignHandoffPending(false);
      reportWriteFailure(error, { label: t("home.failedToCreateDesign") });
      throw error;
    }
  }, [createDesign, navigate, t]);

  const handleSkipToEditor = useCallback(async () => {
    if (selectedTemplate && newDesignMode === "design") {
      try {
        await requireAgentEngineConfiguredForDispatch();
      } catch {
        if (agentEngine.missing) {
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
    agentEngine.missing,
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
            void navigate(`/design/${data.id}`);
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

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  useSetPageTitle(t("home.pageTitle"));

  const searchInput = (
    <div className="relative w-full min-w-0 sm:w-64 sm:shrink-0">
      <IconSearch className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <Input
        size="sm"
        value={search}
        onChange={(event) => handleSearchChange(event.target.value)}
        placeholder={t("home.searchPlaceholder")}
        aria-label={t("home.searchPlaceholder")}
        data-home-search="true"
        maxLength={DESIGN_SEARCH_MAX_LENGTH}
        className="h-9 w-full pe-3 ps-8"
      />
    </div>
  );
  return (
    <>
      {newDesignHandoffPending ? <NewDesignHandoffOverlay /> : null}
      {homeContext.dialogs}
      <PromptHome
        title={t(homePromptTitle)}
        focusComposer={focusComposer}
        connectionAttached={agentEngine.state !== "configured"}
        connection={
          agentEngineConfigured ? null : agentEngineMissing ? (
            <BuilderSetupCard
              attached
              fullWidth
              layout="sidebar"
              bouncePulse={setupCardBouncePulse}
              onConnected={retryAgentEngineStatus}
            />
          ) : null
        }
        composer={
          <div
            id="design-home-composer"
            data-design-home-composer
            className={
              agentEngineMissing
                ? "agent-composer-area--attached-above"
                : undefined
            }
            onFocusCapture={bounceSetupCard}
            onPointerDownCapture={bounceSetupCard}
          >
            <PromptPopover
              inline
              open
              onOpenChange={() => {}}
              composerComponent={PromptComposer}
              composerRef={composerRef}
              showModelSelector
              modelStatusChecksEnabled
              requireAgentEngine
              showMissingApiKeySetup={false}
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
                  : t("promptDialog.skipPrompt")
              }
              onSubmit={handleSubmitPrompt}
              onSubmitError={() => {
                submissionErrorRef.current = true;
              }}
              beforeSubmitContext={homeContext.prepareSubmission}
              onPasteContext={homeContext.onPasteContext}
              submissionIdentity={homeContext.identity}
              contextItems={homeContext.contextItems}
              contextMenuItems={homeContext.menuItems}
              onRemoveContextItem={homeContext.remove}
              onRetryContextItem={homeContext.retry}
              templateOptions={templateOptions}
              templatesLoading={templatesLoading}
              selectedTemplateId={newTemplateId}
              onTemplateChange={handleTemplateChange}
              loading={newDesignHandoffPending}
            />
          </div>
        }
        quickActions={
          <div
            data-home-prompt-actions
            className="flex w-full min-w-0 items-center justify-between gap-1"
          >
            <AgentSuggestionBar
              announceUpdates
              layout="single-line"
              homeTracking={{
                appId: "design",
                role: homeSuggestionRole,
                seed: homeSuggestionSeed,
              }}
              onHomeSuggestionClick={trackDesignHomeSuggestionClick}
              suggestions={homeSuggestions.map((suggestion) => ({
                ...suggestion,
                disabled: newDesignHandoffPending || quickStartPending,
              }))}
              ariaLabel={t("home.suggestedPrompts")}
              className="min-w-0 flex-1 px-0 py-0"
              onSelect={(suggestion) => {
                if (quickStartRef.current || !composerRef.current) return;
                if (!quickActionsEnabled) {
                  homeSuggestionPromptSourceRef.current = true;
                  const prompt = agentSuggestionPrompt(suggestion);
                  homeSuggestionPromptTextRef.current = prompt;
                  setHomePromptInitialText(prompt);
                  setHomePromptInitialTextKey(Date.now());
                  composerRef.current.setText(prompt);
                  composerRef.current.focus();
                  return;
                }
                quickStartRef.current = true;
                submissionErrorRef.current = false;
                setQuickStartPending(true);
                void composerRef.current
                  .submitWithText(agentSuggestionPrompt(suggestion))
                  .then((accepted) => {
                    if (!accepted && !submissionErrorRef.current) {
                      toast.error(t("homeContext.notReady"));
                    }
                  })
                  .finally(() => {
                    quickStartRef.current = false;
                    setQuickStartPending(false);
                  });
              }}
            />
            {!selectedTemplate ? (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={newDesignHandoffPending}
                className="h-7 min-w-[85px] shrink-0 justify-center px-2 font-normal text-muted-foreground hover:text-foreground"
                data-testid="design-home-skip-prompt"
                onClick={() => {
                  // startBlankDesign shows the failure toast before rejecting.
                  void handleSkipToEditor().catch((error: unknown) => {
                    trace("persist", "skip-to-editor-failed", {
                      message:
                        error instanceof Error ? error.message : String(error),
                    });
                  });
                }}
              >
                {t("promptDialog.skipPrompt")}
              </Button>
            ) : null}
          </div>
        }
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
                : hasAccessibleDesigns && !homeLibraryTabWasSelectedRef.current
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
              <Button
                variant="ghost"
                size="sm"
                className="min-w-[111px] justify-center"
                asChild
              >
                <Link to="/templates">
                  {t("home.browseAllTemplates")}
                  <IconArrowRight />
                </Link>
              </Button>
            }
            search={searchInput}
            recentActions={
              <OwnershipFilter
                value={designFilter === "not-mine" ? "shared" : designFilter}
                onChange={handleDesignFilterChange}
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
                  <DesignRecentSkeleton />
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
                    <div className="rounded-xl bg-card p-6 text-center text-sm text-muted-foreground">
                      {t("home.noDesignsMatchFilter")}
                    </div>
                  )
                ) : (
                  <>
                    {isSelectingDesigns ? (
                      <div className="mb-3 flex w-full flex-wrap items-center justify-between gap-3 px-1 py-1">
                        <div className="text-sm text-muted-foreground">
                          <span className="font-medium text-foreground">
                            {t("home.selected", { count: selectedDesignCount })}
                          </span>
                        </div>
                        <div className="flex min-w-0 flex-wrap items-center justify-end gap-1">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={toggleVisibleSelection}
                                aria-label={
                                  allVisibleSelected
                                    ? t("home.clearVisibleSelection")
                                    : t("home.selectVisibleDesigns")
                                }
                                className="cursor-pointer"
                              >
                                <IconChecks className="w-4 h-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              {allVisibleSelected
                                ? t("home.clearVisibleSelection")
                                : t("home.selectVisibleDesigns")}
                            </TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={clearSelection}
                                aria-label={t("home.clearSelection")}
                                className="cursor-pointer"
                              >
                                <IconX className="w-4 h-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              {t("home.clearSelection")}
                            </TooltipContent>
                          </Tooltip>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => setBulkDeleteOpen(true)}
                            className="cursor-pointer"
                          >
                            <IconTrash className="w-3.5 h-3.5" />
                            {t("home.delete")}
                          </Button>
                        </div>
                      </div>
                    ) : null}
                    <TemplateLibraryGrid
                      items={designs}
                      isSelected={(design) => selectedDesignIds.has(design.id)}
                      actionsVisible={() => isSelectingDesigns}
                      labels={{
                        loading: t("templatesPage.loading"),
                        empty: t("home.searchNoResultsTitle"),
                        retry: t("homeContext.retry"),
                      }}
                      renderLink={(design, children) => (
                        <Link to={`/design/${design.id}`}>{children}</Link>
                      )}
                      renderPreview={(design) => (
                        <div className="design-library-card-preview">
                          <DesignThumbnail
                            html={design.previewHtml ?? null}
                            designId={design.id}
                            className="h-full w-full"
                          />
                        </div>
                      )}
                      renderMetadata={(design) => (
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="shrink-0">
                            {formatDate(design.updatedAt || design.createdAt)}
                          </span>
                          {showAuthors && design.ownerEmail ? (
                            <>
                              <span aria-hidden>·</span>
                              <DesignAuthorByline
                                email={design.ownerEmail}
                                name={design.ownerName}
                              />
                            </>
                          ) : null}
                        </div>
                      )}
                      renderActions={(design) => {
                        const isSelected = selectedDesignIds.has(design.id);
                        return (
                          <>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Checkbox
                                  checked={isSelected}
                                  onCheckedChange={() =>
                                    toggleDesignSelection(design.id)
                                  }
                                  aria-label={t("home.selectDesign", {
                                    title: design.title,
                                  })}
                                  className={cn(
                                    "h-5 w-5",
                                    isSelectingDesigns && "!opacity-100",
                                  )}
                                />
                              </TooltipTrigger>
                              <TooltipContent>
                                {t("home.selectDesign", {
                                  title: design.title,
                                })}
                              </TooltipContent>
                            </Tooltip>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={t("home.actionsForDesign", {
                                    title: design.title,
                                  })}
                                >
                                  <IconDots />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  disabled={renamingDesignIds.includes(
                                    design.id,
                                  )}
                                  onClick={() =>
                                    setTimeout(() => startRename(design))
                                  }
                                >
                                  <IconPencil />
                                  {t("home.rename")}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => handleDuplicate(design.id)}
                                >
                                  <IconCopy />
                                  {t("home.duplicate")}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() =>
                                    setTimeout(() => setDeleteId(design.id))
                                  }
                                  variant="destructive"
                                >
                                  <IconTrash />
                                  {t("home.delete")}
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </>
                        );
                      }}
                    />
                    {totalPages > 1 ? (
                      <nav
                        aria-label={t("home.paginationPage", {
                          page,
                          totalPages,
                        })}
                        className="mt-6 flex items-center justify-between gap-3 border-t border-border px-1 pt-3"
                      >
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handlePageChange(page - 1)}
                          disabled={page <= 1 || isFetching}
                          className="cursor-pointer"
                        >
                          <IconChevronLeft className="size-3.5" />
                          {t("home.paginationPrevious")}
                        </Button>
                        <span
                          aria-live="polite"
                          className="text-xs text-muted-foreground"
                        >
                          {t("home.paginationPage", { page, totalPages })}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handlePageChange(page + 1)}
                          disabled={page >= totalPages || isFetching}
                          className="cursor-pointer"
                        >
                          {t("home.paginationNext")}
                          <IconChevronRight className="size-3.5" />
                        </Button>
                      </nav>
                    ) : null}
                  </>
                )}
              </>
            }
          />
        </ClientOnly>
      </PromptHome>

      <AlertDialog
        open={!!deleteId || bulkDeleteOpen}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteId(null);
            setBulkDeleteOpen(false);
          }
        }}
      >
        <AlertDialogContent>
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
            <AlertDialogCancel className="cursor-pointer">
              {t("home.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={bulkDeleteOpen ? handleBulkDelete : handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 cursor-pointer"
            >
              {t("home.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={!!renameId}
        onOpenChange={(open) => {
          if (!open) setRenameId(null);
        }}
      >
        <AlertDialogContent
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            renameInputRef.current?.select();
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
            className="text-sm"
          />
          <AlertDialogFooter>
            <AlertDialogCancel className="cursor-pointer">
              {t("home.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={commitRename}
              disabled={!renameDraft.trim()}
              className="cursor-pointer"
            >
              {t("home.save")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function DesignAuthorByline({
  email,
  name: profileName,
}: {
  email: string;
  name?: string | null;
}) {
  const name = profileName?.trim() || emailToName(email);
  const avatarUrl = useAvatarUrl(email);

  return (
    <span className="flex min-w-0 items-center gap-1.5" title={email}>
      <Avatar className="size-4 shrink-0">
        {avatarUrl ? <AvatarImage src={avatarUrl} alt="" /> : null}
        <AvatarFallback
          /* guard:allow-raw-color — emailToColor ignores the theme, so the initial stays white in both. */
          className="text-[8px] font-semibold text-white"
          style={{ backgroundColor: emailToColor(email) }}
        >
          {name.trim().charAt(0).toUpperCase() || "?"}
        </AvatarFallback>
      </Avatar>
      <span className="truncate">{name}</span>
    </span>
  );
}

function NewDesignHandoffOverlay() {
  const t = useT();
  return (
    <div
      className="fixed inset-0 z-[180] flex items-center justify-center bg-background/70 backdrop-blur-sm"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="flex items-center gap-2 rounded-lg border border-border bg-popover px-3 py-2 text-sm font-medium text-foreground shadow-lg">
        <Spinner className="size-4 text-muted-foreground" />
        {t("home.openingDesign")}
      </div>
    </div>
  );
}

function SearchEmptyState() {
  const t = useT();
  return (
    <div
      aria-live="polite"
      className="rounded-xl bg-card p-6 text-center text-sm text-muted-foreground"
    >
      <h2 className="mb-1 font-medium text-foreground">
        {t("home.searchNoResultsTitle")}
      </h2>
      <p>{t("home.searchNoResultsDescription")}</p>
    </div>
  );
}
