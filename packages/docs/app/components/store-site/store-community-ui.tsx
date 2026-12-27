import { useT } from "@agent-native/core/client/i18n";
import { IconCheck, IconCopy } from "@tabler/icons-react";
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

function checkLine(passed: boolean, label: string, detail: string) {
  return (
    <div className="flex items-start gap-2">
      {passed ? (
        <IconCheck
          size={16}
          aria-hidden
          className="mt-0.5 shrink-0 text-[var(--b-text-primary)]"
        />
      ) : (
        <span
          aria-hidden="true"
          className="mt-[7px] size-1.5 shrink-0 rounded-full bg-[var(--b-text-secondary)]"
        />
      )}
      <span className="min-w-0">
        <b className="font-medium text-[var(--b-text-primary)]">{label}</b>
        <br />
        <span>{detail}</span>
      </span>
    </div>
  );
}

/**
 * The one checks summary for community listings and detail pages. Origin
 * (who published it) and checks (what was verified) stay separate lines,
 * and a scan is only ever described as pending when the server says so.
 */
export function CommunityChecks({ mod }: { mod: CommunityMod }) {
  const t = useT();
  const basicPassed = mod.checks.basic === "passed";
  const basicDetail = basicPassed
    ? t("store.community.basicPassedDetail", {
        defaultValue: "Passed for listing.",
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
              defaultValue: "No Agent-Native AI scan",
            });
  const explain =
    mod.checks.aiScan === "passed"
      ? t("store.community.checksExplainPassed", {
          defaultValue:
            "Basic checks passed for listing. Your connected agent checks the final changes before installation.",
        })
      : t("store.community.checksExplainNoAi", {
          defaultValue:
            "Basic checks passed for listing. Agent-Native hasn’t run an AI scan. Your connected agent checks the final changes before installation.",
        });
  return (
    <div className="flex max-w-[68ch] flex-col gap-3">
      <div className="grid gap-2.5 rounded-xl bg-[var(--b-bg-raised)] p-4 text-sm leading-relaxed text-[var(--b-text-secondary)]">
        {checkLine(
          basicPassed,
          t("store.community.basicChecks", {
            defaultValue: "Agent-Native · Basic checks",
          }),
          basicDetail,
        )}
        {checkLine(
          mod.checks.aiScan === "passed",
          t("store.community.aiCheck", {
            defaultValue: "Agent-Native · AI scan",
          }),
          aiDetail,
        )}
        <p className="m-0">{explain}</p>
      </div>
      <details className="text-sm text-[var(--b-text-secondary)]">
        <summary className="cursor-pointer">
          {t("store.community.howChecksWork", {
            defaultValue: "How checks work",
          })}
        </summary>
        <p className="m-0 mt-2 max-w-[68ch] leading-relaxed">
          {t("store.community.howChecksBody", {
            defaultValue:
              "These checks can miss harmful behavior. Your AI provider receives relevant code under your account’s terms. This check uses no tools and may count toward usage. The package and the final changes are checked again if either changes.",
          })}
        </p>
      </details>
    </div>
  );
}

export function CommunityHostWarning({ mod }: { mod: CommunityMod }) {
  const t = useT();
  const host = hostApp(mod.app);
  const text = mod.access.length
    ? t("store.community.hostWarningAccess", {
        defaultValue:
          "Only install this if you trust {{creator}}. This change can use {{access}} in {{app}}.",
        creator: mod.creator,
        access: mod.access.join(", "),
        app: host?.name ?? mod.app,
      })
    : t("store.community.hostWarning", {
        defaultValue: "Only install this if you trust {{creator}}.",
        creator: mod.creator,
      });
  return (
    <p className="m-0 max-w-[68ch] text-base leading-relaxed text-[var(--b-text-secondary)]">
      <b className="font-medium text-[var(--b-text-primary)]">{text}</b>{" "}
      {t("store.community.hostWarningBody", {
        defaultValue:
          "Desktop rechecks the final code before it runs, and you can remove the mod at any time.",
      })}
    </p>
  );
}

export function CommunityOrigin({ mod }: { mod: CommunityMod }) {
  const t = useT();
  return (
    <span>
      {t("store.community.byCreator", {
        defaultValue: "By {{creator}}",
        creator: mod.creator,
      })}
      {" · "}
      {t("store.community.community", { defaultValue: "Community" })}
      {" · "}
      {t("store.community.revision", {
        defaultValue: "Revision {{revision}}",
        revision: mod.revision,
      })}
    </span>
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
        className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-solid border-[var(--b-border-default)] px-3.5 py-1.5 text-sm font-medium text-[var(--b-text-primary)] hover:bg-[var(--b-bg-raised)] sm:min-h-0"
        onClick={() => void share()}
      >
        <IconCopy size={15} aria-hidden />
        {t("store.community.share", { defaultValue: "Copy link" })}
      </button>
      <span role="status" className="text-sm text-[var(--b-text-secondary)]">
        {copied === undefined
          ? null
          : copied
            ? t("store.community.copied", { defaultValue: "Link copied" })
            : t("store.community.copyFailed", {
                defaultValue: "Copy the link from your address bar.",
              })}
      </span>
    </span>
  );
}

export function CommunityHostLink({ mod }: { mod: CommunityMod }) {
  const path = useStorePath();
  const host = hostApp(mod.app);
  if (!host) return null;
  return (
    <Link
      className="mt-1 inline-flex items-center gap-1.5 text-sm text-[var(--b-text-secondary)] underline-offset-4 hover:underline"
      to={path("/apps/store/" + host.id)}
    >
      <AppIcon app={host} size={18} />
      {host.name}
    </Link>
  );
}
