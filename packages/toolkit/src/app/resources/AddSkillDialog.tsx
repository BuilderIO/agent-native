import type { AgentChatMessage } from "@agent-native/core/client/agent-chat";
import { useT } from "@agent-native/core/client/i18n";
import { startWorkspaceProviderOAuth } from "@agent-native/core/client/integrations";
import {
  useSkillImport,
  type ResourceMeta,
  type SkillImportPreview,
  type SkillImportSource,
} from "@agent-native/core/client/resources/use-resources";
import { Alert, AlertDescription } from "@agent-native/toolkit/ui/alert";
import { Button } from "@agent-native/toolkit/ui/button";
import { Checkbox } from "@agent-native/toolkit/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@agent-native/toolkit/ui/dialog";
import { Label } from "@agent-native/toolkit/ui/label";
import { Spinner } from "@agent-native/toolkit/ui/spinner";
import { Textarea } from "@agent-native/toolkit/ui/textarea";
import { cn } from "@agent-native/toolkit/utils";
import {
  IconAlertCircle,
  IconAlertTriangle,
  IconBrandGithub,
  IconChevronRight,
  IconFile,
  IconFolder,
  IconUpload,
} from "@tabler/icons-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { toast } from "../shared/toast.js";
import { requestSkillFromAgent } from "./ResourcesPanel.js";
import {
  classifySkillText,
  formatSkillImportBytes,
  keptSkillPick,
  pastedSkillName,
  pickedFromDrop,
  pickedFromInput,
  SkillFilesError,
  skillFlagText,
  skillImportSourceForFiles,
  startingSkillPick,
  type PickedSkillFile,
  type SkillTextKind,
} from "./skill-import-files.js";

type PreviewSkill = SkillImportPreview["skills"][number];

const FOLDER_INPUT_PROPS = { webkitdirectory: "", directory: "" } as Record<
  string,
  string
>;

function githubLabel(link: string): string {
  const match =
    /(?:github\.com|raw\.githubusercontent\.com)\/([^/\s]+)\/([^/\s#?]+)/i.exec(
      link,
    );
  const owner = match?.at(1);
  const repo = match?.at(2);
  return owner && repo ? `${owner}/${repo.replace(/\.git$/i, "")}` : link;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

interface RefusedImport {
  status?: unknown;
  errorCode?: unknown;
  details?: { need?: unknown; appId?: unknown };
}

function githubConnectApp(failure: unknown): string | null {
  const refused = failure as RefusedImport | null;
  if (refused?.errorCode !== "connection_required") return null;
  if (refused.details?.need === "admin_required") return null;
  const appId = refused.details?.appId;
  return typeof appId === "string" && appId ? appId : null;
}

function changedSincePreview(failure: unknown): boolean {
  const refused = failure as RefusedImport | null;
  return refused?.status === 409 && refused.errorCode === "changed";
}

function droppedText(transfer: DataTransfer): string {
  const hasFiles = Array.from(transfer.items).some(
    (item) => item.kind === "file",
  );
  if (hasFiles) return "";
  return (
    transfer.getData("text/plain") || transfer.getData("text/uri-list")
  ).trim();
}

const SKIPPED_NAMES_SHOWN = 5;

type AddSkillDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scope: "personal" | "shared";
  canAddForEveryone: boolean;
  onAdded: (resource: Pick<ResourceMeta, "id">) => void;
  onDescribe?: ((message: AgentChatMessage) => Promise<void>) | undefined;
};

type AddSkillStepsProps = AddSkillDialogProps & {
  importer: ReturnType<typeof useSkillImport>;
};

export function AddSkillDialog(props: AddSkillDialogProps) {
  const importer = useSkillImport();
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(props.open);
  if (props.open !== wasOpen) {
    setWasOpen(props.open);
    if (props.open) setSession((count) => count + 1);
  }
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent
        className="sm:max-w-xl [&>*]:min-w-0"
        data-add-skill-dialog
      >
        <AddSkillSteps key={session} {...props} importer={importer} />
      </DialogContent>
    </Dialog>
  );
}

