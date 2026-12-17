import { useFormatters, useT } from "@agent-native/core/client/i18n";
import {
  IconArrowLeft,
  IconCheck,
  IconGripVertical,
  IconLabel,
  IconSearch,
} from "@tabler/icons-react";
import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";

import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";

import type { InboxThreadItem } from "../../../shared/inbox-threads.js";
import type { MailAutoLabelSettings } from "../../../shared/mail-auto-label-settings.js";
import {
  assertValidMailSplitQuery,
  MailSplitQueryError,
  matchesLocalMailQuery,
  parseLocalMailQuery,
} from "../../../shared/mail-local-model.js";
import type { MailSplitQueryErrorReason } from "../../../shared/mail-local-model.js";
import type {
  LocalMailThread,
  MailLabelReference,
  MailSplitConfiguration,
  MailSplitDefinition,
  MailSplitSettings,
} from "../../../shared/mail-local-types.js";
import {
  findEquivalentSplitQuery,
  isUndefinedMailSplit,
  normalizeSplitQuery,
} from "../../../shared/mail-split-definition.js";
import {
  filterMailSplitPresetsBy,
  isMailSplitPresetName,
  MAIL_SPLIT_PRESET_CATEGORIES,
  MAIL_SPLIT_PRESET_ROLES,
  MAIL_SPLIT_PRESETS,
  type MailSplitPreset,
  type MailSplitPresetCategory,
  type MailSplitPresetRole,
} from "../../../shared/mail-split-presets";
import { mailSplitSaveExceedsBudget } from "../../../shared/mail-split-query-budget.js";
import {
  reorderVisibleSplits,
  visibleSplitOrder,
} from "../../../shared/mail-visible-split-order.js";
import {
  actionErrorCode,
  actionErrorMessage,
  useActionQuery,
} from "../../lib/mail-action-hooks";
import { localizedSplitName } from "../../lib/split-display-name";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Input } from "../ui/input";
import { Skeleton } from "../ui/skeleton";
import { Textarea } from "../ui/textarea";
import { AutoDismissMailNotification } from "./AutoDismissMailNotification";
import { MailSplitSettingsIntentContext } from "./mail-split-settings-intent";
import { MailConfirmDialog } from "./MailConfirmDialog";

const RESERVED_CUSTOM_SPLIT_IDS = new Set([
  "inbox",
  "important",
  "other",
  "vip",
  "team",
  "news",
  "docs",
  "shared",
  "calendar",
]);
const SPLIT_SETTINGS_STALE_MESSAGE =
  "These split settings changed elsewhere. Copy your edits, then reopen settings to reload them.";

export interface MailSplitSettingsEditorProps {
  configuration: MailSplitConfiguration;
  items: readonly InboxThreadItem[];
  initialSplitId?: string;
  allowOnboardingSuggestions?: boolean;
  onSave(settings: MailSplitSettings): Promise<unknown>;
  onDirtyChange?(dirty: boolean): void;
  onSavingChange?(saving: boolean): void;
}

export interface MailSplitSuggestion {
  label: MailLabelReference;
  query: string;
  matchingThreads: number;
}

function labelQuery(name: string): string | null {
  const normalizedName = name.trim();
  if (
    !normalizedName ||
    normalizedName.length > 100 ||
    normalizedName.includes('"')
  )
    return null;
  return `label:"${normalizedName}"`;
}

export function rankLocalMailSplitSuggestions(
  configuration: MailSplitConfiguration,
  items: readonly InboxThreadItem[],
): MailSplitSuggestion[] {
  const configuredLabelIds = new Set(
    configuration.settings.splits.flatMap((split) => split.labelIds),
  );
  const usedNames = new Set(
    configuration.settings.splits.map((split) =>
      normalizedSplitName(split.name),
    ),
  );
  const context = {
    accountEmail: configuration.accountEmail,
    labels: configuration.labels,
  };

  return configuration.labels
    .filter(
      (label) =>
        label.type === "user" &&
        !label.hidden &&
        !RESERVED_CUSTOM_SPLIT_IDS.has(normalizedSplitName(label.name)) &&
        !usedNames.has(normalizedSplitName(label.name)) &&
        !configuredLabelIds.has(label.id),
    )
    .flatMap((label) => {
      const query = labelQuery(label.name);
      const name = normalizedSplitName(label.name);
      if (!query || usedNames.has(name)) return [];
      usedNames.add(name);
      let matchingThreads = 0;
      for (const item of items) {
        const thread: LocalMailThread = {
          id: item.threadId,
          item,
          messages: [],
          historyId: null,
          sort: 0,
        };
        if (matchesLocalMailQuery(thread, query, context)) {
          matchingThreads += 1;
        }
      }
      return [{ label, query, matchingThreads }];
    })
    .slice(0, 25)
    .sort((a, b) => b.matchingThreads - a.matchingThreads);
}

function slugForName(name: string) {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 100)
    .replace(/-$/, "");
  return slug || "custom-split";
}

