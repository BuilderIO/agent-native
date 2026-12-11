import { callAction } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { SESSION_REPLAY_BLOCK_PROPS } from "@agent-native/core/client/session-replay-privacy";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import { ShareTrigger } from "@agent-native/toolkit/sharing";
import type {
  ContentFormAudience,
  ContentFormSettings,
} from "@shared/content-forms";
import { CONTENT_FORM_THANK_YOU_MAX_LENGTH } from "@shared/content-forms";
import { contentRecentHref } from "@shared/content-personal-navigation";
import {
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconExternalLink,
  IconLogin2,
  IconTable,
  IconUsersGroup,
  IconWorld,
} from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  contentFormLinkUrl,
  useConfigureContentForm,
  useContentFormSettings,
  type ContentFormSettingsChange,
  type ContentFormTarget,
} from "@/hooks/use-content-form-settings";

const SECTION_LABEL = "text-xs font-medium text-muted-foreground";

const AUDIENCE_ICONS: Record<ContentFormAudience, typeof IconWorld> = {
  anonymous: IconWorld,
  signed_in: IconLogin2,
  organization: IconUsersGroup,
};

const AUDIENCE_LABELS: Record<ContentFormAudience, string> = {
  anonymous: "formShare.audienceAnonymous",
  signed_in: "formShare.audienceSignedIn",
  organization: "formShare.audienceOrganization",
};

function useSmallScreen() {
  const [small, setSmall] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 639px)");
    const update = () => setSmall(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return small;
}