function AddSkillSteps({
  open,
  onOpenChange,
  scope,
  canAddForEveryone,
  onAdded,
  onDescribe,
  importer,
}: AddSkillStepsProps) {
  const t = useT();
  const textId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const { preview, add } = importer;
  const [text, setText] = useState("");
  const [source, setSource] = useState<{
    source: SkillImportSource;
    label: string;
  } | null>(null);
  const [found, setFound] = useState<SkillImportPreview>();
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [describing, setDescribing] = useState(false);
  const [githubApp, setGithubApp] = useState<string | null>(null);
  const generation = useRef(0);

  useEffect(
    () => () => {
      generation.current += 1;
    },
    [open],
  );

  const kind = classifySkillText(text);
  const busy = reading || preview.isPending || add.isPending || describing;
  const filesLabel = t("agentChat.settingsResources.skills.import.yourFiles");

  const showPreview = async (
    next: SkillImportSource,
    label: string,
    keep?: { found: SkillImportPreview; picked: ReadonlySet<string> },
  ): Promise<boolean> => {
    const run = generation.current;
    setError(null);
    setGithubApp(null);
    try {
      const result = await preview.mutateAsync(next);
      if (generation.current !== run) return false;
      setSource({ source: next, label });
      setFound(result);
      setPicked(
        keep
          ? keptSkillPick(keep.found.skills, keep.picked, result.skills)
          : startingSkillPick(result.skills),
      );
      return true;
    } catch (failure) {
      if (generation.current !== run) return false;
      setError(importProblem(failure));
      setGithubApp(githubConnectApp(failure));
      return false;
    }
  };

  // A gateway timeout comes back with no message of its own.
  const importProblem = (failure: unknown): string =>
    (failure as RefusedImport | null)?.status === 504
      ? t("agentChat.settingsResources.skills.import.timedOut")
      : errorText(failure);

  const filesProblem = (failure: unknown): string => {
    if (!(failure instanceof SkillFilesError)) return errorText(failure);
    const { problem } = failure;
    switch (problem.kind) {
      case "empty":
        return t("agentChat.settingsResources.skills.import.empty");
      case "oneZip":
        return t("agentChat.settingsResources.skills.import.oneZip");
      case "readFailed":
        return t("agentChat.settingsResources.skills.import.readFailed", {
          name: problem.name,
        });
      case "tooManyFiles":
        return t("agentChat.settingsResources.skills.import.tooManyFiles", {
          files: problem.count,
        });
      case "tooLarge":
        return t("agentChat.settingsResources.skills.import.tooLarge", {
          size: formatSkillImportBytes(problem.bytes),
        });
    }
  };

  const takeFiles = async (load: () => Promise<PickedSkillFile[]>) => {
    const run = generation.current;
    setError(null);
    setReading(true);
    let next: SkillImportSource;
    try {
      next = await skillImportSourceForFiles(await load());
    } catch (failure) {
      if (generation.current !== run) return;
      setError(filesProblem(failure));
      setReading(false);
      return;
    }
    if (generation.current !== run) return;
    setReading(false);
    await showPreview(
      next,
      next.kind === "zip" && next.name ? next.name : filesLabel,
    );
  };

  const submitText = async () => {
    const trimmed = text.trim();
    if (kind === "github") {
      await showPreview(
        { kind: "github", link: trimmed },
        githubLabel(trimmed),
      );
    } else if (kind === "skill") {
      const name = pastedSkillName(trimmed);
      await showPreview(
        { kind: "text", text: trimmed, ...(name ? { name } : {}) },
        t("agentChat.settingsResources.skills.import.pastedText"),
      );
    } else if (kind === "description") {
      const run = generation.current;
      setDescribing(true);
      try {
        await requestSkillFromAgent(trimmed, scope, onDescribe);
        if (generation.current === run) onOpenChange(false);
      } catch (failure) {
        if (generation.current === run) setError(errorText(failure));
      } finally {
        setDescribing(false);
      }
    }
  };

  const addPicked = async (shared: boolean) => {
    if (!source || !found || picked.size === 0) return;
    const run = generation.current;
    setError(null);
    try {
      const { added } = await add.mutateAsync({
        source: source.source,
        pick: found.skills
          .filter((skill) => picked.has(skill.slug))
          .map(({ slug, fingerprint }) => ({ slug, fingerprint })),
        shared,
      });
      if (generation.current !== run) return;
      const only = added.length === 1 ? added.at(0) : undefined;
      toast.success(
        only
          ? t("agentChat.settingsResources.skills.import.added", {
              name: only.name,
            })
          : t("agentChat.settingsResources.skills.import.addedMany", {
              count: added.length,
            }),
      );
      onOpenChange(false);
      if (only) onAdded({ id: only.id });
    } catch (failure) {
      if (generation.current !== run) return;
      if (changedSincePreview(failure)) {
        const refreshed = await showPreview(source.source, source.label, {
          found,
          picked,
        });
        if (!refreshed || generation.current !== run) return;
      }
      setError(importProblem(failure));
      setGithubApp(githubConnectApp(failure));
    }
  };

  const appId = githubApp;
  const connectGithub = appId ? (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className="mt-2"
      onClick={() =>
        startWorkspaceProviderOAuth("github", {
          appId,
          scope: "user",
          returnPath: `${window.location.pathname}${window.location.search}`,
        })
      }
    >
      <IconBrandGithub />
      {t("agentChat.settingsResources.skills.import.connectGithub")}
    </Button>
  ) : null;

  const errorAlert = error ? (
    <Alert variant="destructive">
      <IconAlertCircle className="size-4" />
      <AlertDescription className="break-words">
        {error}
        {connectGithub ? <div>{connectGithub}</div> : null}
      </AlertDescription>
    </Alert>
  ) : null;

  return (
    <>
      {found && source ? (
        <SkillImportPreviewStep
          found={found}
          sourceLabel={source.label}
          picked={picked}
          onPickedChange={setPicked}
          error={errorAlert}
          adding={add.isPending || preview.isPending}
          scope={scope}
          canAddForEveryone={canAddForEveryone}
          onBack={() => {
            setFound(undefined);
            setError(null);
          }}
          onAdd={(shared) => void addPicked(shared)}
        />
      ) : (
        <>
          <DialogHeader>
            <DialogTitle>
              {t("agentChat.settingsResources.skills.import.title")}
            </DialogTitle>
            <DialogDescription>
              {t("agentChat.settingsResources.skills.import.intro")}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor={textId} className="sr-only">
              {t("agentChat.settingsResources.skills.import.boxLabel")}
            </Label>
            <Textarea
              id={textId}
              autoFocus
              rows={3}
              value={text}
              disabled={busy}
              className="max-h-48 min-h-[76px] resize-y"
              placeholder={t(
                "agentChat.settingsResources.skills.import.boxPlaceholder",
              )}
              onChange={(event) => {
                setText(event.target.value);
                setError(null);
                setGithubApp(null);
              }}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  (event.metaKey || event.ctrlKey) &&
                  kind !== "empty" &&
                  !busy
                ) {
                  event.preventDefault();
                  void submitText();
                }
              }}
            />
            {kind !== "empty" ? (
              <p
                className="text-xs text-muted-foreground"
                aria-live="polite"
                data-skill-text-kind={kind}
              >
                {textHint(t, kind)}
              </p>
            ) : null}
          </div>
          <div
            data-skill-drop-zone
            className={cn(
              "flex flex-col items-center gap-3 rounded-md border border-dashed border-border px-4 py-5 text-center transition-colors",
              dragging && "border-primary bg-accent/50",
            )}
            onDragOver={(event) => {
              event.preventDefault();
              if (!busy) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              if (busy) return;
              const transfer = event.dataTransfer;
              const dropped = droppedText(transfer);
              if (dropped) {
                setText(dropped);
                setError(null);
                setGithubApp(null);
                return;
              }
              void takeFiles(() => pickedFromDrop(transfer));
            }}
          >
            {reading ? (
              <Spinner size={20} />
            ) : (
              <IconUpload className="size-5 text-muted-foreground" />
            )}
            <p className="text-sm text-muted-foreground">
              {t("agentChat.settingsResources.skills.import.dropHint")}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
              >
                <IconFile />
                {t("agentChat.settingsResources.skills.import.chooseFiles")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => folderInputRef.current?.click()}
              >
                <IconFolder />
                {t("agentChat.settingsResources.skills.import.chooseFolder")}
              </Button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".md,.markdown,.zip,.skill,text/markdown,application/zip"
              className="hidden"
              data-skill-files-input
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                event.target.value = "";
                if (files.length > 0) {
                  void takeFiles(async () => pickedFromInput(files));
                }
              }}
            />
            <input
              ref={folderInputRef}
              type="file"
              className="hidden"
              data-skill-folder-input
              {...FOLDER_INPUT_PROPS}
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                event.target.value = "";
                if (files.length > 0) {
                  void takeFiles(async () => pickedFromInput(files));
                }
              }}
            />
          </div>
          {errorAlert}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t("agentChat.settingsResources.skills.import.cancel")}
            </Button>
            <Button
              type="button"
              disabled={kind === "empty" || busy}
              onClick={() => void submitText()}
            >
              {preview.isPending || describing ? <Spinner /> : null}
              {primaryLabel(t, kind)}
            </Button>
          </DialogFooter>
        </>
      )}
    </>
  );
}