function uniqueExternalId(
  name: string,
  splits: readonly MailSplitDefinition[],
) {
  const used = new Set(splits.map((split) => split.externalId));
  const slug = slugForName(name);
  const base = RESERVED_CUSTOM_SPLIT_IDS.has(slug) ? `custom-${slug}` : slug;
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

function newSplitDefinition(
  name: string,
  query: string,
  splits: readonly MailSplitDefinition[],
  options: {
    isDisabled: boolean;
    labelIds?: string[];
    leaveThreadsInImportantOther?: boolean;
    hideWhenEmpty?: boolean;
    calendarClassification?: boolean;
    templateId?: string;
  },
): MailSplitDefinition {
  const externalId = uniqueExternalId(name, splits);
  return {
    id: `draft-${externalId}`,
    externalId,
    type: "custom",
    name,
    query,
    isDisabled: options.isDisabled,
    leaveThreadsInImportantOther: options.leaveThreadsInImportantOther ?? false,
    hideWhenEmpty: options.hideWhenEmpty ?? false,
    templateId: options.templateId ?? null,
    labelIds: options.labelIds ? [...options.labelIds] : [],
    ...(options.calendarClassification ? { calendarClassification: true } : {}),
  };
}

export function addMailSplitOnboardingSuggestions(
  settings: MailSplitSettings,
  suggestions: readonly MailSplitSuggestion[],
  selectedLabelIds: ReadonlySet<string>,
): MailSplitSettings {
  const splits = settings.splits.map((split) => ({
    ...split,
    labelIds: [...split.labelIds],
  }));
  const order = [...settings.order];

  for (const suggestion of suggestions) {
    if (
      splits.some((split) => split.labelIds.includes(suggestion.label.id)) ||
      !validName(suggestion.label.name, splits) ||
      findEquivalentSplitQuery(suggestion.query, splits)
    ) {
      continue;
    }
    const split = newSplitDefinition(
      suggestion.label.name,
      suggestion.query,
      splits,
      {
        isDisabled: !selectedLabelIds.has(suggestion.label.id),
        labelIds: [suggestion.label.id],
      },
    );
    splits.push(split);
    order.push(split.externalId);
  }

  return {
    ...settings,
    onboardingComplete: true,
    splits,
    order,
  };
}

function normalizedSplitName(name: string) {
  return name
    .trim()
    .replace(/\s+/g, (whitespace) =>
      whitespace.endsWith("\u3000") ? "\u3000" : " ",
    )
    .toLowerCase()
    .replace(/[\s:/.@\\]/g, "-");
}

function validName(
  name: string,
  splits: readonly MailSplitDefinition[],
  exceptId?: string,
  templateId: string | null = null,
) {
  return (
    Boolean(name.trim()) &&
    name.trim().length <= 100 &&
    (!RESERVED_CUSTOM_SPLIT_IDS.has(normalizedSplitName(name)) ||
      isMailSplitPresetName(name, templateId)) &&
    !splits.some(
      (split) =>
        split.externalId !== exceptId &&
        normalizedSplitName(split.name) === normalizedSplitName(name),
    )
  );
}

function validQuery(query: string) {
  if (!query.trim() || query.length > 7800) return false;
  try {
    assertValidMailSplitQuery(query);
    return true;
  } catch (error) {
    if (error instanceof MailSplitQueryError) return false;
    throw error;
  }
}

type SplitQueryValidationReason = {
  reason: MailSplitQueryErrorReason;
  operator?: string;
};

function splitQueryErrorReason(
  query: string,
): SplitQueryValidationReason | null {
  if (!query.trim() || query.length > 7800) return null;
  try {
    assertValidMailSplitQuery(query);
    return null;
  } catch (error) {
    if (error instanceof MailSplitQueryError)
      return {
        reason: error.reason,
        ...(error.operator === undefined ? {} : { operator: error.operator }),
      };
    throw error;
  }
}

function splitQueryErrorMessage(
  queryError: {
    reason: MailSplitQueryErrorReason;
    operator?: string;
  },
  t: ReturnType<typeof useT>,
) {
  switch (queryError.reason) {
    case "closeQuotedValue":
      return t("mail.workspace.splitEditor.queryCloseQuote");
    case "unmatchedGroup":
      return t("mail.workspace.splitEditor.queryUnmatchedGroup");
    case "missingValue":
      return t("mail.workspace.splitEditor.queryMissingValue");
    case "unsupportedOperator":
      if (queryError.operator === undefined)
        throw new Error("The split query error is missing its operator.");
      return t("mail.workspace.splitEditor.queryUnsupportedOperator", {
        operator: queryError.operator,
      });
    case "invalidAiFilter":
      return t("mail.workspace.splitEditor.queryInvalidAiFilter");
    case "invalidAutoLabelFilter":
      return t("mail.workspace.splitEditor.queryInvalidAutoLabelFilter");
    case "unavailableIsFilter":
      return t("mail.workspace.splitEditor.queryUnavailableIsFilter");
    case "unavailableHasFilter":
      return t("mail.workspace.splitEditor.queryUnavailableHasFilter");
    case "unclosedGroup":
      return t("mail.workspace.splitEditor.queryUnclosedGroup");
    case "autoLabelUnavailable":
      return t("mail.workspace.splitEditor.queryAutoLabelUnavailable");
    default: {
      const unreachable: never = queryError.reason;
      return unreachable;
    }
  }
}

function bareTextSearch(query: string) {
  const expression = parseLocalMailQuery(query);
  if (!expression) return "";
  const textTerms = (node: NonNullable<typeof expression>): string[] => {
    if (node.kind === "term")
      return node.value.includes(":")
        ? []
        : [node.value.replace(/^"([\s\S]*)"$/, "$1")];
    if (node.kind === "not") return textTerms(node.child);
    return node.children.flatMap(textTerms);
  };
  return textTerms(expression).join(" ");
}

export type MailSplitFromSearchResult =
  | { ok: true; settings: MailSplitSettings }
  | { ok: false; reason: "invalid" | "duplicate" };

/** Appends a custom split for a search query, named after the query. */
export function addMailSplitFromSearch(
  settings: MailSplitSettings,
  rawQuery: string,
): MailSplitFromSearchResult {
  const query = rawQuery.trim();
  if (!validQuery(query)) return { ok: false, reason: "invalid" };
  if (findEquivalentSplitQuery(query, settings.splits))
    return { ok: false, reason: "duplicate" };
  const baseName = query.slice(0, 40).trim();
  let name = baseName;
  for (let n = 2; !validName(name, settings.splits); n += 1)
    name = `${baseName} ${n}`;
  const activeCount = settings.splits.filter(
    (split) =>
      (split.type === "custom" || split.type === "reminders") &&
      !split.isDisabled,
  ).length;
  const split = newSplitDefinition(name, query, settings.splits, {
    isDisabled: activeCount >= 3,
  });
  return {
    ok: true,
    settings: {
      ...settings,
      splits: [...settings.splits, split],
      order: [...settings.order, split.externalId],
    },
  };
}

export function splitSplitLabelQuery(raw: string) {
  const match = raw
    .trim()
    .match(
      /^(?:\((.*)\)\s+(AND|OR)\s+)?\(((?:splitlabel|autolabel):[a-z0-9_]+(?:\s+OR\s+(?:splitlabel|autolabel):[a-z0-9_]+)*)\)$/i,
    );
  if (!match)
    return /\b(?:splitlabel|autolabel):/i.test(raw)
      ? null
      : { query: raw, ids: [] as string[], join: "or" as const };
  const labelGroup = match[3] ?? "";
  return {
    query: match[1] ?? "",
    ids: [
      ...labelGroup.matchAll(/(?:splitlabel|autolabel):([a-z0-9_]+)/gi),
    ].map((item) => item[1]!),
    join:
      match[2]?.toLowerCase() === "and" ? ("and" as const) : ("or" as const),
  };
}

export function combineSplitLabelQuery(
  query: string,
  ids: readonly string[],
  join: "and" | "or",
) {
  if (!ids.length) return query;
  const labels = `(${ids.map((id) => `splitlabel:${id}`).join(" OR ")})`;
  return query.trim()
    ? `(${query.trim()}) ${join.toUpperCase()} ${labels}`
    : labels;
}

function SplitLabelsHeading() {
  const t = useT();
  return (
    <span className="flex items-center gap-1.5" data-split-auto-labels-heading>
      <IconLabel aria-hidden="true" className="size-4" />
      {t("mail.workspace.splitEditor.autoLabels")}
    </span>
  );
}

const UNDERLINE_FIELD =
  "rounded-none border-0 border-b border-border bg-transparent px-0 shadow-none focus-visible:border-foreground focus-visible:ring-0";

// Labels on the account its controls are present but disabled.
function UnavailableAutoLabels() {
  const t = useT();
  return (
    <div className="grid gap-2 text-sm" data-split-auto-labels-unavailable>
      <SplitLabelsHeading />
      <div className="flex items-center gap-2">
        <select
          aria-label={t(
            "mail.workspace.splitEditor.combineAutoLabelsWithQuery",
          )}
          className="rounded-md border border-border bg-background px-2 py-1 text-foreground"
          disabled
          value="or"
        >
          <option value="or">OR</option>
          <option value="and">AND</option>
        </select>
        <Button
          className="min-w-0 flex-1 justify-start truncate font-normal"
          disabled
          type="button"
          variant="outline"
        >
          {t("mail.workspace.splitEditor.selectAutoLabelsPlaceholder")}
        </Button>
      </div>
    </div>
  );
}

function AutoLabelPicker({
  configuration,
  value,
  onChange,
}: {
  configuration: MailSplitConfiguration;
  value: string;
  onChange: (query: string, pickedName?: string) => void;
}) {
  const t = useT();
  const labels = useActionQuery(
    "get-mail-auto-label-settings",
    { accountEmail: configuration.accountEmail },
    {
      enabled: Boolean(configuration.accountEmail),
      queryKeyScope: ["mail-auto-label-settings", configuration.accountEmail],
    },
  );
  const settings = labels.data as MailAutoLabelSettings | undefined;
  const parsed = splitSplitLabelQuery(value);
  const joinRef = useRef<"and" | "or">(parsed?.join ?? "or");
  const retryingRef = useRef(false);
  useEffect(() => {
    if (parsed?.query && parsed.ids.length) joinRef.current = parsed.join;
  }, [parsed?.query, parsed?.join, parsed?.ids.length]);
  if (labels.isPending)
    return (
      <div role="status" className="grid gap-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-full" />
        <span className="sr-only">
          {t("mail.workspace.splitEditor.loadingAutoLabels")}
        </span>
      </div>
    );
  if (
    (labels.isError && !settings) ||
    settings?.accountEmail.toLowerCase() !==
      configuration.accountEmail.toLowerCase()
  )
    return (
      <div
        role={labels.isError && !settings ? "alert" : "status"}
        className="flex items-center gap-2 text-xs text-muted-foreground"
      >
        <span>
          {actionErrorMessage(labels.error) ||
            t("mail.workspace.splitEditor.autoLabelsUnavailable")}
        </span>
        {labels.isError && !settings && labels.refetch ? (
          <button
            type="button"
            disabled={Boolean(labels.isFetching)}
            className="text-primary underline disabled:opacity-50"
            onClick={() => {
              if (retryingRef.current || labels.isFetching) return;
              retryingRef.current = true;
              void Promise.resolve(labels.refetch?.()).finally(() => {
                retryingRef.current = false;
              });
            }}
          >
            {t("mail.inbox.tryAgain")}
          </button>
        ) : null}
      </div>
    );
  if (!settings.canUseAutoLabels)
    return (
      <p role="status" className="text-xs text-muted-foreground">
        {t("mail.workspace.splitEditor.autoLabelsUnavailableForAccount")}
      </p>
    );
  if (!parsed)
    return (
      <p role="status" className="text-xs text-muted-foreground">
        {t("mail.workspace.splitEditor.editAutoLabelQueryDirectly")}
      </p>
    );
  const available = settings.labels.filter(
    (label) =>
      label.id &&
      label.providerId &&
      configuration.autoLabels?.some(
        (mapping) =>
          mapping.id === label.id && mapping.providerId === label.providerId,
      ),
  );
  if (!available.length)
    return (
      <div className="grid gap-2 text-sm">
        <SplitLabelsHeading />
        <p className="text-xs text-muted-foreground">
          {t("mail.workspace.splitEditor.noAutoLabelsAvailable")}
        </p>
      </div>
    );
  const selectedNames = available
    .filter((label) => parsed.ids.includes(label.id!))
    .map((label) => label.name);
  return (
    <div className="grid gap-2 text-sm">
      <SplitLabelsHeading />
      <div className="flex items-center gap-2">
        <select
          aria-label={t(
            "mail.workspace.splitEditor.combineAutoLabelsWithQuery",
          )}
          className="rounded-md border border-border bg-background px-2 py-1 text-foreground"
          value={parsed.join}
          onChange={(event) => {
            const join = event.target.value === "and" ? "and" : "or";
            joinRef.current = join;
            onChange(combineSplitLabelQuery(parsed.query, parsed.ids, join));
          }}
        >
          <option value="or">OR</option>
          <option value="and">AND</option>
        </select>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              className="min-w-0 flex-1 justify-start truncate font-normal"
              type="button"
              variant="outline"
            >
              {selectedNames.length
                ? selectedNames.join(" OR ")
                : t("mail.workspace.splitEditor.selectAutoLabelsPlaceholder")}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {available.map((label) => (
              <DropdownMenuCheckboxItem
                checked={parsed.ids.includes(label.id!)}
                key={label.id}
                onCheckedChange={(checked) => {
                  const ids =
                    checked === true
                      ? [...parsed.ids, label.id!]
                      : parsed.ids.filter((id) => id !== label.id);
                  onChange(
                    combineSplitLabelQuery(parsed.query, ids, joinRef.current),
                    checked === true ? label.name : undefined,
                  );
                }}
                onSelect={(event) => event.preventDefault()}
              >
                {label.name}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

function readSavedSettings(value: unknown): MailSplitSettings | null {
  if (!value || typeof value !== "object") return null;
  const outer = value as { settings?: unknown };
  const candidate = outer.settings ?? value;
  if (!candidate || typeof candidate !== "object") return null;
  const settings = candidate as Partial<MailSplitSettings>;
  return typeof settings.revision === "number" &&
    Array.isArray(settings.splits) &&
    Array.isArray(settings.order)
    ? (candidate as MailSplitSettings)
    : null;
}

export function MailSplitSettingsEditor({
  configuration,
  items,
  initialSplitId,
  allowOnboardingSuggestions = true,
  onSave,
  onDirtyChange,
  onSavingChange,
}: MailSplitSettingsEditorProps) {
  const t = useT();
  const { formatNumber } = useFormatters();
  const [draft, setDraft] = useState(configuration.settings);
  const dirtyRef = useRef(false);
  const baselineRef = useRef(configuration.settings);
  const accountRef = useRef(configuration.accountEmail);
  const accountEmailRef = useRef(configuration.accountEmail);
  accountEmailRef.current = configuration.accountEmail;
  const initialSuggestionsRef = useRef<Set<string> | null>(null);
  const [selectedSuggestionIds, setSelectedSuggestionIds] =
    useState<Set<string> | null>(null);
  const { openLibrary, onSaveComplete } = useContext(
    MailSplitSettingsIntentContext,
  );
  const [newSplitOpen, setNewSplitOpen] = useState(openLibrary);
  // step, reached by picking a preset or Build Your Own, and Back returns here.
  const mountedRef = useRef(false);
  const [newSplitStep, setNewSplitStep] = useState<"library" | "form">(
    "library",
  );
  const [librarySearch, setLibrarySearch] = useState("");
  const [librarySearchOpen, setLibrarySearchOpen] = useState(false);
  const [libraryCategory, setLibraryCategory] = useState<
    "all" | MailSplitPresetCategory
  >("all");
  const [libraryRole, setLibraryRole] = useState<MailSplitPresetRole | null>(
    null,
  );
  const [newPreset, setNewPreset] = useState<MailSplitPreset>();
  const [splitTab, setSplitTab] = useState<"active" | "inactive">("active");
  const [hideEmptyOpen, setHideEmptyOpen] = useState(false);
  const [editingSplitId, setEditingSplitId] = useState<string | null>(
    initialSplitId ?? null,
  );
  const [suggestionChanged, setSuggestionChanged] = useState(false);
  const [newName, setNewName] = useState("");
  const [newQuery, setNewQuery] = useState("");
  const [newNameError, setNewNameError] = useState(false);
  const [newQueryError, setNewQueryError] = useState(false);
  const [newQueryErrorReason, setNewQueryErrorReason] =
    useState<SplitQueryValidationReason | null>(null);
  const [newQueryTextOnlyError, setNewQueryTextOnlyError] = useState(false);
  const [newQueryConflict, setNewQueryConflict] = useState(false);
  const [newLeaveInImportantOther, setNewLeaveInImportantOther] =
    useState(false);
  const [newHideWhenEmpty, setNewHideWhenEmpty] = useState(false);
  const [showValidationErrors, setShowValidationErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const addSplitButtonRef = useRef<HTMLButtonElement>(null);
  const [saveStatus, setSaveStatus] = useState<
    "idle" | "saved" | "error" | "conflict"
  >("idle");
  const [saveErrorText, setSaveErrorText] = useState("");
  const [oversizedSplitAlert, setOversizedSplitAlert] = useState(false);
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);
  const [deletedSplit, setDeletedSplit] = useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [dialogContainer, setDialogContainer] = useState<HTMLElement | null>(
    null,
  );

  // Inside another dialog, whose transform makes it the containing block for
  // fixed children, a nested dialog is clipped by it and its overlay covers the
  // controls; portal to the body there instead.
  const attachDialogContainer = useCallback((node: HTMLDivElement | null) => {
    if (node)
      setDialogContainer(
        node.closest('[role="dialog"]') ? document.body : node,
      );
  }, []);

  useEffect(() => {
    if (accountRef.current === configuration.accountEmail && dirtyRef.current)
      return;
    if (accountRef.current !== configuration.accountEmail)
      setDeletedSplit(null);
    accountRef.current = configuration.accountEmail;
    dirtyRef.current = false;
    baselineRef.current = configuration.settings;
    setDraft(configuration.settings);
    initialSuggestionsRef.current = null;
    setSelectedSuggestionIds(null);
    setSuggestionChanged(false);
    // The first run is the mount: keep the library the header's Add Split asked for.
    setNewSplitOpen(mountedRef.current ? false : openLibrary);
    mountedRef.current = true;
    setNewSplitStep("library");
    setNewPreset(undefined);
    setSplitTab("active");
    setEditingSplitId(initialSplitId ?? null);
    setNewName("");
    setNewQuery("");
    setNewLeaveInImportantOther(false);
    setNewHideWhenEmpty(false);
    setNewNameError(false);
    setNewQueryError(false);
    setNewQueryErrorReason(null);
    setNewQueryTextOnlyError(false);
    setNewQueryConflict(false);
    setShowValidationErrors(false);
    setSaveStatus("idle");
    setDiscardConfirmOpen(false);
  }, [configuration.accountEmail, configuration.settings.revision]);

  useEffect(() => {
    const dirty =
      JSON.stringify(draft) !== JSON.stringify(baselineRef.current) ||
      Boolean(newName.trim() || newQuery.trim()) ||
      suggestionChanged;
    dirtyRef.current = dirty || newSplitOpen;
    onDirtyChange?.(dirty);
  }, [
    draft,
    configuration.settings,
    newName,
    newQuery,
    suggestionChanged,
    newSplitOpen,
    splitTab,
    editingSplitId,
    onDirtyChange,
  ]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  const suggestions = useMemo(
    () => rankLocalMailSplitSuggestions(configuration, items),
    [configuration, items],
  );
  const orderedSplits = draft.order.flatMap((id) => {
    const split = draft.splits.find(
      (entry) =>
        entry.externalId === id &&
        entry.type !== "inbox" &&
        (!draft.unifiedInbox ||
          (entry.type !== "important" && entry.type !== "other")),
    );
    return split ? [split] : [];
  });
  const visibleSplits =
    draft.unifiedInbox && splitTab === "active"
      ? visibleSplitOrder(draft).flatMap((id) => {
          const split = draft.splits.find((entry) => entry.externalId === id);
          return split ? [split] : [];
        })
      : orderedSplits.filter(
          (split) => (splitTab === "inactive") === split.isDisabled,
        );
  const customSplits = draft.order.flatMap((id) => {
    const split = draft.splits.find(
      (entry) => entry.externalId === id && entry.type === "custom",
    );
    return split ? [split] : [];
  });
  const activeCount = draft.splits.filter(
    (split) =>
      (split.type === "custom" || split.type === "reminders") &&
      !split.isDisabled,
  ).length;
  useEffect(() => {
    if (suggestions.length === 0 || selectedSuggestionIds !== null) return;
    const initial = new Set(
      suggestions
        .slice(0, Math.max(0, 3 - activeCount))
        .map((item) => item.label.id),
    );
    initialSuggestionsRef.current = initial;
    setSelectedSuggestionIds(initial);
  }, [suggestions, activeCount, selectedSuggestionIds]);
  const onboardingSuggestionsEnabled =
    allowOnboardingSuggestions && !draft.onboardingComplete;
  const selectedSuggestions = !onboardingSuggestionsEnabled
    ? new Set<string>()
    : (selectedSuggestionIds ??
      new Set(
        suggestions
          .slice(0, Math.max(0, 3 - activeCount))
          .map((item) => item.label.id),
      ));
  const usedSlots = activeCount + selectedSuggestions.size;
  // Shared by the row switch and the dialog's Turn On control so the modal
  // cannot enable a split past the 3-slot budget or one with no usable
  // definition / Auto Label.
  const canEnableSplit = (split: MailSplitDefinition) =>
    usedSlots < 3 && isUndefinedMailSplit(split, configuration) !== true;
  const enableBlockedReason = (split: MailSplitDefinition): string | null => {
    if (!split.isDisabled) return null;
    if (usedSlots >= 3)
      return t("mail.workspace.splitEditor.activeLimitReason");
    if (isUndefinedMailSplit(split, configuration) === true)
      return t("mail.workspace.splitEditor.missingDefinitionReason");
    return null;
  };
  const baselineByExternalId = new Map(
    baselineRef.current.splits.map((split) => [split.externalId, split]),
  );
  const invalidSplitNames = new Set(
    customSplits
      .filter(
        (split) =>
          baselineByExternalId.get(split.externalId)?.name !== split.name &&
          !validName(
            split.name,
            draft.splits,
            split.externalId,
            split.templateId,
          ),
      )
      .map((split) => split.externalId),
  );
  const invalidSplitQueries = new Set(
    customSplits
      .filter((split) => {
        const baselineSplit = baselineByExternalId.get(split.externalId);
        if (
          baselineSplit &&
          baselineSplit.query === split.query &&
          baselineSplit.isDisabled === split.isDisabled
        )
          return false;
        return (
          (split.query.trim() || !split.isDisabled) && !validQuery(split.query)
        );
      })
      .map((split) => split.externalId),
  );
  const equivalentSplitIds = new Set(
    customSplits
      .filter((split) => {
        const baselineSplit = baselineByExternalId.get(split.externalId);
        if (
          baselineSplit &&
          normalizeSplitQuery(baselineSplit.query) ===
            normalizeSplitQuery(split.query)
        ) {
          // A query that was already saved unchanged is legacy data, not a new
          // conflict, so it must not block an unrelated settings save. This
          // mirrors the server's exemption in updateMailSplitSettings.
          return false;
        }
        return Boolean(
          findEquivalentSplitQuery(split.query, draft.splits, split.externalId),
        );
      })
      .map((split) => split.externalId),
  );

  // Splits open in one modal rather than rendering each split's form inline. `editorMode` drives
  // that single modal: "new" while creating, "edit" while editing an existing split.
  // not a split of its own).
  const hideEmptyChoices = draft.splits
    .filter(
      (split) =>
        !split.isDisabled &&
        split.type !== "inbox" &&
        split.type !== "important",
    )
    .map((split) => ({ split, rank: draft.order.indexOf(split.externalId) }))
    .sort(
      (a, b) =>
        (a.rank < 0 ? Infinity : a.rank) - (b.rank < 0 ? Infinity : b.rank),
    )
    .map(({ split }) => split);
  const allHideEmpty =
    hideEmptyChoices.length > 0 &&
    hideEmptyChoices.every((split) => split.hideWhenEmpty);
  const libraryPresets = filterMailSplitPresetsBy(MAIL_SPLIT_PRESETS, {
    search: librarySearch,
    category: libraryCategory,
    role: libraryRole,
  });
  const editingSplit = editingSplitId
    ? (draft.splits.find(
        (split) =>
          split.externalId === editingSplitId && split.type === "custom",
      ) ?? null)
    : null;
  const splitToDelete = editingSplit
    ? (baselineByExternalId.get(editingSplit.externalId) ?? editingSplit)
    : null;
  const editorMode: "new" | "edit" | null = newSplitOpen
    ? "new"
    : editingSplit
      ? "edit"
      : null;
  const editorHasUnsavedChanges = (() => {
    if (newSplitOpen) return Boolean(newName.trim() || newQuery.trim());
    if (!editingSplit) return false;
    const baselineSplit = baselineByExternalId.get(editingSplit.externalId);
    if (!baselineSplit) return true;
    return (
      editingSplit.name !== baselineSplit.name ||
      editingSplit.query !== baselineSplit.query ||
      editingSplit.leaveThreadsInImportantOther !==
        baselineSplit.leaveThreadsInImportantOther ||
      editingSplit.hideWhenEmpty !== baselineSplit.hideWhenEmpty
    );
  })();
  const closeSplitEditor = () => {
    setNewSplitOpen(false);
    setNewSplitStep("library");
    setLibrarySearch("");
    setLibrarySearchOpen(false);
    setLibraryCategory("all");
    setLibraryRole(null);
    setNewPreset(undefined);
    setEditingSplitId(null);
    setNewName("");
    setNewQuery("");
    setNewLeaveInImportantOther(false);
    setNewHideWhenEmpty(false);
    setNewNameError(false);
    setNewQueryError(false);
    setNewQueryErrorReason(null);
    setNewQueryTextOnlyError(false);
    setNewQueryConflict(false);
    setDiscardConfirmOpen(false);
    setDeleteConfirmOpen(false);
  };
  const openNewSplit = () => {
    setEditingSplitId(null);
    setNewSplitStep("library");
    setLibrarySearch("");
    setLibrarySearchOpen(false);
    setLibraryCategory("all");
    setLibraryRole(null);
    setNewSplitOpen(true);
  };
  const startNewSplit = (preset?: MailSplitPreset) => {
    setNewName(preset?.name ?? "");
    setNewQuery(preset?.query ?? "");
    setNewPreset(preset);
    setNewNameError(false);
    setNewQueryError(false);
    setNewQueryErrorReason(null);
    setNewQueryTextOnlyError(false);
    setNewQueryConflict(false);
    setNewSplitStep("form");
  };
  const backToLibrary = () => {
    if (saving) return;
    setNewName("");
    setNewQuery("");
    setNewPreset(undefined);
    setNewLeaveInImportantOther(false);
    setNewHideWhenEmpty(false);
    setNewNameError(false);
    setNewQueryError(false);
    setNewQueryErrorReason(null);
    setNewQueryTextOnlyError(false);
    setNewQueryConflict(false);
    setNewSplitStep("library");
  };
  const requestCloseSplitEditor = () => {
    if (saving) return;
    if (editorHasUnsavedChanges) {
      setDiscardConfirmOpen(true);
      return;
    }
    closeSplitEditor();
  };
  const discardSplitEditor = () => {
    if (editingSplitId) {
      const baselineSplit = baselineByExternalId.get(editingSplitId);
      setDraft((current) => ({
        ...current,
        splits: baselineSplit
          ? current.splits.map((split) =>
              split.externalId === editingSplitId ? baselineSplit : split,
            )
          : current.splits.filter(
              (split) => split.externalId !== editingSplitId,
            ),
        order: baselineSplit
          ? current.order
          : current.order.filter((id) => id !== editingSplitId),
      }));
      setSaveStatus("idle");
    }
    closeSplitEditor();
  };
  const deleteSplitInbox = () => {
    if (!splitToDelete) return;
    const externalId = splitToDelete.externalId;
    const next = {
      ...draft,
      splits: draft.splits.filter((entry) => entry.externalId !== externalId),
      order: draft.order.filter((id) => id !== externalId),
    };
    setDeleteConfirmOpen(false);
    void save(next).then((saved) => {
      if (!saved) return;
      closeSplitEditor();
      setSaveStatus("idle");
      setDeletedSplit(splitToDelete.name);
    });
  };

  const updateSplit = (
    externalId: string,
    update: (split: MailSplitDefinition) => MailSplitDefinition,
  ) => {
    setDraft((current) => ({
      ...current,
      splits: current.splits.map((split) =>
        split.externalId === externalId ? update(split) : split,
      ),
    }));
    setSaveStatus("idle");
  };

  const commitSplitEnabled = (externalId: string, enabled: boolean) => {
    const next = {
      ...draft,
      splits: draft.splits.map((split) =>
        split.externalId === externalId
          ? { ...split, isDisabled: !enabled }
          : split,
      ),
    };
    return save(next);
  };

  const [draggedSplitId, setDraggedSplitId] = useState<string | null>(null);
  // Moves a split `offset` places within the visible list; Unified Inbox's
  // active tab reorders through the visible order instead of the raw one.
  const moveSplit = (split: MailSplitDefinition, offset: number) => {
    const index = visibleSplits.findIndex(
      (entry) => entry.externalId === split.externalId,
    );
    const target = visibleSplits[index + offset];
    if (index < 0 || !target) return;
    if (savingRef.current) return;
    let order: string[];
    if (draft.unifiedInbox && splitTab === "active") {
      const nextVisible = visibleSplits.map((entry) => entry.externalId);
      nextVisible.splice(index, 1);
      nextVisible.splice(index + offset, 0, split.externalId);
      order = reorderVisibleSplits(draft, nextVisible);
    } else {
      order = [...draft.order];
      const from = order.indexOf(split.externalId);
      const to = order.indexOf(target.externalId);
      if (from < 0 || to < 0) return;
      order.splice(from, 1);
      order.splice(to, 0, split.externalId);
    }
    const moveAccount = configuration.accountEmail;
    const next = { ...draft, order };
    setDraft(next);
    void save(next).then((saved) => {
      if (!saved && accountEmailRef.current === moveAccount) setDraft(draft);
    });
  };

  const addCustomSplit = () => {
    const name = newName.trim();
    const query = newQuery.trim();
    const hasNameError = !validName(
      name,
      draft.splits,
      undefined,
      newPreset?.id,
    );
    const queryErrorReason = splitQueryErrorReason(query);
    const hasQueryError =
      !query || query.length > 7800 || queryErrorReason !== null;
    const hasTextOnlySearchError =
      !hasQueryError && Boolean(bareTextSearch(query));
    const hasQueryConflict = Boolean(
      !hasQueryError && findEquivalentSplitQuery(query, draft.splits),
    );
    setNewNameError(hasNameError);
    setNewQueryError(hasQueryError);
    setNewQueryErrorReason(queryErrorReason);
    setNewQueryTextOnlyError(hasTextOnlySearchError);
    setNewQueryConflict(hasQueryConflict);
    if (
      hasNameError ||
      hasQueryError ||
      hasTextOnlySearchError ||
      hasQueryConflict
    )
      return;

    const split = newSplitDefinition(name, query, draft.splits, {
      isDisabled: usedSlots >= 3,
      leaveThreadsInImportantOther: newLeaveInImportantOther,
      hideWhenEmpty: newHideWhenEmpty,
      ...(newPreset ? { templateId: newPreset.id } : {}),
      calendarClassification: newPreset?.calendarClassification === true,
    });
    const next = {
      ...draft,
      splits: [...draft.splits, split],
      order: [...draft.order, split.externalId],
    };
    const addAccount = configuration.accountEmail;
    void save(next).then((saved) => {
      if (!saved || accountEmailRef.current !== addAccount) return;
      setNewName("");
      setNewQuery("");
      setNewLeaveInImportantOther(false);
      setNewHideWhenEmpty(false);
      setNewNameError(false);
      setNewQueryError(false);
      setNewQueryErrorReason(null);
      setNewQueryTextOnlyError(false);
      setNewQueryConflict(false);
      setNewPreset(undefined);
      setNewSplitOpen(false);
      setNewSplitStep("library");
      setEditingSplitId(null);
      setSplitTab(split.isDisabled ? "inactive" : "active");
    });
  };

  const save = async (
    nextDraft: MailSplitSettings = draft,
  ): Promise<boolean> => {
    setShowValidationErrors(true);
    const invalid = nextDraft.splits.find(
      (split) =>
        invalidSplitNames.has(split.externalId) ||
        invalidSplitQueries.has(split.externalId) ||
        equivalentSplitIds.has(split.externalId),
    );
    if (invalid) {
      setEditingSplitId(invalid.externalId);
      setSplitTab(invalid.isDisabled ? "inactive" : "active");
      return false;
    }
    if (savingRef.current) return false;
    const settings = !onboardingSuggestionsEnabled
      ? nextDraft
      : addMailSplitOnboardingSuggestions(
          nextDraft,
          suggestions,
          selectedSuggestionIds ??
            new Set(
              suggestions.slice(0, 3).map((suggestion) => suggestion.label.id),
            ),
        );
    if (
      mailSplitSaveExceedsBudget(
        baselineRef.current?.splits ?? [],
        settings.splits,
        {
          labels: configuration.labels,
          autoLabels: configuration.autoLabels,
          mine: [configuration.accountEmail],
        },
      )
    ) {
      setOversizedSplitAlert(true);
      return false;
    }
    const saveAccount = configuration.accountEmail;
    savingRef.current = true;
    setSaving(true);
    onSavingChange?.(true);
    setSaveStatus("idle");
    setSaveErrorText("");
    try {
      const result = await onSave(settings);
      if (accountEmailRef.current !== saveAccount) return false;
      const savedSettings = readSavedSettings(result) ?? {
        ...settings,
        revision: settings.revision + 1,
      };
      baselineRef.current = savedSettings;
      setDraft(savedSettings);
      dirtyRef.current = false;
      setSuggestionChanged(false);
      setSaveStatus("saved");
      return true;
    } catch (error) {
      if (accountEmailRef.current !== saveAccount) return false;
      setSaveErrorText(
        actionErrorCode(error) ? actionErrorMessage(error) || "" : "",
      );
      setSaveStatus(
        actionErrorCode(error) === "mail_split_settings_stale"
          ? "conflict"
          : "error",
      );
      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
      onSavingChange?.(false);
    }
  };

  return (
    <section
      aria-label={t("mail.workspace.paletteSplitInboxSettings")}
      aria-busy={saving}
      onClickCapture={() => {
        dirtyRef.current = true;
      }}
      onInputCapture={() => {
        dirtyRef.current = true;
      }}
      className="min-w-0 space-y-5"
    >
      <section
        aria-labelledby="mail-split-custom-title"
        inert={saving}
        className="min-w-0 space-y-3"
      >
        <h2 className="sr-only" hidden id="mail-split-custom-title">
          {t("mail.workspace.paletteSplitInboxSettings")}
        </h2>
        <div className="mail-split-intro-row flex items-start justify-between gap-5 mb-[17px] text-[18px] sm:-me-[13px] sm:justify-start">
          <div className="mail-split-intro mt-[3px] text-[12px] leading-5 text-foreground sm:w-[339px] sm:shrink-0">
            {t("mail.workspace.splitEditor.intro")}
          </div>
          {!newSplitOpen ? (
            <Button
              className="mail-split-add mt-1 h-8 w-[140px] shrink-0 rounded-[8px] px-3 pb-1 pt-2 text-[14px] font-normal normal-case"
              onClick={openNewSplit}
              ref={addSplitButtonRef}
              type="button"
            >
              {t("mail.workspace.splitEditor.addCustomSplit")}
            </Button>
          ) : null}
        </div>
        <Dialog open={hideEmptyOpen} onOpenChange={setHideEmptyOpen}>
          <DialogContent className="mail-split-subdialog font-[family-name:var(--ui-font-primary)] max-w-sm">
            <DialogTitle className="text-sm font-medium">
              {t("mail.workspace.splitEditor.hideEmptyAction")}
            </DialogTitle>
            {hideEmptyChoices.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("mail.workspace.splitEditor.hideEmptyNone")}
              </p>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm text-muted-foreground">
                    {t("mail.workspace.splitEditor.hideEmptySubheader")}
                  </p>
                  <button
                    className="shrink-0 border-0 bg-transparent p-0 text-xs text-primary underline-offset-4 hover:underline"
                    data-split-hide-empty-select-all
                    onClick={() => {
                      const ids = new Set(
                        hideEmptyChoices.map((split) => split.externalId),
                      );
                      setDraft((current) => ({
                        ...current,
                        splits: current.splits.map((split) =>
                          ids.has(split.externalId)
                            ? { ...split, hideWhenEmpty: !allHideEmpty }
                            : split,
                        ),
                      }));
                      setSaveStatus("idle");
                    }}
                    type="button"
                  >
                    {allHideEmpty
                      ? t("mail.workspace.splitEditor.unselectAll")
                      : t("mail.workspace.splitEditor.selectAll")}
                  </button>
                </div>
                <div className="grid gap-2">
                  {hideEmptyChoices.map((split) => (
                    <label
                      className="flex items-center justify-between gap-3 text-sm"
                      key={split.externalId}
                    >
                      <span className="min-w-0 truncate">
                        {localizedSplitName(split, t)}
                      </span>
                      <input
                        aria-label={`${t("mail.workspace.splitEditor.hideWhenEmptyDetailed")}: ${localizedSplitName(split, t)}`}
                        checked={split.hideWhenEmpty}
                        className="size-4 accent-current"
                        data-split-hide-empty-toggle={split.externalId}
                        onChange={(event) => {
                          updateSplit(split.externalId, (current) => ({
                            ...current,
                            hideWhenEmpty: event.target.checked === true,
                          }));
                        }}
                        type="checkbox"
                      />
                    </label>
                  ))}
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
        <div className="mail-split-tab-row flex min-w-0 flex-wrap items-end justify-between gap-3 border-b border-border pb-[3px] text-[18px]">
          <div
            role="tablist"
            aria-label={t("mail.workspace.splitEditor.statusTablist")}
            className="flex gap-4"
          >
            {(["active", "inactive"] as const).map((tab) => (
              <button
                key={tab}
                id={`mail-split-tab-${tab}`}
                aria-controls="mail-split-tabpanel"
                type="button"
                role="tab"
                aria-selected={splitTab === tab}
                tabIndex={splitTab === tab ? 0 : -1}
                className="border-b-2 border-transparent px-1 pb-1 pt-[5px] text-[12px] leading-[15px] md:pt-0.5 text-muted-foreground aria-selected:border-foreground aria-selected:text-foreground"
                onKeyDown={(event) => {
                  if (
                    !["ArrowLeft", "ArrowRight", "Home", "End"].includes(
                      event.key,
                    )
                  )
                    return;
                  event.preventDefault();
                  const next =
                    event.key === "Home"
                      ? "active"
                      : event.key === "End"
                        ? "inactive"
                        : tab === "active"
                          ? "inactive"
                          : "active";
                  setSplitTab(next);
                  setEditingSplitId(null);
                  const tabs =
                    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                      '[role="tab"]',
                    );
                  tabs?.[next === "active" ? 0 : 1]?.focus();
                }}
                onClick={() => {
                  setSplitTab(tab);
                  setEditingSplitId(null);
                }}
              >
                {tab === "active"
                  ? t("mail.workspace.splitEditor.activeTab")
                  : t("mail.workspace.splitEditor.inactiveTab")}
              </button>
            ))}
          </div>
          <button
            className="mail-split-hide-empty-action mb-[5px] text-[12px] leading-4 text-[color:var(--mail-settings-link-foreground)] underline-offset-4 hover:underline dark:text-sky-400"
            data-split-hide-empty
            onClick={() => setHideEmptyOpen(true)}
            type="button"
          >
            {t("mail.workspace.splitEditor.hideEmptyAction")}
          </button>
        </div>
        <div
          id="mail-split-tabpanel"
          role="tabpanel"
          aria-labelledby={`mail-split-tab-${splitTab}`}
          tabIndex={0}
        >
          {visibleSplits.length === 0 && (
            <p className="py-3 text-sm text-muted-foreground">
              {splitTab === "active"
                ? t("mail.workspace.splitEditor.emptyActive")
                : t("mail.workspace.splitEditor.emptyInactive")}
            </p>
          )}
          <ol
            className="grid min-w-0 max-h-[168px] grid-cols-[minmax(0,1fr)] overflow-y-auto pb-[7px] pt-[5px]"
            aria-label={t("mail.workspace.splitEditor.orderList")}
          >
            {visibleSplits.map((split, index) => (
              <li
                className="group/split-row flex min-h-[52px] min-w-0 items-center justify-between gap-2 py-1 text-sm"
                data-split-row={split.externalId}
                key={split.externalId}
              >
                <div className="min-w-0 flex-1 text-[18px]">
                  <p className="m-0 block w-fit max-w-full truncate text-[12px] font-semibold leading-5 text-[color:var(--mail-original-base-ink)]">
                    {localizedSplitName(split, t)}
                  </p>
                  {split.type === "custom" ? (
                    <div className="block truncate text-[12px] leading-5 text-muted-foreground">
                      {split.calendarClassification === true
                        ? "Never miss an invitation again"
                        : isUndefinedMailSplit(split, configuration)
                          ? "This split needs a definition or an available Auto Label."
                          : split.query || "No query"}
                    </div>
                  ) : split.type === "important" || split.type === "other" ? (
                    <div className="block truncate text-[12px] leading-5 text-muted-foreground">
                      {split.type === "important"
                        ? "Direct, personal, and high priority messages"
                        : "Keep marketing email, social notifications, and automated updates in this split."}
                    </div>
                  ) : null}
                </div>
                <span className="flex items-center gap-1">
                  <button
                    aria-label={`${t("mail.workspace.splitEditor.reorder")}: ${localizedSplitName(split, t)}`}
                    className="mail-split-drag-handle flex size-7 cursor-grab touch-none select-none items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    data-split-drag-handle={split.externalId}
                    disabled={saving}
                    onPointerCancel={() => setDraggedSplitId(null)}
                    onLostPointerCapture={() => setDraggedSplitId(null)}
                    onPointerDown={(event) => {
                      if (event.button !== 0 || saving) return;
                      event.preventDefault();
                      setDraggedSplitId(split.externalId);
                      try {
                        event.currentTarget.setPointerCapture(event.pointerId);
                      } catch {
                        return;
                      }
                    }}
                    onPointerUp={(event) => {
                      if (draggedSplitId !== split.externalId) return;
                      setDraggedSplitId(null);
                      const rows = [
                        ...(event.currentTarget
                          .closest("ol")
                          ?.querySelectorAll<HTMLElement>("[data-split-row]") ??
                          []),
                      ];
                      const target = rows.findIndex((row) => {
                        const box = row.getBoundingClientRect();
                        return (
                          event.clientY >= box.top && event.clientY < box.bottom
                        );
                      });
                      const firstBox = rows.at(0)?.getBoundingClientRect();
                      const lastBox = rows.at(-1)?.getBoundingClientRect();
                      const targetIndex =
                        target >= 0
                          ? target
                          : lastBox && event.clientY >= lastBox.bottom
                            ? rows.length - 1
                            : firstBox && event.clientY < firstBox.top
                              ? 0
                              : -1;
                      if (targetIndex < 0 || targetIndex === index) return;
                      moveSplit(split, targetIndex - index);
                    }}
                    onKeyDown={(event) => {
                      if (event.key !== "ArrowUp" && event.key !== "ArrowDown")
                        return;
                      event.preventDefault();
                      moveSplit(split, event.key === "ArrowUp" ? -1 : 1);
                    }}
                    type="button"
                  >
                    <IconGripVertical aria-hidden="true" className="size-4" />
                  </button>
                  {split.type === "custom" && (
                    <>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="opacity-0 transition-opacity focus-visible:opacity-100 group-focus-within/split-row:opacity-100 group-hover/split-row:opacity-100"
                        aria-expanded={editingSplitId === split.externalId}
                        aria-controls={`split-details-${split.externalId}`}
                        onClick={() =>
                          setEditingSplitId((current) =>
                            current === split.externalId
                              ? null
                              : split.externalId,
                          )
                        }
                      >
                        Edit
                        <span className="sr-only">
                          {" "}
                          {localizedSplitName(split, t)}
                        </span>
                      </Button>
                      <span
                        className="opacity-0 transition-opacity focus-within:opacity-100 group-focus-within/split-row:opacity-100 group-hover/split-row:opacity-100"
                        data-testid={`split-enable-wrapper-${split.externalId}`}
                        title={enableBlockedReason(split) ?? undefined}
                      >
                        <Switch
                          aria-label={`${t("mail.workspace.splitEditor.enabled")}: ${localizedSplitName(split, t)}`}
                          aria-describedby={
                            enableBlockedReason(split)
                              ? `split-enable-reason-${split.externalId}`
                              : undefined
                          }
                          checked={!split.isDisabled}
                          disabled={
                            saving ||
                            (split.isDisabled && !canEnableSplit(split))
                          }
                          onCheckedChange={(enabled) =>
                            void commitSplitEnabled(split.externalId, enabled)
                          }
                        />
                        {enableBlockedReason(split) ? (
                          <span
                            id={`split-enable-reason-${split.externalId}`}
                            className="sr-only"
                          >
                            {enableBlockedReason(split)}
                          </span>
                        ) : null}
                      </span>
                    </>
                  )}
                  {split.type === "reminders" && (
                    <Switch
                      aria-label={`${t("mail.workspace.splitEditor.enabled")}: ${localizedSplitName(split, t)}`}
                      checked={!split.isDisabled}
                      disabled={saving || (split.isDisabled && usedSlots >= 3)}
                      onCheckedChange={(enabled) =>
                        void commitSplitEnabled(split.externalId, enabled)
                      }
                    />
                  )}
                </span>
              </li>
            ))}
          </ol>
        </div>
        <hr className="mb-4 border-border" />
        <p className="mail-split-footer-text text-[12px] leading-5 text-[color:var(--mail-original-base-ink,hsl(var(--foreground)))] sm:whitespace-nowrap">
          <a
            className="text-[color:var(--mail-settings-link-foreground)] underline-offset-4 hover:underline dark:text-sky-400"
            href="https://www.agent-native.com"
            rel="noreferrer"
            target="_blank"
          >
            {t("mail.workspace.splitEditor.learnMore")}
          </a>{" "}
          {t("mail.workspace.splitEditor.learnMoreRest")}
        </p>
        {editorMode === "new" && newSplitStep === "library" ? (
          <Dialog
            onOpenChange={(open) => {
              if (!open && !savingRef.current) closeSplitEditor();
            }}
            open
          >
            <DialogContent
              aria-label={t("mail.workspace.splitEditor.libraryTitle")}
              className="mail-split-library grid max-h-[min(86vh,640px)] w-[calc(100vw-2rem)] max-w-[760px] gap-4 overflow-y-auto"
              container={dialogContainer ?? undefined}
              hideClose
              inert={saving}
              onCloseAutoFocus={(event) => {
                const button = addSplitButtonRef.current;
                if (!button) return;
                event.preventDefault();
                button.focus();
              }}
            >
              <div className="flex items-center gap-2">
                <Button
                  aria-label={t("mail.workspace.splitEditor.back")}
                  className="size-7"
                  data-split-library-back
                  onClick={closeSplitEditor}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  <IconArrowLeft aria-hidden="true" className="size-4" />
                </Button>
                {librarySearchOpen ? (
                  <Input
                    aria-label={t(
                      "mail.workspace.splitEditor.librarySearchPlaceholder",
                    )}
                    autoFocus
                    className="h-8 min-w-0 flex-1"
                    data-split-library-search
                    onChange={(event) => setLibrarySearch(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key !== "Escape") return;
                      event.stopPropagation();
                      setLibrarySearch("");
                      setLibrarySearchOpen(false);
                    }}
                    placeholder={t(
                      "mail.workspace.splitEditor.librarySearchPlaceholder",
                    )}
                    value={librarySearch}
                  />
                ) : (
                  <DialogTitle className="flex-1 text-base font-semibold">
                    {t("mail.workspace.splitEditor.libraryTitle")}
                  </DialogTitle>
                )}
                {librarySearchOpen ? (
                  <DialogTitle className="sr-only">
                    {t("mail.workspace.splitEditor.libraryTitle")}
                  </DialogTitle>
                ) : (
                  <Button
                    aria-label={t(
                      "mail.workspace.splitEditor.librarySearchPlaceholder",
                    )}
                    className="size-7"
                    data-split-library-search-toggle
                    onClick={() => setLibrarySearchOpen(true)}
                    size="icon"
                    type="button"
                    variant="ghost"
                  >
                    <IconSearch aria-hidden="true" className="size-4" />
                  </Button>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    {t("mail.workspace.splitEditor.buildYourOwn")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("mail.workspace.splitEditor.librarySubheader")}
                  </p>
                </div>
                <Button
                  className="bg-[hsl(var(--mail-accent))] text-primary-foreground hover:bg-[hsl(var(--mail-accent)/0.9)]"
                  data-split-library-build-your-own
                  onClick={() => startNewSplit()}
                  type="button"
                >
                  {t("mail.workspace.splitEditor.buildYourOwnButton")}
                </Button>
              </div>
              <div className="grid gap-2 text-xs">
                <div
                  aria-label={t("mail.workspace.splitEditor.libraryCategory")}
                  className="flex flex-wrap items-center gap-1.5"
                  role="group"
                >
                  <span className="mr-1 font-medium text-muted-foreground">
                    {t("mail.workspace.splitEditor.libraryCategory")}
                  </span>
                  {MAIL_SPLIT_PRESET_CATEGORIES.map((category) => (
                    <button
                      aria-pressed={libraryCategory === category.id}
                      className="rounded-full border border-border px-2.5 py-1 aria-pressed:border-[hsl(var(--mail-accent))] aria-pressed:bg-[hsl(var(--mail-accent)/0.1)] aria-pressed:text-[hsl(var(--mail-accent))]"
                      data-split-library-category={category.id}
                      key={category.id}
                      onClick={() => setLibraryCategory(category.id)}
                      type="button"
                    >
                      {category.label}
                    </button>
                  ))}
                </div>
                <div
                  aria-label={t("mail.workspace.splitEditor.libraryRoles")}
                  className="flex flex-wrap items-center gap-1.5"
                  data-split-library-roles
                  role="group"
                >
                  <span className="mr-1 font-medium text-muted-foreground">
                    {t("mail.workspace.splitEditor.libraryRoles")}
                  </span>
                  {MAIL_SPLIT_PRESET_ROLES.map((role) => (
                    <button
                      aria-pressed={libraryRole === role.id}
                      className="rounded-full border border-border px-2.5 py-1 aria-pressed:border-[hsl(var(--mail-accent))] aria-pressed:bg-[hsl(var(--mail-accent)/0.1)] aria-pressed:text-[hsl(var(--mail-accent))]"
                      data-split-library-role={role.id}
                      key={role.id}
                      onClick={() =>
                        setLibraryRole(libraryRole === role.id ? null : role.id)
                      }
                      type="button"
                    >
                      {role.label}
                    </button>
                  ))}
                </div>
              </div>
              {libraryPresets.length === 0 ? (
                <p
                  aria-live="polite"
                  className="text-sm text-muted-foreground"
                  role="status"
                >
                  {t("mail.workspace.splitEditor.libraryNoResults")}{" "}
                  <button
                    className="text-[hsl(var(--mail-accent))] underline-offset-4 hover:underline"
                    onClick={() => startNewSplit()}
                    type="button"
                  >
                    {t("mail.workspace.splitEditor.buildYourOwnLink")}
                  </button>
                  !
                </p>
              ) : (
                <ul
                  className="grid grid-cols-1 gap-3 sm:grid-cols-3"
                  data-split-library-list
                >
                  {libraryPresets.map((preset) => {
                    const inUse = draft.splits.some(
                      (split) =>
                        normalizedSplitName(split.name) ===
                        normalizedSplitName(preset.name),
                    );
                    return (
                      <li key={preset.id}>
                        <button
                          className="flex h-full w-full flex-col gap-2 rounded-lg border border-border p-2 text-left hover:border-[hsl(var(--mail-accent)/0.5)] hover:bg-accent"
                          data-split-library-item={preset.id}
                          onClick={() => startNewSplit(preset)}
                          type="button"
                        >
                          <span
                            aria-hidden="true"
                            className="flex h-16 w-full flex-col gap-1.5 rounded-md bg-muted p-2"
                            data-split-library-thumb
                          >
                            <span className="h-2 w-1/3 rounded bg-[hsl(var(--mail-accent)/0.6)]" />
                            <span className="h-1.5 w-full rounded bg-muted-foreground/30" />
                            <span className="h-1.5 w-2/3 rounded bg-muted-foreground/30" />
                          </span>
                          <span className="flex items-center gap-1.5 text-sm font-semibold">
                            <span className="min-w-0 truncate">
                              {preset.name}
                            </span>
                            {inUse ? (
                              <IconCheck
                                aria-label={t(
                                  "mail.workspace.splitEditor.templateInUse",
                                )}
                                className="size-3.5 shrink-0 text-[hsl(var(--mail-accent))]"
                                role="img"
                              />
                            ) : null}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {t(
                              `mail.workspace.splitEditor.preset-${preset.id}`,
                              { defaultValue: preset.description },
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </DialogContent>
          </Dialog>
        ) : null}
        {editorMode === "new" && newSplitStep === "form" ? (
          <Dialog
            onOpenChange={(open) => {
              if (!open) requestCloseSplitEditor();
            }}
            open
          >
            <DialogContent
              aria-label={t("mail.workspace.splitEditor.newSplitTitle")}
              className="grid gap-3"
              container={dialogContainer ?? undefined}
              hideClose
              inert={saving}
              onKeyDown={(event) => {
                if (
                  event.defaultPrevented ||
                  event.key !== "Enter" ||
                  event.repeat ||
                  event.nativeEvent.isComposing ||
                  event.altKey ||
                  event.shiftKey ||
                  !(event.metaKey || event.ctrlKey)
                ) {
                  return;
                }
                event.preventDefault();
                event.stopPropagation();
                if (!saving && newName.trim() && newQuery.trim()) {
                  addCustomSplit();
                }
              }}
            >
              <div className="flex items-center gap-2">
                <Button
                  aria-label={t("mail.workspace.splitEditor.back")}
                  className="size-7"
                  data-split-form-back
                  onClick={backToLibrary}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  <IconArrowLeft aria-hidden="true" className="size-4" />
                </Button>
                <DialogTitle className="text-sm font-medium text-foreground">
                  {t("mail.workspace.splitEditor.newSplitTitle")}
                </DialogTitle>
              </div>
              <label className="grid gap-1.5 text-sm">
                <span>{t("mail.workspace.splitEditor.name")}</span>
                <Input
                  aria-invalid={newNameError}
                  maxLength={100}
                  onChange={(event) => {
                    setNewName(event.target.value);
                    setNewNameError(false);
                  }}
                  placeholder={t("mail.workspace.splitEditor.namePlaceholder")}
                  value={newName}
                />
                {newNameError ? (
                  <span className="text-xs text-destructive" role="alert">
                    {newName.trim()
                      ? t("mail.workspace.splitEditor.nameInUse")
                      : t("mail.workspace.splitEditor.invalidName")}
                  </span>
                ) : null}
              </label>
              <label className="grid gap-1.5 text-sm">
                <span>{t("mail.workspace.splitEditor.definition")}</span>
                <Textarea
                  aria-invalid={newQueryError || newQueryConflict}
                  aria-label={t("mail.workspace.splitEditor.query")}
                  maxLength={7800}
                  onChange={(event) => {
                    setNewQuery(event.target.value);
                    setNewQueryError(false);
                    setNewQueryErrorReason(null);
                    setNewQueryTextOnlyError(false);
                    setNewQueryConflict(false);
                  }}
                  placeholder={t(
                    "mail.workspace.splitEditor.definitionPlaceholder",
                  )}
                  rows={2}
                  value={newQuery}
                />
                {newQueryConflict ? (
                  <span className="text-xs text-destructive" role="alert">
                    {t("mail.workspace.splitEditor.queryConflict")}
                  </span>
                ) : newQueryTextOnlyError ? (
                  <span className="text-xs text-destructive" role="alert">
                    <span className="block">
                      {t("mail.workspace.splitEditor.queryBudgetTitle")}
                    </span>
                    <span className="block">
                      {t("mail.workspace.splitEditor.textOnlySearch")}
                    </span>
                    <span className="block">
                      {t(
                        "mail.workspace.splitEditor.textOnlySearchSuggestion",
                        { query: bareTextSearch(newQuery) },
                      )}
                    </span>
                  </span>
                ) : newQueryError ? (
                  <span className="text-xs text-destructive" role="alert">
                    {newQueryErrorReason
                      ? splitQueryErrorMessage(newQueryErrorReason, t)
                      : t("mail.workspace.splitEditor.invalidQuery")}
                  </span>
                ) : null}
              </label>
              <div className="text-xs text-muted-foreground">
                <p>{t("mail.workspace.splitEditor.definitionHelp")}</p>
                <ul className="mt-1 list-disc pl-4">
                  <li>
                    {t(
                      "mail.workspace.splitEditor.definitionExampleRecipients",
                    )}
                  </li>
                  <li>
                    {t("mail.workspace.splitEditor.definitionExampleSubject")}
                  </li>
                  <li>
                    {t("mail.workspace.splitEditor.definitionExampleLabel")}
                  </li>
                </ul>
              </div>
              {!configuration.canUseAutoLabels ? (
                <UnavailableAutoLabels />
              ) : (
                <AutoLabelPicker
                  configuration={configuration}
                  value={newQuery}
                  onChange={(query, pickedName) => {
                    // The first Auto Label picked into an untouched form names it.
                    if (pickedName && !newName.trim() && !newQuery.trim())
                      setNewName(pickedName);
                    setNewQuery(query);
                    setNewQueryError(false);
                    setNewQueryErrorReason(null);
                    setNewQueryTextOnlyError(false);
                    setNewQueryConflict(false);
                  }}
                />
              )}
              <div className="grid gap-1.5">
                <label className="flex min-h-9 items-center justify-between gap-3 text-sm text-foreground">
                  <span>
                    {t(
                      "mail.workspace.splitEditor.keepThreadsInImportantOther",
                    )}
                  </span>
                  <Checkbox
                    aria-label={t(
                      "mail.workspace.splitEditor.keepThreadsInImportantOther",
                    )}
                    checked={newLeaveInImportantOther}
                    onCheckedChange={(checked) =>
                      setNewLeaveInImportantOther(checked === true)
                    }
                  />
                </label>
                <label className="flex min-h-9 items-center justify-between gap-3 text-sm text-foreground">
                  <span>
                    {t("mail.workspace.splitEditor.hideWhenEmptyDetailed")}
                  </span>
                  <Checkbox
                    aria-label={t(
                      "mail.workspace.splitEditor.hideWhenEmptyDetailed",
                    )}
                    checked={newHideWhenEmpty}
                    onCheckedChange={(checked) =>
                      setNewHideWhenEmpty(checked === true)
                    }
                  />
                </label>
              </div>
              {saveStatus === "error" || saveStatus === "conflict" ? (
                <p className="text-sm text-destructive" role="alert">
                  {saveStatus === "conflict"
                    ? SPLIT_SETTINGS_STALE_MESSAGE
                    : saveErrorText ||
                      t("mail.workspace.splitEditor.saveFailed")}
                </p>
              ) : null}
              <div className="flex justify-end gap-2">
                <Button
                  onClick={requestCloseSplitEditor}
                  type="button"
                  variant="ghost"
                >
                  {t("mail.workspace.splitEditor.cancel")}
                </Button>
                <Button
                  disabled={saving || !newName.trim() || !newQuery.trim()}
                  onClick={addCustomSplit}
                  type="button"
                >
                  {saving
                    ? t("mail.workspace.splitEditor.saving")
                    : t("mail.workspace.splitEditor.addSplit")}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        ) : null}
        {editorMode === "edit" && editingSplit ? (
          <Dialog
            onOpenChange={(open) => {
              if (!open) requestCloseSplitEditor();
            }}
            open
          >
            <DialogContent
              aria-labelledby="mail-split-editor-title"
              className="mail-split-subdialog grid gap-3"
              container={dialogContainer ?? undefined}
              hideClose
              id={`split-details-${editingSplit.externalId}`}
              inert={saving}
              onKeyDown={(event) => {
                if (
                  event.defaultPrevented ||
                  event.key !== "Enter" ||
                  event.repeat ||
                  event.nativeEvent.isComposing ||
                  event.altKey ||
                  event.shiftKey ||
                  !(event.metaKey || event.ctrlKey)
                ) {
                  return;
                }
                event.preventDefault();
                event.stopPropagation();
                if (!saving) {
                  void save().then((saved) => {
                    if (saved) {
                      closeSplitEditor();
                      toast.success(t("mail.workspace.splitEditor.saved"));
                    }
                  });
                }
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <DialogTitle
                  className="text-sm font-medium text-foreground"
                  id="mail-split-editor-title"
                >
                  {t("mail.workspace.splitEditor.editSplitTitle")}
                </DialogTitle>
                <Button
                  aria-label={t("mail.workspace.splitEditor.back")}
                  className="size-7"
                  data-split-form-back
                  onClick={requestCloseSplitEditor}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  <IconArrowLeft aria-hidden="true" className="size-4" />
                </Button>
              </div>
              <label
                className="grid gap-1.5 text-sm"
                htmlFor={`mail-split-name-${editingSplit.externalId}`}
              >
                <span>{t("mail.workspace.splitEditor.name")}</span>
                <Input
                  aria-describedby={
                    showValidationErrors &&
                    invalidSplitNames.has(editingSplit.externalId)
                      ? `mail-split-name-${editingSplit.externalId}-error`
                      : undefined
                  }
                  aria-invalid={
                    showValidationErrors &&
                    invalidSplitNames.has(editingSplit.externalId)
                  }
                  className={UNDERLINE_FIELD}
                  id={`mail-split-name-${editingSplit.externalId}`}
                  maxLength={100}
                  onChange={(event) =>
                    updateSplit(editingSplit.externalId, (current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  placeholder={t("mail.workspace.splitEditor.namePlaceholder")}
                  value={editingSplit.name}
                />
                {showValidationErrors &&
                invalidSplitNames.has(editingSplit.externalId) ? (
                  <span
                    className="text-xs text-destructive"
                    id={`mail-split-name-${editingSplit.externalId}-error`}
                    role="alert"
                  >
                    {editingSplit.name.trim()
                      ? t("mail.workspace.splitEditor.nameInUse")
                      : t("mail.workspace.splitEditor.invalidName")}
                  </span>
                ) : null}
              </label>
              <label
                className="grid gap-1.5 text-sm"
                htmlFor={`mail-split-query-${editingSplit.externalId}`}
              >
                <span>{t("mail.workspace.splitEditor.definition")}</span>
                <Textarea
                  aria-describedby={
                    showValidationErrors &&
                    (invalidSplitQueries.has(editingSplit.externalId) ||
                      equivalentSplitIds.has(editingSplit.externalId))
                      ? `mail-split-query-${editingSplit.externalId}-error`
                      : undefined
                  }
                  aria-invalid={
                    showValidationErrors &&
                    (invalidSplitQueries.has(editingSplit.externalId) ||
                      equivalentSplitIds.has(editingSplit.externalId))
                  }
                  autoFocus={editingSplit.externalId === initialSplitId}
                  className={UNDERLINE_FIELD}
                  id={`mail-split-query-${editingSplit.externalId}`}
                  maxLength={7800}
                  onChange={(event) =>
                    updateSplit(editingSplit.externalId, (current) => ({
                      ...current,
                      query: event.target.value,
                    }))
                  }
                  placeholder={t(
                    "mail.workspace.splitEditor.definitionPlaceholder",
                  )}
                  rows={2}
                  value={editingSplit.query}
                />
                {showValidationErrors &&
                (invalidSplitQueries.has(editingSplit.externalId) ||
                  equivalentSplitIds.has(editingSplit.externalId)) ? (
                  <span
                    className="text-xs text-destructive"
                    id={`mail-split-query-${editingSplit.externalId}-error`}
                    role="alert"
                  >
                    {equivalentSplitIds.has(editingSplit.externalId)
                      ? t("mail.workspace.splitEditor.queryConflict")
                      : t("mail.workspace.splitEditor.invalidQuery")}
                  </span>
                ) : null}
              </label>
              <div className="text-xs text-muted-foreground">
                <p>{t("mail.workspace.splitEditor.definitionHelp")}</p>
                <ul className="mt-1 list-disc pl-4">
                  <li>
                    {t(
                      "mail.workspace.splitEditor.definitionExampleRecipients",
                    )}
                  </li>
                  <li>
                    {t("mail.workspace.splitEditor.definitionExampleSubject")}
                  </li>
                  <li>
                    {t("mail.workspace.splitEditor.definitionExampleLabel")}
                  </li>
                </ul>
              </div>
              {!configuration.canUseAutoLabels ? (
                <UnavailableAutoLabels />
              ) : (
                <AutoLabelPicker
                  configuration={configuration}
                  value={editingSplit.query}
                  onChange={(query) =>
                    updateSplit(editingSplit.externalId, (current) => ({
                      ...current,
                      query,
                    }))
                  }
                />
              )}
              <div className="grid gap-1.5">
                <label className="flex min-h-9 items-center gap-3 text-sm text-foreground">
                  <Checkbox
                    aria-label={`${t("mail.workspace.splitEditor.keepThreadsInImportantOther")}: ${editingSplit.name}`}
                    checked={editingSplit.leaveThreadsInImportantOther}
                    onCheckedChange={(checked) =>
                      updateSplit(editingSplit.externalId, (current) => ({
                        ...current,
                        leaveThreadsInImportantOther: checked === true,
                      }))
                    }
                  />
                  <span>
                    {t(
                      "mail.workspace.splitEditor.keepThreadsInImportantOther",
                    )}
                  </span>
                </label>
                <label className="flex min-h-9 items-center gap-3 text-sm text-foreground">
                  <Checkbox
                    aria-label={`${t("mail.workspace.splitEditor.hideWhenEmptyDetailed")}: ${editingSplit.name}`}
                    checked={editingSplit.hideWhenEmpty}
                    onCheckedChange={(checked) =>
                      updateSplit(editingSplit.externalId, (current) => ({
                        ...current,
                        hideWhenEmpty: checked === true,
                      }))
                    }
                  />
                  <span>
                    {t("mail.workspace.splitEditor.hideWhenEmptyDetailed")}
                  </span>
                </label>
              </div>
              {saving ? (
                <p className="text-sm text-muted-foreground" role="status">
                  {t("mail.workspace.splitEditor.saving")}
                </p>
              ) : saveStatus === "error" || saveStatus === "conflict" ? (
                <p className="text-sm text-destructive" role="alert">
                  {saveStatus === "conflict"
                    ? SPLIT_SETTINGS_STALE_MESSAGE
                    : saveErrorText ||
                      t("mail.workspace.splitEditor.saveFailed")}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {!editingSplit.isDisabled ? (
                    <Button
                      disabled={saving}
                      onClick={() => {
                        void commitSplitEnabled(
                          editingSplit.externalId,
                          false,
                        ).then((saved) => {
                          if (saved) {
                            setSplitTab("inactive");
                            closeSplitEditor();
                          }
                        });
                      }}
                      type="button"
                      variant="ghost"
                    >
                      {t("mail.workspace.splitEditor.turnOffSplit")}
                    </Button>
                  ) : (
                    <Button
                      title={enableBlockedReason(editingSplit) ?? undefined}
                      disabled={saving || !canEnableSplit(editingSplit)}
                      onClick={() => {
                        void commitSplitEnabled(
                          editingSplit.externalId,
                          true,
                        ).then((saved) => {
                          if (saved) {
                            setSplitTab("active");
                            closeSplitEditor();
                          }
                        });
                      }}
                      type="button"
                    >
                      {t("mail.workspace.splitEditor.turnOnSplit")}
                    </Button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    onClick={requestCloseSplitEditor}
                    type="button"
                    variant="ghost"
                  >
                    {t("mail.workspace.splitEditor.cancel")}
                  </Button>
                  {/* Save is offered for a turned-off split too: with three
 splits already on, adding a fourth created a definition
 whose editor had no way to keep it, and every close path
 asked to discard it (CEN-mail-2-030). Saving keeps the
 definition turned off; Turn On still needs a free slot. */}
                  <Button
                    disabled={saving}
                    onClick={async () => {
                      if (await save()) {
                        closeSplitEditor();
                        toast.success(t("mail.workspace.splitEditor.saved"));
                      }
                    }}
                    type="button"
                  >
                    {saving
                      ? t("mail.workspace.splitEditor.saving")
                      : t("mail.workspace.splitEditor.save")}
                  </Button>
                </div>
              </div>
              <button
                className="justify-self-start text-xs text-destructive underline-offset-4 hover:underline disabled:opacity-50"
                data-split-delete
                disabled={saving}
                onClick={() => setDeleteConfirmOpen(true)}
                type="button"
              >
                {t("mail.workspace.splitEditor.deleteSplit")}
                <span className="sr-only"> {splitToDelete?.name}</span>
              </button>
            </DialogContent>
          </Dialog>
        ) : null}
      </section>

      {onboardingSuggestionsEnabled && suggestions.length > 0 ? (
        <section
          aria-labelledby="mail-split-suggestions-title"
          inert={saving}
          className="space-y-2"
        >
          <h3
            className="text-sm font-medium text-foreground"
            id="mail-split-suggestions-title"
          >
            {t("mail.workspace.splitEditor.suggestedSplits")}
          </h3>
          <p className="text-xs text-muted-foreground">
            Select up to three additional splits.
          </p>
          <div className="grid max-h-48 gap-1.5 overflow-y-auto">
            {suggestions.map((suggestion) => {
              const label = t("mail.workspace.splitEditor.selectSuggestion", {
                name: suggestion.label.name,
              });
              return (
                <label
                  className="flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-md border border-border px-3 text-sm text-foreground"
                  htmlFor={`mail-split-suggestion-${suggestion.label.id}`}
                  key={suggestion.label.id}
                >
                  <span className="grid">
                    <span>{suggestion.label.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {t("mail.workspace.splitEditor.matchingConversations", {
                        count: suggestion.matchingThreads,
                        formattedCount: formatNumber(
                          suggestion.matchingThreads,
                        ),
                      })}
                    </span>
                  </span>
                  <Checkbox
                    aria-label={label}
                    checked={selectedSuggestions.has(suggestion.label.id)}
                    disabled={
                      !selectedSuggestions.has(suggestion.label.id) &&
                      usedSlots >= 3
                    }
                    id={`mail-split-suggestion-${suggestion.label.id}`}
                    onCheckedChange={(checked) => {
                      const next = new Set(selectedSuggestions);
                      if (
                        checked === true &&
                        next.size < Math.max(0, 3 - activeCount)
                      )
                        next.add(suggestion.label.id);
                      else next.delete(suggestion.label.id);
                      const initial =
                        initialSuggestionsRef.current ?? new Set<string>();
                      setSuggestionChanged(
                        next.size !== initial.size ||
                          [...next].some((id) => !initial.has(id)),
                      );
                      setSelectedSuggestionIds(next);
                    }}
                  />
                </label>
              );
            })}
          </div>
        </section>
      ) : null}

      <div
        className="mail-split-actions-row flex items-center justify-between gap-3"
        data-split-actions-row
      >
        <div className="flex items-center gap-3">
          <Button
            disabled={saving || newSplitOpen}
            onClick={() => {
              void save().then((saved) => {
                if (saved) onSaveComplete?.();
              });
            }}
            type="button"
          >
            {saving
              ? t("mail.workspace.splitEditor.saving")
              : t("mail.workspace.splitEditor.save")}
          </Button>
          {saveStatus === "saved" ? (
            <span className="text-sm text-muted-foreground" role="status">
              {t("mail.workspace.splitEditor.saved")}
            </span>
          ) : null}
          {saveStatus === "error" || saveStatus === "conflict" ? (
            <span className="text-sm text-destructive" role="alert">
              {saveStatus === "conflict"
                ? SPLIT_SETTINGS_STALE_MESSAGE
                : saveErrorText || t("mail.workspace.splitEditor.saveFailed")}
            </span>
          ) : null}
        </div>
        <label
          className="flex items-center gap-2 text-[12px] text-foreground"
          inert={saving}
        >
          <span>{t("mail.workspace.splitEditor.unifiedInbox")}</span>
          <Switch
            aria-label={t("mail.workspace.splitEditor.unifiedInbox")}
            checked={draft.unifiedInbox}
            onCheckedChange={(unifiedInbox) => {
              setDraft((current) => ({ ...current, unifiedInbox }));
              setSaveStatus("idle");
            }}
          />
        </label>
      </div>
      <div ref={attachDialogContainer} />
      <AlertDialog
        onOpenChange={setOversizedSplitAlert}
        open={oversizedSplitAlert}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("mail.workspace.splitEditor.queryBudgetTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("mail.workspace.splitEditor.queryBudgetMessage")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction>
              {t("mail.workspace.splitEditor.queryBudgetOk")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        onOpenChange={setDiscardConfirmOpen}
        open={discardConfirmOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("mail.workspace.splitEditor.discardChangesTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("mail.workspace.splitEditor.discardChangesText")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDiscardConfirmOpen(false)}>
              {t("mail.workspace.splitEditor.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction onClick={discardSplitEditor}>
              {t("mail.workspace.splitEditor.discard")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {deletedSplit !== null ? (
        <AutoDismissMailNotification
          key={deletedSplit}
          message={t("mail.workspace.splitEditor.deleted", {
            name: deletedSplit,
          })}
          onDismiss={() => setDeletedSplit(null)}
        />
      ) : null}
      <MailConfirmDialog
        cancelLabel={t("mail.workspace.splitEditor.cancel")}
        confirmLabel={t("mail.workspace.splitEditor.deleteConfirm")}
        description={
          <>
            <p>
              {t("mail.workspace.splitEditor.deletePrompt", {
                name: splitToDelete?.name ?? deletedSplit ?? "",
              })}
            </p>
            <p>{t("mail.workspace.splitEditor.deleteNote")}</p>
          </>
        }
        onConfirm={deleteSplitInbox}
        onOpenChange={setDeleteConfirmOpen}
        open={deleteConfirmOpen}
        title={t("mail.workspace.splitEditor.deleteTitle")}
      />
    </section>
  );
}
