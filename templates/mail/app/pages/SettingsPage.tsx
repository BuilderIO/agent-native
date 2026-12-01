import { useChatModels } from "@agent-native/core/client/agent-chat";
import {
  callAction,
  useActionMutation,
  useChangeVersions,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import {
  SettingsGroup,
  SettingsRow,
  SettingsTabsPage,
  useAgentSettingsTabs,
  type SettingsAppArea,
} from "@agent-native/toolkit/app/settings";
import {
  mailSettingsRedirect,
  mailSettingsSectionFromPath,
  type MailSettingsAreaId,
} from "@shared/settings-navigation";
import type {
  Alias,
  AutomationAction,
  AutomationRule,
  UserSettings,
} from "@shared/types";
import {
  IconUsers,
  IconPlus,
  IconPencil,
  IconTrash,
  IconLoader2,
  IconBolt,
  IconX,
  IconChartBar,
  IconSignature,
  IconPhoto,
  IconFilter,
  IconMessage2,
  IconLayoutColumns,
} from "@tabler/icons-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useRef, useMemo } from "react";
import { Navigate, useLocation, useSearchParams } from "react-router";
import { toast } from "sonner";

import { SummaryModelPrompt } from "@/components/email/ThreadSummaryCard";
import { AiFilterSection } from "@/components/settings/AiFilterSection";
import { GmailFiltersSection } from "@/components/settings/GmailFiltersSection";
import "@/components/settings/slack-channel-extension";
import { SnippetsSection } from "@/components/settings/SnippetsSection";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  useAliases,
  useCreateAlias,
  useUpdateAlias,
  useDeleteAlias,
} from "@/hooks/use-aliases";
import {
  useAutomations,
  useCreateAutomation,
  useUpdateAutomation,
  useDeleteAutomation,
} from "@/hooks/use-automations";
import { useSettings, useUpdateSettings } from "@/hooks/use-emails";
import { useNavigationState } from "@/hooks/use-navigation-state";
import { useReportImageUploadFailure } from "@/hooks/use-storage-setup-labels";
import { openFilePicker, uploadFile } from "@/lib/upload";
import { cn } from "@/lib/utils";

import changelog from "../../CHANGELOG.md?raw";

function AliasEditRow({
  alias,
  onSave,
  onCancel,
  isPending,
}: {
  alias?: Alias;
  onSave: (name: string, emails: string[]) => void;
  onCancel: () => void;
  isPending?: boolean;
}) {
  const t = useT();
  const [name, setName] = useState(alias?.name ?? "");
  const [emailsText, setEmailsText] = useState(alias?.emails.join("\n") ?? "");

  const handleSave = () => {
    const emails = emailsText
      .split("\n")
      .map((e) => e.trim())
      .filter(Boolean);
    if (!name.trim() || emails.length === 0) return;
    onSave(name.trim(), emails);
  };

  return (
    <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/5 p-4 space-y-3">
      <div>
        <label className="block text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
          {t("settings.aliasName")}
        </label>
        <Input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("settings.aliasNamePlaceholder")}
          className="px-3 py-1.5 text-[13px] placeholder:text-muted-foreground/40"
        />
      </div>
      <div>
        <label className="block text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
          {t("settings.recipientsOnePerLine")}
        </label>
        <Textarea
          value={emailsText}
          onChange={(e) => setEmailsText(e.target.value)}
          placeholder={"alice@example.com\nbob@example.com"}
          rows={4}
          className="px-3 py-1.5 text-[13px] placeholder:text-muted-foreground/40 resize-none font-mono"
        />
      </div>
      <div className="flex items-center gap-2 pt-0.5">
        <Button
          onClick={handleSave}
          disabled={!name.trim() || !emailsText.trim() || isPending}
          size="sm"
        >
          {isPending && <IconLoader2 className="h-3.5 w-3.5 animate-spin" />}
          {t("settings.save")}
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          {t("settings.cancel")}
        </Button>
      </div>
    </div>
  );
}