type Translate = ReturnType<typeof useT>;

function textHint(t: Translate, kind: SkillTextKind): string {
  if (kind === "github") {
    return t("agentChat.settingsResources.skills.import.hintGithub");
  }
  if (kind === "skill") {
    return t("agentChat.settingsResources.skills.import.hintSkill");
  }
  return t("agentChat.settingsResources.skills.import.hintDescription");
}

function primaryLabel(t: Translate, kind: SkillTextKind): string {
  if (kind === "github") {
    return t("agentChat.settingsResources.skills.import.findSkills");
  }
  if (kind === "description") {
    return t("agentChat.settingsResources.skills.import.askAgent");
  }
  return t("agentChat.settingsResources.skills.import.preview");
}

function SkillImportPreviewStep({
  found,
  sourceLabel,
  picked,
  onPickedChange,
  error,
  adding,
  scope,
  canAddForEveryone,
  onBack,
  onAdd,
}: {
  found: SkillImportPreview;
  sourceLabel: string;
  picked: ReadonlySet<string>;
  onPickedChange: (next: ReadonlySet<string>) => void;
  error: ReactNode;
  adding: boolean;
  scope: "personal" | "shared";
  canAddForEveryone: boolean;
  onBack: () => void;
  onAdd: (shared: boolean) => void;
}) {
  const t = useT();
  const count = found.skills.length;
  const flagged = found.skills.some((skill) => skill.flags.length > 0);
  const binary = found.skipped.filter((file) => file.reason === "binary");
  const outside = found.skipped.filter(
    (file) => file.reason === "outside-skill",
  );
  const everyoneFirst = scope === "shared" && canAddForEveryone;
  const nothingPicked = picked.size === 0;

  const toggle = (slug: string, checked: boolean) => {
    const next = new Set(picked);
    if (checked) next.add(slug);
    else next.delete(slug);
    onPickedChange(next);
  };

  const forMe = (
    <Button
      type="button"
      variant={everyoneFirst ? "outline" : "default"}
      disabled={nothingPicked || adding}
      onClick={() => onAdd(false)}
    >
      {adding && !everyoneFirst ? <Spinner /> : null}
      {t("agentChat.settingsResources.skills.addForMe")}
    </Button>
  );
  const forEveryone = canAddForEveryone ? (
    <Button
      type="button"
      variant={everyoneFirst ? "default" : "outline"}
      disabled={nothingPicked || adding}
      onClick={() => onAdd(true)}
    >
      {adding && everyoneFirst ? <Spinner /> : null}
      {t("agentChat.settingsResources.skills.addForEveryone")}
    </Button>
  ) : null;

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {t("agentChat.settingsResources.skills.import.title")}
        </DialogTitle>
        <DialogDescription className="break-words">
          {count === 0
            ? t("agentChat.settingsResources.skills.import.noneFound", {
                source: sourceLabel,
              })
            : t("agentChat.settingsResources.skills.import.found", {
                count,
                source: sourceLabel,
              })}
        </DialogDescription>
      </DialogHeader>
      {flagged ? (
        <Alert className="border-amber-500/40 bg-amber-500/5">
          <IconAlertTriangle className="size-4 !text-amber-600 dark:!text-amber-400" />
          <AlertDescription className="text-amber-800 dark:text-amber-200">
            {t("agentChat.settingsResources.skills.import.flagsIntro")}
          </AlertDescription>
        </Alert>
      ) : null}
      {count > 0 ? (
        <ul
          className="max-h-[min(50vh,420px)] divide-y divide-border overflow-y-auto rounded-md border border-border"
          aria-label={t("agentChat.settingsResources.skills.import.listLabel")}
        >
          {found.skills.map((skill) => (
            <SkillPreviewRow
              key={skill.slug}
              skill={skill}
              selectable={count > 1}
              checked={picked.has(skill.slug)}
              onCheckedChange={(checked) => toggle(skill.slug, checked)}
            />
          ))}
        </ul>
      ) : null}
      {binary.length > 0 || outside.length > 0 ? (
        <div className="space-y-0.5 text-xs text-muted-foreground">
          {binary.length > 0 ? (
            <>
              <p>
                {t("agentChat.settingsResources.skills.import.skippedBinary", {
                  count: binary.length,
                })}
              </p>
              <ul className="font-mono text-[11px]" data-skipped-binary>
                {binary.slice(0, SKIPPED_NAMES_SHOWN).map((file) => (
                  <li key={file.path} className="truncate">
                    {file.path}
                  </li>
                ))}
                {binary.length > SKIPPED_NAMES_SHOWN ? <li>…</li> : null}
              </ul>
            </>
          ) : null}
          {outside.length > 0 ? (
            <p>
              {t("agentChat.settingsResources.skills.import.skippedOutside", {
                count: outside.length,
              })}
            </p>
          ) : null}
        </div>
      ) : null}
      {error}
      <DialogFooter className="gap-2 sm:gap-0">
        <Button type="button" variant="ghost" onClick={onBack}>
          {t("agentChat.settingsResources.skills.import.back")}
        </Button>
        {count > 0 ? (
          everyoneFirst ? (
            <>
              {forMe}
              {forEveryone}
            </>
          ) : (
            <>
              {forEveryone}
              {forMe}
            </>
          )
        ) : null}
      </DialogFooter>
    </>
  );
}

