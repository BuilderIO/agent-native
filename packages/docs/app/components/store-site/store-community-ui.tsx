import { useT } from "@agent-native/core/client/i18n";
import {
  IconCheck,
  IconLink,
  IconBrandGithub,
  IconWorld,
  IconFlag,
  IconCode,
  IconShield,
  IconX,
  IconMinus,
  IconChevronDown,
} from "@tabler/icons-react";
import { type ReactElement, useId, useState } from "react";
import { Link } from "react-router";

import {
  Dialog,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "../ui/dialog";
import {
  Tooltip,
  TooltipTrigger,
  TooltipProvider,
  TooltipContent,
} from "../ui/tooltip";
import { copyText } from "../website-redesign/ds/clipboard";
import { useSnackbar } from "../website-redesign/ds/snackbar";
import { ModChanges } from "./store-community-changes";
import {
  communityModPath,
  isRepoHostMod,
  type CommunityMod,
} from "./store-community-mods";
import { ReportCommunityMod } from "./store-community-report";
import { CommunityTrust } from "./store-community-trust";
import { hostApp } from "./store-mod-hosts";
import { useStorePath } from "./store-site-flag";
import { AppIcon } from "./store-tiles";

/** The supported-host rule shared by listings, search, and detail pages. */
export function communityHostName(appId: string): string | undefined {
  return hostApp(appId)?.name;
}

function checkLine(passed: boolean, detail: string) {
  const Icon = passed ? IconCheck : IconMinus;
  return (
    <div className="flex items-center gap-2">
      <Icon size={16} aria-hidden className="shrink-0" />
      {detail}
    </div>
  );
}
function CheckResults({ mod }: { mod: CommunityMod }) {
  const t = useT();
  const basicPassed = mod.checks.basic === "passed";
  const basicDetail = basicPassed
    ? t("store.community.basicPassedDetail", {
        defaultValue: "Basic checks passed",
      })
    : mod.checks.basic === "failed"
      ? t("store.community.basicFailed", {
          defaultValue: "Basic checks failed",
        })
      : mod.checks.basic === "pending"
        ? t("store.community.basicPending", {
            defaultValue: "Basic checks pending",
          })
        : t("store.community.basicNotRun", {
            defaultValue: "Basic checks not run",
          });
  const aiDetail =
    mod.checks.aiScan === "passed"
      ? t("store.community.aiPassed", {
          defaultValue: "AI found no obvious security issues in the code.",
        })
      : mod.checks.aiScan === "failed"
        ? t("store.community.aiFailed", {
            defaultValue: "Agent-Native AI scan found problems",
          })
        : mod.checks.aiScan === "pending"
          ? t("store.community.aiPending", {
              defaultValue: "Agent-Native AI scan pending",
            })
          : null;
  return (
    <div className="grid gap-2 pt-2 leading-relaxed">
      {mod.app === "t3" && (
        <p className="m-0">{t("store.community.t3Access")}</p>
      )}
      {mod.access.length > 0 && (
        <p className="m-0">
          {t("store.community.hostWarningAccess", {
            app: hostApp(mod.app)?.name ?? mod.app,
            access: mod.access.join(", "),
          })}
        </p>
      )}
      {checkLine(basicPassed, basicDetail)}
      {aiDetail && checkLine(mod.checks.aiScan === "passed", aiDetail)}
      <p className="m-0 mt-2 max-w-[68ch] leading-relaxed">
        {t("store.community.howChecksBody", {
          defaultValue:
            "Checks can miss harmful code. A mod can use the same files, accounts and tools as its app. Removing it cannot undo actions it already took.",
        })}
      </p>
      <p className="m-0 mt-3 font-mono text-xs">
        {t("store.community.revision", {
          defaultValue: "Revision {{revision}}",
          revision: mod.revision.slice(0, 8),
        })}
      </p>
    </div>
  );
}

export function CommunityHostWarning({ mod }: { mod: CommunityMod }) {
  return <CommunityTrust owner={mod.creator} href={mod.creatorUrl} />;
}

export function CommunityOrigin({ mod }: { mod: CommunityMod }) {
  const t = useT();
  const creator = t("store.community.byCreator", {
    defaultValue: "By {{creator}}",
    creator: "@" + mod.creator,
  });
  return (
    <>
      {mod.creatorUrl ? (
        <a
          href={mod.creatorUrl}
          target="_blank"
          rel="ugc nofollow noopener noreferrer"
          className="text-inherit underline underline-offset-4"
        >
          {creator}
        </a>
      ) : (
        creator
      )}
      <span>·</span>
      {t("store.community.community", { defaultValue: "Community" })}
    </>
  );
}

const action =
  "inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-[var(--b-radius)] hover:bg-[var(--b-action-secondary-hover)] hover:text-[var(--b-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 sm:size-9";
function Hint({ label, children }: { label: string; children: ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent
        side="bottom"
        collisionPadding={12}
        className="builder-brand-tokens border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] text-[var(--b-text-primary)]"
      >
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

export function CommunityActions({ mod }: { mod: CommunityMod }) {
  const t = useT();
  const notify = useSnackbar();
  const path = useStorePath();
  const checksId = useId();
  const [expanded, setExpanded] = useState(false);
  const checks = t("store.community.securityChecks");
  const code = t("store.community.viewChanges");
  const source = t("store.community.source");
  const copy = t("store.community.share");
  const report = t("store.report.button");
  const homepage = t("store.community.homepage");
  async function copyLink() {
    const url = new URL(path(communityModPath(mod)), window.location.origin);
    if (await copyText(url.href)) notify(t("store.community.copied"));
    else
      notify(t("store.community.copyFailed"), <IconX size={16} aria-hidden />);
  }
  return (
    <TooltipProvider delayDuration={200} disableHoverableContent>
      <div className="@container w-full">
        <div className="flex items-center justify-between">
          <Hint label={checks}>
            <button
              type="button"
              aria-label={checks}
              aria-expanded={expanded}
              aria-controls={checksId}
              onClick={() => setExpanded(!expanded)}
              className="inline-flex min-h-10 min-w-10 cursor-pointer items-center gap-1.5 text-start font-medium hover:text-[var(--b-text-primary)] focus-visible:outline-2"
            >
              <IconShield size={17} aria-hidden className="shrink-0" />
              <span className="hidden @min-[330px]:inline">{checks}</span>
              <IconChevronDown
                size={14}
                aria-hidden
                className={expanded ? "shrink-0 rotate-180" : "shrink-0"}
              />
            </button>
          </Hint>
          <div className="flex shrink-0 items-center">
            {mod.patchUrl && (
              <Dialog>
                <Hint label={code}>
                  <DialogTrigger className={action} aria-label={code}>
                    <IconCode size={19} aria-hidden />
                  </DialogTrigger>
                </Hint>
                <DialogContent className="builder-brand-tokens flex max-h-[max(88dvh,20rem)] max-w-[860px]! flex-col rounded-2xl border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] p-4 text-[var(--b-text-primary)] shadow-xl sm:p-6">
                  <header className="mb-4 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <DialogTitle className="m-0 text-lg font-medium wrap-anywhere">
                        {mod.name}
                      </DialogTitle>
                      <DialogDescription className="m-0 mt-1 text-sm text-[var(--b-text-secondary)]">
                        {code} ·{" "}
                        {t("store.community.revision", {
                          revision: mod.revision.slice(0, 8),
                        })}
                      </DialogDescription>
                    </div>
                    <DialogClose
                      aria-label={t("search.close")}
                      className={action}
                    >
                      <IconX size={19} aria-hidden />
                    </DialogClose>
                  </header>
                  <ModChanges key={mod.patchUrl} url={mod.patchUrl} />
                </DialogContent>
              </Dialog>
            )}
            {mod.sourceUrl && (
              <Hint label={source}>
                <a
                  className={action}
                  href={mod.sourceUrl}
                  target="_blank"
                  rel="ugc nofollow noopener noreferrer"
                  aria-label={source}
                >
                  <IconBrandGithub size={18} aria-hidden />
                </a>
              </Hint>
            )}
            {mod.homepage && (
              <Hint label={homepage}>
                <a
                  className={action}
                  href={mod.homepage}
                  target="_blank"
                  rel="ugc nofollow noopener noreferrer"
                  aria-label={homepage}
                >
                  <IconWorld size={18} aria-hidden />
                </a>
              </Hint>
            )}
            <Hint label={copy}>
              <button
                type="button"
                className={action}
                aria-label={copy}
                onClick={() => void copyLink()}
              >
                <IconLink size={18} aria-hidden />
              </button>
            </Hint>
            <Tooltip>
              <ReportCommunityMod mod={mod}>
                <TooltipTrigger aria-label={report} className={action}>
                  <IconFlag size={18} aria-hidden />
                </TooltipTrigger>
              </ReportCommunityMod>
              <TooltipContent
                side="bottom"
                collisionPadding={12}
                className="builder-brand-tokens border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] text-[var(--b-text-primary)]"
              >
                {report}
              </TooltipContent>
            </Tooltip>
          </div>
        </div>
        <div id={checksId} hidden={!expanded}>
          <CheckResults mod={mod} />
        </div>
      </div>
    </TooltipProvider>
  );
}

export function CommunityHostLink({ mod }: { mod: CommunityMod }) {
  const t = useT();
  const path = useStorePath();
  const host = hostApp(mod.app);
  if (!host) {
    // No official page: name the app by its GitHub repository.
    if (!mod.target || !isRepoHostMod(mod)) return null;
    return (
      <a
        className="inline-flex items-center gap-1.5 text-sm text-[var(--b-text-secondary)] underline-offset-4 hover:underline"
        href={"https://github.com/" + mod.target.repo}
        target="_blank"
        rel="ugc nofollow noopener noreferrer"
      >
        <IconBrandGithub size={18} aria-hidden className="shrink-0" />
        {t("store.modDetail.forApp", { app: mod.target.repo })}
      </a>
    );
  }
  return (
    <Link
      className="inline-flex items-center gap-1.5 text-sm text-[var(--b-text-secondary)] underline-offset-4 hover:underline"
      to={path("/apps/store/" + host.id)}
    >
      {(mod.icon || mod.iconName) && <AppIcon app={host} size={18} />}
      {t("store.modDetail.forApp", { app: host.name })}
    </Link>
  );
}