function AliasRow({
  alias,
  isEditing,
  onEdit,
  onCancelEdit,
}: {
  alias: Alias;
  isEditing: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
}) {
  const t = useT();
  const updateAlias = useUpdateAlias();
  const deleteAlias = useDeleteAlias();
  const rowRef = useRef<HTMLDivElement>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    if (isEditing && rowRef.current) {
      rowRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [isEditing]);

  const handleSave = (name: string, emails: string[]) => {
    updateAlias.mutate(
      { id: alias.id, name, emails },
      { onSuccess: onCancelEdit },
    );
  };

  const handleDelete = () => {
    setShowDeleteConfirm(true);
  };

  const confirmDelete = () => {
    deleteAlias.mutate({ id: alias.id });
    setShowDeleteConfirm(false);
  };

  if (isEditing) {
    return (
      <div ref={rowRef}>
        <AliasEditRow
          alias={alias}
          onSave={handleSave}
          onCancel={onCancelEdit}
          isPending={updateAlias.isPending}
        />
      </div>
    );
  }

  return (
    <>
      <div
        ref={rowRef}
        className="flex items-start gap-3 rounded-lg border border-border/30 bg-card px-4 py-3 group hover:border-border/60"
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <span
              data-an-mask
              className="text-[13px] font-semibold text-foreground"
            >
              {alias.name}
            </span>
            <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
              {alias.emails.length}{" "}
              {t(
                alias.emails.length === 1
                  ? "settings.personSingular"
                  : "settings.peoplePlural",
                { count: alias.emails.length },
              )}
            </span>
          </div>
          <p
            data-an-mask
            className="text-[12px] text-muted-foreground truncate"
          >
            {alias.emails.join(", ")}
          </p>
        </div>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 shrink-0">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={onEdit}
                className="h-7 w-7 p-0"
              >
                <IconPencil className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t("settings.editAlias")}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="destructive"
                size="sm"
                onClick={handleDelete}
                disabled={deleteAlias.isPending}
                className="h-7 w-7 p-0"
              >
                {deleteAlias.isPending ? (
                  <IconLoader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <IconTrash className="h-3.5 w-3.5" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t("settings.deleteAlias")}</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("settings.deleteAlias")}</AlertDialogTitle>
            <AlertDialogDescription data-an-mask>
              {t("settings.deleteAliasDescription", { name: alias.name })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("settings.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>
              {t("settings.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function AliasesSection() {
  const t = useT();
  const { data: aliases = [], isLoading } = useAliases();
  const createAlias = useCreateAlias();
  const [searchParams, setSearchParams] = useSearchParams();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);

  const aliasParam = searchParams.get("alias");
  useEffect(() => {
    if (aliasParam && aliases.length > 0) {
      const exists = aliases.find((a) => a.id === aliasParam);
      if (exists) {
        setEditingId(aliasParam);
        setSearchParams((prev) => {
          const next = new URLSearchParams(prev);
          next.delete("alias");
          return next;
        });
      }
    }
  }, [aliasParam, aliases]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCreate = (name: string, emails: string[]) => {
    createAlias.mutate(
      { name, emails },
      {
        onSuccess: () => setShowNewForm(false),
      },
    );
  };

  const newAliasButton = (
    <Button
      size="sm"
      onClick={() => {
        setShowNewForm(true);
        setEditingId(null);
      }}
    >
      <IconPlus className="h-3.5 w-3.5" />
      {t("settings.newAlias")}
    </Button>
  );

  return (
    <div>
      {/* Header */}
      <div className="mb-4 flex justify-end">{newAliasButton}</div>

      {/* Content */}
      <div className="space-y-2">
        {/* New alias form at top */}
        {showNewForm && (
          <AliasEditRow
            onSave={handleCreate}
            onCancel={() => setShowNewForm(false)}
            isPending={createAlias.isPending}
          />
        )}

        {/* Loading state */}
        {isLoading &&
          Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="flex items-center gap-3 rounded-lg border border-border/20 bg-card/50 p-3"
            >
              <Skeleton className="h-8 w-8 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3 w-32" />
                <Skeleton className="h-3 w-48" />
              </div>
              <Skeleton className="h-7 w-7 rounded-md" />
            </div>
          ))}

        {/* Empty state */}
        {!isLoading && aliases.length === 0 && !showNewForm && (
          <div className="rounded-lg border border-border/20 bg-card/50 py-12 text-center">
            <IconUsers className="h-8 w-8 text-muted-foreground/20 mx-auto mb-3" />
            <p className="text-[13px] text-muted-foreground/50">
              {t("settings.noAliases")}
            </p>
          </div>
        )}

        {/* Alias list */}
        {aliases.map((alias) => (
          <AliasRow
            key={alias.id}
            alias={alias}
            isEditing={editingId === alias.id}
            onEdit={() => {
              setEditingId(alias.id);
              setShowNewForm(false);
            }}
            onCancelEdit={() => setEditingId(null)}
          />
        ))}
      </div>
    </div>
  );
}

function ActionBadge({ action }: { action: AutomationAction }) {
  const t = useT();
  const label =
    action.type === "label"
      ? `label: ${action.labelName}`
      : action.type === "notify"
        ? t("settings.notify")
        : action.type;
  return (
    <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
      {label}
    </span>
  );
}

const ACTION_TYPES = [
  { value: "notify", labelKey: "settings.notify" },
  { value: "label", labelKey: "settings.applyLabel" },
  { value: "archive", labelKey: "settings.archive" },
  { value: "mark_read", labelKey: "settings.markRead" },
  { value: "star", labelKey: "settings.star" },
  { value: "trash", labelKey: "settings.trash" },
] as const;

function ActionBuilder({
  actions,
  onChange,
}: {
  actions: AutomationAction[];
  onChange: (actions: AutomationAction[]) => void;
}) {
  const t = useT();
  const addAction = () => {
    onChange([...actions, { type: "label", labelName: "" }]);
  };

  const removeAction = (index: number) => {
    onChange(actions.filter((_, i) => i !== index));
  };

  const updateAction = (index: number, updated: AutomationAction) => {
    const next = [...actions];
    next[index] = updated;
    onChange(next);
  };

  return (
    <div className="space-y-2">
      {actions.map((action, idx) => (
        <div key={idx} className="flex items-center gap-2">
          <Select
            value={action.type}
            onValueChange={(value: string) => {
              const type = value as AutomationAction["type"];
              if (type === "label") {
                updateAction(idx, { type: "label", labelName: "" });
              } else {
                updateAction(idx, { type } as AutomationAction);
              }
            }}
          >
            <SelectTrigger size="sm" className="w-[140px] text-[13px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ACTION_TYPES.map((actionType) => (
                <SelectItem key={actionType.value} value={actionType.value}>
                  {t(actionType.labelKey)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {action.type === "label" && (
            <Input
              size="sm"
              value={action.labelName}
              onChange={(e) =>
                updateAction(idx, { type: "label", labelName: e.target.value })
              }
              placeholder={t("settings.labelName")}
              className="flex-1 px-2 text-[13px] placeholder:text-muted-foreground/40"
            />
          )}

          <button
            onClick={() => removeAction(idx)}
            className="p-1 text-muted-foreground/40 hover:text-destructive"
          >
            <IconX className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      <button
        onClick={addAction}
        className="text-[12px] text-muted-foreground hover:text-foreground transition-colors"
      >
        {t("settings.addAction")}
      </button>
    </div>
  );
}

function AutomationEditRow({
  rule,
  onSave,
  onCancel,
  isPending,
}: {
  rule?: AutomationRule;
  onSave: (data: {
    name: string;
    condition: string;
    actions: AutomationAction[];
  }) => void;
  onCancel: () => void;
  isPending?: boolean;
}) {
  const t = useT();
  const [name, setName] = useState(rule?.name ?? "");
  const [condition, setCondition] = useState(rule?.condition ?? "");
  const [actions, setActions] = useState<AutomationAction[]>(
    rule?.actions ?? [{ type: "label", labelName: "" }],
  );

  const handleSave = () => {
    if (!name.trim() || !condition.trim() || actions.length === 0) return;
    const valid = actions.every(
      (a) => a.type !== "label" || (a.type === "label" && a.labelName.trim()),
    );
    if (!valid) return;
    onSave({ name: name.trim(), condition: condition.trim(), actions });
  };

  return (
    <div className="rounded-lg border border-border/40 bg-muted/20 p-4 space-y-3">
      <div>
        <label className="block text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
          {t("settings.ruleName")}
        </label>
        <Input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("settings.ruleNamePlaceholder")}
          className="px-3 py-1.5 text-[13px] placeholder:text-muted-foreground/40"
        />
      </div>
      <div>
        <label className="block text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
          {t("settings.conditionNaturalLanguage")}
        </label>
        <Textarea
          value={condition}
          onChange={(e) => setCondition(e.target.value)}
          placeholder={t("settings.conditionPlaceholder")}
          rows={3}
          className="px-3 py-1.5 text-[13px] placeholder:text-muted-foreground/40 resize-none"
        />
      </div>
      <div>
        <label className="block text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
          {t("settings.actions")}
        </label>
        <ActionBuilder actions={actions} onChange={setActions} />
      </div>
      <div className="flex items-center gap-2 pt-0.5">
        <Button
          onClick={handleSave}
          disabled={
            !name.trim() ||
            !condition.trim() ||
            actions.length === 0 ||
            isPending
          }
          size="sm"
        >
          {isPending && <IconLoader2 className="h-3.5 w-3.5 animate-spin" />}
          {t("settings.save")}
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          {t("settings.cancel")}
        </Button>
      </div>
    </div>
  );
}

function AutomationRow({
  rule,
  isEditing,
  onEdit,
  onCancelEdit,
}: {
  rule: AutomationRule;
  isEditing: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
}) {
  const t = useT();
  const updateAutomation = useUpdateAutomation();
  const deleteAutomation = useDeleteAutomation();
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isEditing && rowRef.current) {
      rowRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [isEditing]);

  const handleSave = (data: {
    name: string;
    condition: string;
    actions: AutomationAction[];
  }) => {
    updateAutomation.mutate(
      { id: rule.id, ...data },
      {
        onSuccess: onCancelEdit,
        onError: (error) => reportWriteFailure(error),
      },
    );
  };

  const handleToggle = (enabled: boolean) => {
    updateAutomation.mutate(
      { id: rule.id, enabled },
      { onError: (error) => reportWriteFailure(error) },
    );
  };

  if (isEditing) {
    return (
      <div ref={rowRef}>
        <AutomationEditRow
          rule={rule}
          onSave={handleSave}
          onCancel={onCancelEdit}
          isPending={updateAutomation.isPending}
        />
      </div>
    );
  }

  return (
    <div
      ref={rowRef}
      className="flex items-start gap-3 rounded-lg border border-border/30 bg-card px-4 py-3 group hover:border-border/60"
    >
      <div className="pt-0.5">
        <Switch checked={rule.enabled} onCheckedChange={handleToggle} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span
            className={cn(
              "text-[13px] font-semibold",
              rule.enabled ? "text-foreground" : "text-muted-foreground/50",
            )}
          >
            {rule.name}
          </span>
        </div>
        <p
          className={cn(
            "text-[12px] mb-1.5",
            rule.enabled ? "text-muted-foreground" : "text-muted-foreground/40",
          )}
        >
          {rule.condition}
        </p>
        <div className="flex flex-wrap gap-1">
          {rule.actions.map((action, idx) => (
            <ActionBadge key={idx} action={action} />
          ))}
        </div>
      </div>
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 shrink-0">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              onClick={onEdit}
              className="h-7 w-7 p-0"
            >
              <IconPencil className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t("settings.editRule")}</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="destructive"
              size="sm"
              onClick={() =>
                deleteAutomation.mutate(rule.id, {
                  onError: (error) => reportWriteFailure(error),
                })
              }
              disabled={deleteAutomation.isPending}
              className="h-7 w-7 p-0"
            >
              {deleteAutomation.isPending ? (
                <IconLoader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <IconTrash className="h-3.5 w-3.5" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t("settings.deleteRule")}</TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}

type AutomationSettings = {
  engine?: string;
  model?: string;
  allowAutomationSends: boolean;
};

function AutomationsSection() {
  const t = useT();
  const { data: rules = [], isLoading } = useAutomations();
  const createAutomation = useCreateAutomation();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);
  const { availableModels, defaultModel } = useChatModels({
    storageKey: "agent-native:mail-automations:model",
  });
  const modelOptions = useMemo(() => {
    const configuredGroups = availableModels.filter(
      (group) => group.configured,
    );
    const groups =
      configuredGroups.length > 0 ? configuredGroups : availableModels;
    return groups.flatMap((group) =>
      group.models.map((model) => ({
        value: `${group.engine}::${model}`,
        engine: group.engine,
        model,
        label: `${group.label} / ${model}`,
      })),
    );
  }, [availableModels]);

  const settingsSync = useChangeVersions(["settings", "action"]);
  const { data: autoSettings } = useQuery<AutomationSettings>({
    queryKey: ["automation-settings", settingsSync],
    queryFn: async (): Promise<AutomationSettings> => {
      try {
        return await callAction(
          "get-automation-settings",
          {},
          { method: "GET" },
        );
      } catch {
        return { model: defaultModel, allowAutomationSends: false };
      }
    },
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });

  const queryClient = useQueryClient();
  const [isSavingAutomationSends, setIsSavingAutomationSends] = useState(false);
  const selectedModel = autoSettings?.model || defaultModel;
  const selectedEngine =
    autoSettings?.engine ||
    modelOptions.find((option) => option.model === selectedModel)?.engine ||
    "anthropic";
  const selectedValue =
    modelOptions.find(
      (option) =>
        option.engine === selectedEngine && option.model === selectedModel,
    )?.value ||
    modelOptions[0]?.value ||
    "loading";
  const automationRules = rules.filter((rule) => rule.kind !== "ai-filter");

  const handleModelChange = async (value: string) => {
    const [engine, model] = value.split("::");
    if (!engine || !model) return;
    queryClient.setQueriesData<AutomationSettings>(
      { queryKey: ["automation-settings"] },
      (current) =>
        current
          ? { ...current, engine, model }
          : { engine, model, allowAutomationSends: false },
    );
    await callAction(
      "update-automation-settings",
      { engine, model },
      { method: "PUT" },
    );
  };

  const handleAutomationSendsChange = async (enabled: boolean) => {
    if (!autoSettings || isSavingAutomationSends) return;
    const previous = autoSettings.allowAutomationSends;
    queryClient.setQueriesData<AutomationSettings>(
      { queryKey: ["automation-settings"] },
      (current) =>
        current ? { ...current, allowAutomationSends: enabled } : current,
    );
    setIsSavingAutomationSends(true);
    try {
      await callAction(
        "update-automation-settings",
        { allowAutomationSends: enabled },
        { method: "PUT" },
      );
    } catch (error) {
      queryClient.setQueriesData<AutomationSettings>(
        { queryKey: ["automation-settings"] },
        (current) =>
          current ? { ...current, allowAutomationSends: previous } : current,
      );
      toast.error(
        error instanceof Error
          ? error.message
          : t("settings.automationSendSettingSaveFailed"),
      );
    } finally {
      setIsSavingAutomationSends(false);
      await queryClient.invalidateQueries({
        queryKey: ["automation-settings"],
      });
    }
  };

  const handleCreate = (data: {
    name: string;
    condition: string;
    actions: AutomationAction[];
  }) => {
    createAutomation.mutate(data, {
      onSuccess: () => setShowNewForm(false),
      onError: (error) => reportWriteFailure(error),
    });
  };

  const modelSelect = (
    <Select
      value={selectedValue}
      onValueChange={handleModelChange}
      disabled={modelOptions.length === 0}
    >
      <SelectTrigger
        size="sm"
        className="w-[260px] text-xs"
        aria-label={t("settings.rulesModel")}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {modelOptions.length === 0 ? (
          <SelectItem value="loading" disabled className="text-xs">
            {t("settings.loadingModels")}
          </SelectItem>
        ) : (
          modelOptions.map((m) => (
            <SelectItem key={m.value} value={m.value} className="text-xs">
              {m.label}
            </SelectItem>
          ))
        )}
      </SelectContent>
    </Select>
  );

  const newRuleButton = (
    <Button
      size="sm"
      onClick={() => {
        setShowNewForm(true);
        setEditingId(null);
      }}
    >
      <IconPlus className="h-3.5 w-3.5" />
      {t("settings.newRule")}
    </Button>
  );

  const ruleList = (
    <div className="space-y-2">
      {/* New rule form */}
      {showNewForm && (
        <AutomationEditRow
          onSave={handleCreate}
          onCancel={() => setShowNewForm(false)}
          isPending={createAutomation.isPending}
        />
      )}

      {/* Loading state */}
      {isLoading &&
        Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-3 rounded-lg border border-border/20 bg-card/50 p-3"
          >
            <Skeleton className="h-8 w-8 rounded-md" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3 w-40" />
              <Skeleton className="h-3 w-56" />
            </div>
            <Skeleton className="h-5 w-9 rounded-full" />
          </div>
        ))}

      {/* Empty state */}
      {!isLoading && automationRules.length === 0 && !showNewForm && (
        <div className="rounded-lg border border-border/20 bg-card/50 py-12 text-center">
          <IconBolt className="h-8 w-8 text-muted-foreground/20 mx-auto mb-3" />
          <p className="text-[13px] text-muted-foreground/50 mb-1">
            {t("settings.noAutomationRules")}
          </p>
          <p className="text-[12px] text-muted-foreground/30 max-w-sm mx-auto">
            {t("settings.noAutomationRulesDescription")}
          </p>
        </div>
      )}

      {/* Rule list */}
      {automationRules.map((rule) => (
        <AutomationRow
          key={rule.id}
          rule={rule}
          isEditing={editingId === rule.id}
          onEdit={() => {
            setEditingId(rule.id);
            setShowNewForm(false);
          }}
          onCancelEdit={() => setEditingId(null)}
        />
      ))}
    </div>
  );

  // Settings lists event-triggered automations on the core Automations page,
  // so this area holds only Mail's inbox rules.
  return (
    <div className="flex flex-col gap-8">
      <SettingsGroup id="rules-settings">
        <SettingsRow
          id="rules-model"
          label={t("settings.rulesModel")}
          description={t("settings.rulesModelDescription")}
          control={modelSelect}
        />
        <SettingsRow
          id="allow-automation-sends"
          label={t("settings.allowAutomationSends")}
          description={t("settings.allowAutomationSendsDescription")}
          control={
            autoSettings ? (
              <Switch
                aria-label={t("settings.allowAutomationSends")}
                checked={autoSettings.allowAutomationSends}
                disabled={isSavingAutomationSends}
                onCheckedChange={handleAutomationSendsChange}
              />
            ) : (
              <Skeleton className="h-5 w-9 rounded-full" />
            )
          }
        />
      </SettingsGroup>
      <div className="flex flex-col gap-4">
        <div className="flex justify-end">{newRuleButton}</div>
        {ruleList}
      </div>
    </div>
  );
}

function DraftingSection() {
  const t = useT();
  const reportSignatureImageFailure = useReportImageUploadFailure();
  const { data: settings, isLoading } = useSettings();
  const updateSettings = useUpdateSettings();
  const queryClient = useQueryClient();
  const [signature, setSignature] = useState("");
  const [writingStyle, setWritingStyle] = useState("");
  const signatureSelectionRef = useRef({ start: 0, end: 0 });
  const importSignature = useActionMutation("import-gmail-signature", {
    onSuccess: (result) => {
      setSignature(result.signature);
      queryClient.setQueryData<UserSettings>(["settings"], (prev) =>
        prev ? { ...prev, signature: result.signature } : prev,
      );
      if (result.imported) {
        toast(t("settings.importedSignature", { account: result.account }));
      } else {
        toast(t("settings.noGmailSignature", { account: result.account }));
      }
    },
    onError: (error) =>
      toast.error(
        error instanceof Error
          ? error.message
          : t("settings.importSignatureFailed"),
      ),
  });

  useEffect(() => {
    if (!settings) return;
    setSignature(settings.signature ?? "");
    setWritingStyle(settings.writingStyle ?? "");
  }, [settings?.signature, settings?.writingStyle]); // eslint-disable-line react-hooks/exhaustive-deps

  const savedSignature = settings?.signature ?? "";
  const savedWritingStyle = settings?.writingStyle ?? "";
  const isDirty =
    signature !== savedSignature || writingStyle !== savedWritingStyle;

  const insertSignatureImage = async (
    file: File,
    start: number,
    end: number,
  ) => {
    try {
      const result = await uploadFile(file);
      const markdown = `![${file.name.replace(/\.[^.]+$/, "")}](${result.url})`;
      setSignature(
        (current) =>
          `${current.slice(0, start)}${markdown}${current.slice(end)}`,
      );
    } catch (error) {
      reportSignatureImageFailure(
        error,
        t("settings.signatureImageUploadFailed"),
      );
    }
  };

  const handleSignaturePaste = (
    event: React.ClipboardEvent<HTMLTextAreaElement>,
  ) => {
    const image = Array.from(event.clipboardData.items)
      .find((item) => item.kind === "file" && item.type.startsWith("image/"))
      ?.getAsFile();
    if (!image) return;
    event.preventDefault();
    const target = event.currentTarget;
    void insertSignatureImage(
      image,
      target.selectionStart,
      target.selectionEnd,
    );
  };

  const handleSignatureImage = async () => {
    const file = await openFilePicker("image/*");
    if (!file) return;
    await insertSignatureImage(
      file,
      signatureSelectionRef.current.start,
      signatureSelectionRef.current.end,
    );
  };

  const handleSave = () => {
    updateSettings.mutate(
      {
        signature: signature.trim(),
        writingStyle: writingStyle.trim(),
      },
      {
        onSuccess: () => toast(t("settings.draftingSettingsSaved")),
        onError: (error) =>
          toast.error(
            error instanceof Error
              ? error.message
              : t("settings.draftingSettingsSaveFailed"),
          ),
      },
    );
  };

  const autocompleteSwitch = (
    <Switch
      id="mail-autocomplete-setting"
      aria-label={t("settings.autocomplete")}
      checked={settings?.autocompleteEnabled ?? false}
      onCheckedChange={(checked) =>
        updateSettings.mutate(
          { autocompleteEnabled: checked },
          {
            onError: (error) =>
              toast.error(
                error instanceof Error
                  ? error.message
                  : t("settings.autocompleteSaveFailed"),
              ),
          },
        )
      }
      disabled={updateSettings.isPending}
    />
  );
  const sendAndMarkDoneSwitch = (
    <Switch
      id="mail-send-and-mark-done-setting"
      aria-label={t("settings.sendAndMarkDone")}
      checked={settings?.sendAndArchive ?? false}
      onCheckedChange={(checked) =>
        updateSettings.mutate(
          { sendAndArchive: checked },
          {
            onError: (error) =>
              reportWriteFailure(error, {
                label: t("settings.draftingSettingsSaveFailed"),
              }),
          },
        )
      }
      disabled={updateSettings.isPending}
    />
  );
  const importSignatureButton = (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-6 px-2 text-[11px]"
      onClick={() => importSignature.mutate({})}
      disabled={importSignature.isPending}
    >
      {importSignature.isPending && (
        <IconLoader2 className="h-3 w-3 animate-spin" />
      )}
      {t("settings.importFromGmail")}
    </Button>
  );
  const signatureImageButton = (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-6 px-2 text-[11px]"
      onClick={() => void handleSignatureImage()}
    >
      <IconPhoto className="h-3 w-3" />
      {t("settings.addSignatureImage")}
    </Button>
  );
  const signatureInput = (
    <Textarea
      value={signature}
      aria-label={t("settings.signature")}
      onChange={(event) => setSignature(event.target.value)}
      onPaste={handleSignaturePaste}
      onSelect={(event) => {
        signatureSelectionRef.current = {
          start: event.currentTarget.selectionStart,
          end: event.currentTarget.selectionEnd,
        };
      }}
      placeholder={t("settings.signaturePlaceholder")}
      rows={5}
      className="resize-none px-3 py-2 text-[13px] placeholder:text-muted-foreground/40"
    />
  );
  const writingStyleInput = (
    <Textarea
      value={writingStyle}
      aria-label={t("settings.writingStyle")}
      onChange={(event) => setWritingStyle(event.target.value)}
      placeholder={t("settings.writingStylePlaceholder")}
      rows={4}
      className="resize-none px-3 py-2 text-[13px] placeholder:text-muted-foreground/40"
    />
  );
  const saveButtons = (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        onClick={handleSave}
        disabled={!isDirty || updateSettings.isPending}
      >
        {updateSettings.isPending && (
          <IconLoader2 className="h-3.5 w-3.5 animate-spin" />
        )}
        {t("settings.saveDraftingSettings")}
      </Button>
      {isDirty && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setSignature(savedSignature);
            setWritingStyle(savedWritingStyle);
          }}
        >
          {t("settings.reset")}
        </Button>
      )}
    </div>
  );

  if (isLoading) return <SettingsRowsSkeleton groups={[2, 2]} />;
  return (
    <div className="flex flex-col gap-8">
      <SettingsGroup id="composing">
        <SettingsRow
          id="autocomplete"
          label={t("settings.autocomplete")}
          control={autocompleteSwitch}
        />
        <SettingsRow
          id="send-and-mark-done"
          label={t("settings.sendAndMarkDone")}
          control={sendAndMarkDoneSwitch}
        />
      </SettingsGroup>
      <div className="flex flex-col gap-4">
        <SettingsGroup id="signature-and-style">
          <SettingsRow
            id="signature"
            label={t("settings.signature")}
            description={t("settings.signatureHelp")}
            control={importSignatureButton}
          >
            <div className="flex flex-col gap-2">
              {signatureInput}
              <div>{signatureImageButton}</div>
            </div>
          </SettingsRow>
          <SettingsRow id="writing-style" label={t("settings.writingStyle")}>
            {writingStyleInput}
          </SettingsRow>
        </SettingsGroup>
        {saveButtons}
      </div>
    </div>
  );
}