function SkillPreviewRow({
  skill,
  selectable,
  checked,
  onCheckedChange,
}: {
  skill: PreviewSkill;
  selectable: boolean;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  const t = useT();
  const checkboxId = useId();
  const filesId = useId();
  const [showFiles, setShowFiles] = useState(false);

  return (
    <li className="flex gap-3 p-3" data-skill-preview={skill.slug}>
      {selectable ? (
        <Checkbox
          id={checkboxId}
          className="mt-0.5"
          checked={checked}
          onCheckedChange={(value) => onCheckedChange(value === true)}
        />
      ) : null}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          {selectable ? (
            <Label htmlFor={checkboxId} className="break-words font-medium">
              {skill.name}
            </Label>
          ) : (
            <span className="break-words text-sm font-medium">
              {skill.name}
            </span>
          )}
          <button
            type="button"
            className="inline-flex items-center gap-0.5 rounded-sm text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            aria-expanded={showFiles}
            aria-controls={filesId}
            onClick={() => setShowFiles((value) => !value)}
          >
            <IconChevronRight
              className={cn(
                "size-3 transition-transform",
                showFiles && "rotate-90",
              )}
            />
            {t("agentChat.settingsResources.skills.import.files", {
              count: skill.files.length,
            })}
          </button>
        </div>
        {skill.description ? (
          <p className="line-clamp-2 break-words text-xs text-muted-foreground">
            {skill.description}
          </p>
        ) : null}
        {skill.requestedTools?.length ? (
          <p className="break-words text-xs text-muted-foreground">
            {t("agentChat.settingsResources.skills.toolRequest", {
              tools: skill.requestedTools.join(", "),
            })}
          </p>
        ) : null}
        {skill.flags.length > 0 ? (
          <ul className="space-y-1" data-skill-flags>
            {skill.flags.map((flag) => (
              <li
                key={`${flag.kind}:${flag.path}:${flag.line}`}
                className="flex gap-1.5 text-xs text-amber-700 dark:text-amber-300"
              >
                <IconAlertTriangle className="mt-px size-3.5 shrink-0" />
                <span className="min-w-0">
                  <span className="break-words">{skillFlagText(t, flag)}</span>
                  <code className="block truncate font-mono text-[11px] text-muted-foreground">
                    {flag.excerpt}
                  </code>
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        {showFiles ? (
          <ul
            id={filesId}
            className="space-y-0.5 font-mono text-[11px] text-muted-foreground"
          >
            {skill.files.map((file) => (
              <li key={file.path} className="flex justify-between gap-3">
                <span className="truncate">{file.path}</span>
                <span className="shrink-0">
                  {formatSkillImportBytes(file.size)}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </li>
  );
}