export function ShareFormButton({
  form,
  formName,
  open,
  onOpenChange,
  hideTrigger = false,
}: {
  form: ContentFormTarget;
  formName?: string | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hideTrigger?: boolean;
}) {
  const t = useT();
  const small = useSmallScreen();
  const label = t("formShare.shareForm");
  const trigger = <ShareTrigger label={label} emphasis="ghost" />;
  if (small) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        {hideTrigger ? null : <SheetTrigger asChild>{trigger}</SheetTrigger>}
        <SheetContent
          side="bottom"
          showClose={false}
          className="max-h-[90dvh] overflow-y-auto rounded-t-2xl p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        >
          <SheetTitle className="sr-only">{label}</SheetTitle>
          <div
            aria-hidden="true"
            className="mx-auto mb-4 h-1 w-9 rounded-full bg-muted-foreground/40"
          />
          {open ? (
            <ShareFormPanel
              form={form}
              formName={formName}
              onLeave={() => onOpenChange(false)}
            />
          ) : null}
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      {hideTrigger ? (
        <PopoverAnchor asChild>
          <span aria-hidden="true" className="fixed end-4 top-16 size-px" />
        </PopoverAnchor>
      ) : (
        <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      )}
      <PopoverContent
        align="end"
        sideOffset={6}
        aria-label={label}
        className="max-h-[var(--radix-popover-content-available-height)] w-96 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-lg shadow-lg"
      >
        {open ? (
          <ShareFormPanel
            form={form}
            formName={formName}
            onLeave={() => onOpenChange(false)}
          />
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

function PanelSkeleton() {
  return (
    <div className="grid gap-4" aria-busy="true">
      <div className="grid gap-1.5">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-9 w-full" />
      </div>
      <Skeleton className="h-6 w-full" />
      <div className="grid gap-1.5">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-16 w-full" />
      </div>
      <div className="grid gap-1.5">
        <Skeleton className="h-3 w-10" />
        <Skeleton className="h-8 w-full" />
      </div>
    </div>
  );
}

export function ShareFormPanel({
  form,
  formName,
  onLeave,
}: {
  form: ContentFormTarget;
  formName?: string | undefined;
  onLeave?: (() => void) | undefined;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const read = useContentFormSettings(form);
  const configure = useConfigureContentForm(form);
  const creating = useRef(false);
  const rotated = useRef(false);
  const settings = read.data;
  useEffect(() => {
    if (!settings || settings.configured || creating.current) return;
    creating.current = true;
    configure({}).catch(() => {
      creating.current = false;
      toast.error(t("formShare.saveFailed"));
    });
  }, [configure, settings, t]);
  useEffect(
    () => () => {
      if (!rotated.current) return;
      void queryClient.invalidateQueries({
        queryKey: ["action", "get-content-form"],
      });
    },
    [queryClient],
  );

  if (read.isError) {
    return (
      <div
        role="alert"
        className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/30 px-3 py-2"
      >
        <span className="text-xs text-muted-foreground">
          {t("formShare.loadFailed")}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-xs"
          disabled={read.isFetching}
          onClick={() => void read.refetch()}
        >
          {t("formShare.retry")}
        </Button>
      </div>
    );
  }
  if (!settings?.configured || !settings.link) return <PanelSkeleton />;
  return (
    <ShareFormSettings
      settings={settings}
      formName={formName}
      onLeave={onLeave}
      linkPath={settings.link.path}
      save={async (change) => {
        try {
          await configure(change);
          if (change.rotateLink) rotated.current = true;
          return true;
        } catch (error) {
          toast.error(t("formShare.saveFailed"), {
            description:
              error instanceof Error && "actionMessage" in error
                ? String(error.actionMessage)
                : undefined,
          });
          return false;
        }
      }}
    />
  );
}

function SettingRow({
  id,
  label,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex min-h-8 items-center justify-between gap-3">
      <label htmlFor={id} className="text-sm text-foreground">
        {label}
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

function ShareFormSettings({
  settings,
  formName,
  onLeave,
  linkPath,
  save,
}: {
  settings: ContentFormSettings;
  formName: string | undefined;
  onLeave: (() => void) | undefined;
  linkPath: string;
  save: (change: ContentFormSettingsChange) => Promise<boolean>;
}) {
  const t = useT();
  const navigate = useNavigate();
  const [openingAnswers, setOpeningAnswers] = useState(false);
  const seeAnswers = async () => {
    if (openingAnswers) return;
    setOpeningAnswers(true);
    try {
      const shown = await callAction("show-content-form-answers", {
        databaseId: settings.databaseId,
        viewId: settings.viewId,
        ...(formName?.trim()
          ? {
              name: t("formInline.answersViewName", {
                form: formName.trim(),
              }),
            }
          : {}),
      });
      onLeave?.();
      void navigate(
        contentRecentHref({
          documentId: shown.databaseDocumentId,
          databaseId: shown.databaseId,
          viewId: shown.answersViewId,
        }),
      );
    } catch {
      toast.error(t("formInline.seeAnswersFailed"));
    } finally {
      setOpeningAnswers(false);
    }
  };
  const id = useId();
  const [thanks, setThanks] = useState(settings.thankYouMessage);
  const savedThanks = useRef(settings.thankYouMessage);
  const [copied, setCopied] = useState(false);
  const [confirmNewLink, setConfirmNewLink] = useState(false);
  const url = contentFormLinkUrl(linkPath);
  const audiences: ContentFormAudience[] = [
    "anonymous",
    "signed_in",
    ...(settings.canLimitToOrganization || settings.audience === "organization"
      ? (["organization"] as const)
      : []),
  ];
  const AudienceIcon = AUDIENCE_ICONS[settings.audience];

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1_400);
    return () => clearTimeout(timer);
  }, [copied]);

  const saveThanks = () => {
    if (thanks === savedThanks.current) return;
    const next = thanks;
    savedThanks.current = next;
    void save({ thankYouMessage: next }).then((saved) => {
      if (!saved) {
        savedThanks.current = settings.thankYouMessage;
        setThanks(settings.thankYouMessage);
      }
    });
  };

  const copy = async () => {
    if (await writeClipboardText(url)) setCopied(true);
    else toast.error(t("formShare.copyFailed"));
  };

  return (
    <div className="grid gap-4">
      <section className="grid gap-1.5">
        <div className={SECTION_LABEL}>{t("formShare.whoAnswers")}</div>
        <div className="flex min-h-10 items-center gap-2.5 py-1 ps-1">
          <span
            aria-hidden
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
          >
            <AudienceIcon size={14} strokeWidth={1.75} />
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                aria-label={t("formShare.whoAnswers")}
                className="-ms-1.5 h-7 min-w-0 max-w-full justify-start gap-1 px-1.5 font-normal"
              >
                <span className="truncate">
                  {t(AUDIENCE_LABELS[settings.audience])}
                </span>
                <IconChevronDown
                  aria-hidden
                  className="size-3.5 shrink-0 text-muted-foreground"
                />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-72">
              <DropdownMenuRadioGroup
                value={settings.audience}
                onValueChange={(value) => {
                  const audience = audiences.find(
                    (candidate) => candidate === value,
                  );
                  if (audience && audience !== settings.audience) {
                    void save({ audience });
                  }
                }}
              >
                {audiences.map((audience) => (
                  <DropdownMenuRadioItem key={audience} value={audience}>
                    {t(AUDIENCE_LABELS[audience])}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="grid gap-1">
          {settings.audience === "anonymous" ? null : (
            <SettingRow
              id={`${id}-one-answer`}
              label={t("formShare.oneAnswerPerPerson")}
              checked={settings.oneAnswerPerPerson}
              onCheckedChange={(oneAnswerPerPerson) =>
                void save({ oneAnswerPerPerson })
              }
            />
          )}
          <SettingRow
            id={`${id}-accepting`}
            label={t("formShare.acceptingAnswers")}
            checked={settings.acceptingAnswers}
            onCheckedChange={(acceptingAnswers) =>
              void save({ acceptingAnswers })
            }
          />
        </div>
      </section>

      <section className="grid gap-1.5">
        <label htmlFor={`${id}-thanks`} className={SECTION_LABEL}>
          {t("formShare.thankYouLabel")}
        </label>
        <Textarea
          id={`${id}-thanks`}
          rows={2}
          value={thanks}
          maxLength={CONTENT_FORM_THANK_YOU_MAX_LENGTH}
          placeholder={t("formShare.defaultThanks")}
          className="min-h-16 resize-y text-sm"
          onChange={(event) => setThanks(event.target.value)}
          onBlur={saveThanks}
        />
      </section>

      <section className="grid gap-1.5">
        <label htmlFor={`${id}-link`} className={SECTION_LABEL}>
          {t("formShare.linkLabel")}
        </label>
        <div className="flex items-center gap-2">
          <div {...SESSION_REPLAY_BLOCK_PROPS} className="min-w-0 flex-1">
            <Input
              id={`${id}-link`}
              readOnly
              value={url}
              className="h-8 w-full font-mono text-xs"
              onFocus={(event) => event.currentTarget.select()}
            />
          </div>
          <Button
            type="button"
            size="sm"
            className="h-8 shrink-0"
            onClick={() => void copy()}
          >
            {copied ? <IconCheck /> : <IconCopy />}
            {copied ? t("formShare.copied") : t("formShare.copyLink")}
          </Button>
          <span {...SESSION_REPLAY_BLOCK_PROPS} className="flex shrink-0">
            <Button
              asChild
              type="button"
              size="icon"
              variant="outline"
              className="size-8"
            >
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t("formShare.openLink")}
                title={t("formShare.openLink")}
              >
                <IconExternalLink />
              </a>
            </Button>
          </span>
        </div>
        <div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-ms-2"
            onClick={() => setConfirmNewLink(true)}
          >
            {t("formShare.newLink")}
          </Button>
        </div>
      </section>

      <div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ms-2"
          disabled={openingAnswers}
          onClick={() => void seeAnswers()}
        >
          <IconTable aria-hidden />
          {t("formInline.seeAnswers")}
        </Button>
      </div>

      <AlertDialog open={confirmNewLink} onOpenChange={setConfirmNewLink}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("formShare.newLinkTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("formShare.newLinkDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("formShare.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => void save({ rotateLink: true })}>
              {t("formShare.newLinkConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
