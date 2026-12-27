import { useT } from "@agent-native/core/client/i18n";
import {
  IconCheck,
  IconCopy,
  IconMinus,
  IconChevronDown,
} from "@tabler/icons-react";
import { useState } from "react";
import { Link } from "react-router";

import { copyText } from "../website-redesign/ds/clipboard";
import { communityModPath, type CommunityMod } from "./store-community-mods";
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
export function CommunityChecks({ mod }: { mod: CommunityMod }) {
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
          defaultValue: "Agent-Native AI scan passed",
        })
      : mod.checks.aiScan === "failed"
        ? t("store.community.aiFailed", {
            defaultValue: "Agent-Native AI scan found problems",
          })
        : mod.checks.aiScan === "pending"
          ? t("store.community.aiPending", {
              defaultValue: "Agent-Native AI scan pending",
            })
          : t("store.community.aiNotRun", {
              defaultValue: "No AI review was run.",
            });
  return (
    <div className="grid gap-2 text-sm leading-relaxed text-[var(--b-text-secondary)]">
      <details className="group">
        <summary className="inline-flex min-h-8 cursor-pointer list-none items-center gap-1 font-medium text-[var(--b-text-primary)] [&::-webkit-details-marker]:hidden">
          {t("store.community.howChecksWork", {
            defaultValue: "How checks work",
          })}
          <IconChevronDown
            size={15}
            aria-hidden
            className="group-open:rotate-180"
          />
        </summary>
        {mod.app === "t3" && mod.access.length > 0 && (
          <p className="m-0">
            {t("store.community.hostWarningAccess", {
              app: "T3 Code",
              access: mod.access.join(", "),
            })}
          </p>
        )}
        {checkLine(basicPassed, basicDetail)}
        {checkLine(mod.checks.aiScan === "passed", aiDetail)}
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
      </details>
    </div>
  );
}

export function CommunityHostWarning({ mod }: { mod: CommunityMod }) {
  const t = useT();
  const host = hostApp(mod.app);
  const text =
    mod.app === "t3"
      ? t("store.community.t3Access")
      : mod.access.length
        ? t("store.community.hostWarningAccess", {
            defaultValue: "This mod can use {{access}} in {{app}}.",
            access: mod.access.join(", "),
            app: host?.name ?? mod.app,
          })
        : t("store.community.hostWarning", {
            defaultValue: "This mod runs with the same access as {{app}}.",
            app: host?.name ?? mod.app,
          });
  return (
    <p className="m-0 max-w-[68ch] text-sm leading-relaxed text-[var(--b-text-secondary)]">
      {text}
    </p>
  );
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
          rel="noreferrer"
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
export function ShareCommunityMod({ slug }: { slug: string }) {
  const t = useT();
  const [copied, setCopied] = useState<boolean>();
  const path = useStorePath();
  const href = path(communityModPath({ slug }));
  async function share() {
    const url =
      typeof window === "undefined" ? href : window.location.origin + href;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: "Agent-Native", url });
        setCopied(true);
        return;
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
    }
    setCopied(await copyText(url));
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        className="inline-flex items-center gap-1 cursor-pointer hover:underline"
        onClick={() => void share()}
      >
        <IconCopy size={15} aria-hidden />
        {t("store.community.share", { defaultValue: "Copy link" })}
      </button>
      {copied !== undefined && (
        <span role="status" className="text-sm text-[var(--b-text-secondary)]">
          {copied
            ? t("store.community.copied", { defaultValue: "Link copied" })
            : t("store.community.copyFailed", {
                defaultValue: "Copy the link from your address bar.",
              })}
        </span>
      )}
    </span>
  );
}

export function CommunityHostLink({ mod }: { mod: CommunityMod }) {
  const path = useStorePath();
  const host = hostApp(mod.app);
  if (!host) return null;
  return (
    <Link
      className="inline-flex items-center gap-1.5 text-sm text-[var(--b-text-secondary)] underline-offset-4 hover:underline"
      to={path("/apps/store/" + host.id)}
    >
      {(mod.icon || mod.iconName) && <AppIcon app={host} size={18} />}
      {host.name}
    </Link>
  );
}