/** Layout-matching placeholder for areas built from `SettingsGroup` rows. */
function SettingsRowsSkeleton({ groups }: { groups: readonly number[] }) {
  return (
    <div className="flex flex-col gap-8">
      {groups.map((rows, group) => (
        <div
          key={group}
          className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70 bg-card"
        >
          {Array.from({ length: rows }).map((_, row) => (
            <div
              key={row}
              className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6"
            >
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-40" />
                <Skeleton className="h-3 w-64 max-w-full" />
              </div>
              <Skeleton className="h-5 w-9 rounded-full" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function ReadingSection() {
  const t = useT();
  const { data: settings, isLoading } = useSettings();
  const updateSettings = useUpdateSettings();

  if (isLoading) return <SettingsRowsSkeleton groups={[1]} />;
  return (
    <SettingsGroup id="reading-settings">
      <SettingsRow
        id="reading-pane"
        label={t("settings.readingPane")}
        control={
          settings === undefined ? (
            <span className="text-sm text-muted-foreground" role="alert">
              {t("settings.readingPaneLoadFailed")}
            </span>
          ) : (
            <Switch
              id="mail-reading-pane-setting"
              aria-label={t("settings.readingPane")}
              checked={settings.previewPane !== "off"}
              onCheckedChange={(checked) =>
                updateSettings.mutate(
                  { previewPane: checked ? "right" : "off" },
                  {
                    onError: (error) =>
                      reportWriteFailure(error, {
                        label: t("settings.readingPaneSaveFailed"),
                      }),
                  },
                )
              }
              disabled={updateSettings.isPending}
            />
          )
        }
      />
      {settings !== undefined && (
        <SettingsRow
          id="list-summaries"
          label={t("settings.listSummaries")}
          description={t("settings.listSummariesDescription")}
          control={
            <Switch
              id="mail-list-summaries-setting"
              aria-label={t("settings.listSummaries")}
              checked={settings.listSummaries === "on"}
              onCheckedChange={(checked) =>
                updateSettings.mutate(
                  { listSummaries: checked ? "on" : "off" },
                  {
                    onError: (error) =>
                      reportWriteFailure(error, {
                        label: t("settings.listSummariesSaveFailed"),
                      }),
                  },
                )
              }
              disabled={updateSettings.isPending}
            />
          }
        >
          {settings.listSummaries === "on" &&
          settings.listSummariesBlocked === "no_ai_model" ? (
            <SummaryModelPrompt
              trackingSource="mail_list_summaries"
              onConnected={() => updateSettings.mutate({ listSummaries: "on" })}
            />
          ) : null}
        </SettingsRow>
      )}
    </SettingsGroup>
  );
}

function TrackingSection() {
  const t = useT();
  const { data: settings, isLoading } = useSettings();
  const updateSettings = useUpdateSettings();

  const tracking = settings?.tracking ?? { opens: false, clicks: false };

  const update = (patch: Partial<{ opens: boolean; clicks: boolean }>) => {
    updateSettings.mutate({
      tracking: { ...tracking, ...patch },
    });
  };

  if (isLoading) return <SettingsRowsSkeleton groups={[2]} />;
  return (
    <SettingsGroup id="tracking-settings">
      <SettingsRow
        id="track-opens"
        label={t("settings.trackEmailOpens")}
        description={t("settings.trackEmailOpensDescription")}
        control={
          <Switch
            aria-label={t("settings.trackEmailOpens")}
            checked={tracking.opens}
            onCheckedChange={(v) => update({ opens: v })}
          />
        }
      />
      <SettingsRow
        id="track-clicks"
        label={t("settings.trackLinkClicks")}
        description={t("settings.trackLinkClicksDescription")}
        control={
          <Switch
            aria-label={t("settings.trackLinkClicks")}
            checked={tracking.clicks}
            onCheckedChange={(v) => update({ clicks: v })}
          />
        }
      />
    </SettingsGroup>
  );
}

type MailSettingsAppArea = SettingsAppArea & { id: MailSettingsAreaId };

/** Mail's areas: tabs on Mail › General. */
function useMailSettingsAreas(): MailSettingsAppArea[] {
  const t = useT();
  return useMemo<MailSettingsAppArea[]>(
    () => [
      {
        id: "reading",
        label: t("settings.reading"),
        icon: IconLayoutColumns,
        keywords: "reading pane preview split layout columns summaries",
        searchEntries: [
          {
            id: "mail-reading-pane",
            label: t("settings.readingPane"),
            keywords: "reading pane preview split side by side",
            hash: "reading-pane",
          },
          {
            id: "mail-list-summaries",
            label: t("settings.listSummaries"),
            keywords: "summary summaries ai preview inbox list",
            hash: "list-summaries",
          },
        ],
        content: <ReadingSection />,
      },
      {
        id: "drafting",
        label: t("settings.drafting"),
        icon: IconSignature,
        keywords: "signature writing style compose reply draft",
        searchEntries: [
          {
            id: "mail-autocomplete",
            label: t("settings.autocomplete"),
            keywords: "autocomplete suggestions compose",
            hash: "autocomplete",
          },
          {
            id: "mail-send-and-mark-done",
            label: t("settings.sendAndMarkDone"),
            keywords: "send archive mark done",
            hash: "send-and-mark-done",
          },
          {
            id: "mail-signature",
            label: t("settings.signature"),
            keywords: "signature sign off gmail import image",
            hash: "signature",
          },
          {
            id: "mail-writing-style",
            label: t("settings.writingStyle"),
            keywords: "writing style tone voice",
            hash: "writing-style",
          },
        ],
        content: <DraftingSection />,
      },
      {
        id: "snippets",
        label: t("settings.snippets"),
        icon: IconMessage2,
        keywords: "snippets templates canned responses shortcuts",
        content: <SnippetsSection />,
      },
      {
        id: "rules",
        label: t("settings.rules"),
        icon: IconBolt,
        keywords: "rules inbox automations triggers labels archive star",
        searchEntries: [
          {
            id: "mail-rules-model",
            label: t("settings.rulesModel"),
            keywords: "model llm rules automations",
            hash: "rules-model",
          },
          {
            id: "mail-allow-automation-sends",
            label: t("settings.allowAutomationSends"),
            keywords: "send automatically rules automations",
            hash: "allow-automation-sends",
          },
        ],
        content: <AutomationsSection />,
      },
      {
        id: "ai-filter",
        label: t("settings.aiFilter"),
        icon: IconFilter,
        keywords:
          "ai filter spam auto label unwanted mail suggestions feedback",
        content: <AiFilterSection />,
      },
      {
        id: "gmail-filters",
        label: t("settings.gmailFilters"),
        icon: IconFilter,
        keywords: "gmail filters import rules",
        content: <GmailFiltersSection />,
      },
      {
        id: "aliases",
        label: t("settings.aliases"),
        icon: IconUsers,
        keywords: "aliases groups distribution lists recipients",
        content: <AliasesSection />,
      },
      {
        id: "tracking",
        label: t("settings.tracking"),
        icon: IconChartBar,
        keywords: "tracking opens clicks pixel analytics",
        searchEntries: [
          {
            id: "mail-track-opens",
            label: t("settings.trackEmailOpens"),
            keywords: "tracking opens pixel read receipts",
            hash: "track-opens",
          },
          {
            id: "mail-track-clicks",
            label: t("settings.trackLinkClicks"),
            keywords: "tracking clicks links",
            hash: "track-clicks",
          },
        ],
        content: <TrackingSection />,
      },
    ],
    [t],
  );
}

/**
 * Mail › General with Mail's areas as tabs. Language is on Account ›
 * Preferences, members on Organization › Members, and Slack draft requests
 * on Channels › Slack (see `slack-channel-extension`).
 */
export function SettingsPage() {
  const agentSettingsTabs = useAgentSettingsTabs();
  const appAreas = useMailSettingsAreas();
  const [searchParams] = useSearchParams();
  const { pathname } = useLocation();
  const navState = useNavigationState();
  const section = mailSettingsSectionFromPath(pathname);

  useEffect(() => {
    navState.sync({ view: "settings", settingsSection: section });
  }, [section]); // eslint-disable-line react-hooks/exhaustive-deps

  const redirect = mailSettingsRedirect(searchParams.get("section"));
  if (redirect) {
    const rest = new URLSearchParams(searchParams);
    rest.delete("section");
    const search = rest.toString();
    return (
      <Navigate
        to={{ pathname: redirect, search: search ? `?${search}` : "" }}
        replace
      />
    );
  }

  return (
    <SettingsTabsPage
      className="flex-1"
      extraTabs={agentSettingsTabs}
      appAreas={appAreas}
      whatsNewMarkdown={changelog}
    />
  );
}
