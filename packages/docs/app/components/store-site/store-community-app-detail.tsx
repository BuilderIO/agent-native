import { useT } from "@agent-native/core/client/i18n";
import {
  IconArrowLeft,
  IconArrowUpRight,
  IconBrandGithub,
  IconFlag,
  IconLink,
  IconX,
} from "@tabler/icons-react";
import { Link } from "react-router";

import { copyText } from "../website-redesign/ds/clipboard";
import { useSnackbar } from "../website-redesign/ds/snackbar";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { storePanel } from "./store-browse";
import { TerminalInstall } from "./store-command";
import {
  communityAppInstallCommand,
  communityAppPath,
  reportCommunityApp,
  useCommunityApps,
  type CommunityAppListing,
} from "./store-community-apps";
import { ReportCommunityListing } from "./store-community-report";
import { CommunityTrust } from "./store-community-trust";
import {
  StoreInstallCount,
  communityStoreInstallItem,
} from "./store-install-count";
import { StoreDisclaimer } from "./store-parts";
import { useStorePath } from "./store-site-flag";
import { FeatureCard, promoGrid, rowGrid, StoreRow } from "./store-tiles";

const externalRel = "ugc nofollow noopener noreferrer";

export function CommunityAppIcon({
  app,
  size = 52,
}: {
  app: Pick<CommunityAppListing, "icon">;
  size?: number;
}) {
  if (app.icon) {
    return (
      <img
        loading="lazy"
        decoding="async"
        src={app.icon}
        width={size}
        height={size}
        alt=""
        className="shrink-0 rounded-[22%] object-cover ring-1 ring-[var(--b-border-subtle)]"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-[22%] bg-[var(--b-bg-raised)] text-[var(--b-text-secondary)] ring-1 ring-[var(--b-border-subtle)]"
      style={{ width: size, height: size }}
    >
      <IconBrandGithub size={Math.round(size * 0.56)} />
    </span>
  );
}

export function CommunityAppRows({
  list,
}: {
  list: readonly CommunityAppListing[];
}) {
  const t = useT();
  const path = useStorePath();
  if (!list.length) return null;
  const community = t("store.community.community", {
    defaultValue: "Community",
  });
  return (
    <div data-community-app-rows="" className={rowGrid}>
      {list.map((app) => {
        const byOwner = t("store.community.byCreator", {
          defaultValue: "By {{creator}}",
          creator: "@" + app.owner,
        });
        return (
          <StoreRow
            key={app.id}
            to={path(communityAppPath(app))}
            icon={<CommunityAppIcon app={app} size={52} />}
            name={app.name}
            summary={
              <>
                {app.description && (
                  <span className="block">{app.description}</span>
                )}
                <span className="mt-1 block text-sm">
                  {byOwner} · {community}
                </span>
              </>
            }
            action={t("store.viewDetails")}
          />
        );
      })}
    </div>
  );
}

export function CommunityAppCards({
  list,
}: {
  list: readonly CommunityAppListing[];
}) {
  const t = useT();
  const path = useStorePath();
  if (!list.length) return null;
  const community = t("store.community.community", {
    defaultValue: "Community",
  });
  return (
    <div data-community-app-cards="" className={promoGrid}>
      {list.map((app) => {
        const byOwner = t("store.community.byCreator", {
          defaultValue: "By {{creator}}",
          creator: "@" + app.owner,
        });
        return (
          <FeatureCard
            key={app.id}
            to={path(communityAppPath(app))}
            name={app.name}
            summary={app.description}
            icon={<CommunityAppIcon app={app} size={52} />}
            image={app.tiles[0]}
            note={{ text: `${byOwner} · ${community}` }}
            action={t("store.viewDetails")}
          />
        );
      })}
    </div>
  );
}

const actionLink =
  "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[var(--b-radius)] px-2.5 text-sm font-medium text-[var(--b-text-secondary)] no-underline hover:bg-[var(--b-action-secondary-hover)] hover:text-[var(--b-text-primary)] hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-1 sm:min-h-9";

export function CommunityAppDetail({ app }: { app: CommunityAppListing }) {
  const t = useT();
  const path = useStorePath();
  const notify = useSnackbar();
  const command = communityAppInstallCommand(app);
  const byOwner = t("store.community.byCreator", {
    defaultValue: "By {{creator}}",
    creator: "@" + app.owner,
  });
  const community = t("store.community.community", {
    defaultValue: "Community",
  });
  const sourceLabel = t("store.community.source", {
    defaultValue: "View source on GitHub",
  });
  const shareLabel = t("store.community.share", {
    defaultValue: "Copy link",
  });
  const reportLabel = t("store.report.button", { defaultValue: "Report" });

  async function copyLink() {
    const url = new URL(path(communityAppPath(app)), window.location.origin);
    if (await copyText(url.href)) notify(t("store.community.copied"));
    else
      notify(t("store.community.copyFailed"), <IconX size={16} aria-hidden />);
  }

  return (
    <article className="flex min-w-0 flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 items-center gap-4">
          <CommunityAppIcon app={app} size={64} />
          <div className="min-w-0">
            <h1 className="m-0 text-balance text-[length:var(--b-t-heading-3)] font-medium leading-tight tracking-[-0.035em] wrap-anywhere">
              {app.name}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--b-text-secondary)]">
              <a
                href={app.ownerUrl}
                target="_blank"
                rel={externalRel}
                className="text-inherit underline underline-offset-4 hover:text-[var(--b-text-primary)]"
              >
                {byOwner}
              </a>
              <span aria-hidden="true">·</span>
              <span>{community}</span>
              <StoreInstallCount
                kind="app"
                item={communityStoreInstallItem(app.id)}
                prefix="·"
              />
              <span aria-hidden="true">·</span>
              <a
                href={app.sourceUrl}
                target="_blank"
                rel={externalRel}
                className="inline-flex items-center gap-1 text-inherit underline underline-offset-4 hover:text-[var(--b-text-primary)]"
              >
                <IconBrandGithub size={15} aria-hidden="true" />
                {app.repo}
                <IconArrowUpRight size={13} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
        <div className="max-w-full sm:ms-auto">
          <TerminalInstall beside={false} command={command} />
        </div>
      </header>

      {app.tiles.length > 0 && (
        <div
          className={
            app.tiles.length > 1
              ? "grid min-w-0 gap-4 md:grid-cols-2"
              : "min-w-0"
          }
        >
          {app.tiles.map((src, index) => (
            <div
              key={src + index}
              className="overflow-hidden rounded-xl border border-solid border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)]"
            >
              <img
                src={src}
                alt={
                  app.tiles.length > 1
                    ? `${app.name} ${index + 1}/${app.tiles.length}`
                    : app.name
                }
                loading={index === 0 ? "eager" : "lazy"}
                decoding="async"
                className="block h-auto w-full object-cover object-top"
              />
            </div>
          ))}
        </div>
      )}

      {app.description && (
        <p className="m-0 max-w-[68ch] text-base leading-relaxed text-[var(--b-text-secondary)] wrap-anywhere">
          {app.description}
        </p>
      )}

      <div className="flex max-w-[68ch] flex-col gap-3 border-t border-solid border-[var(--b-border-subtle)] pt-4 text-sm text-[var(--b-text-secondary)]">
        <CommunityTrust owner={app.owner} href={app.ownerUrl} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs">
            {t("store.community.revision", {
              defaultValue: "Revision {{revision}}",
              revision: app.revision.slice(0, 8),
            })}
          </span>
          <div className="flex flex-wrap items-center gap-1">
            <a
              href={app.sourceUrl}
              target="_blank"
              rel={externalRel}
              className={actionLink}
            >
              <IconBrandGithub size={16} aria-hidden="true" />
              {sourceLabel}
            </a>
            <button
              type="button"
              className={actionLink}
              onClick={() => void copyLink()}
            >
              <IconLink size={16} aria-hidden="true" />
              {shareLabel}
            </button>
            <ReportCommunityListing
              target={app}
              onReport={reportCommunityApp}
              titleKey="store.report.appTitle"
              titleDefault="Report this app"
              sentBodyKey="store.report.appSentBody"
              sentBodyDefault="We’ll review this revision. Reporting doesn’t change your installed copy; remove the app in Agent-Native if you don’t want to keep it."
            >
              <button type="button" className={actionLink}>
                <IconFlag size={16} aria-hidden="true" />
                {reportLabel}
              </button>
            </ReportCommunityListing>
          </div>
        </div>
      </div>
    </article>
  );
}

/**
 * Resolves a community app slug under /apps/store/<slug> after hydration.
 * Unknown slugs stay a plain 404.
 */
export function StoreCommunityAppDetailPage({ slug }: { slug: string }) {
  const t = useT();
  const storePath = useStorePath();
  const feed = useCommunityApps();

  let content;
  if (feed.status === "loading") {
    content = (
      <div aria-busy="true" className="flex flex-col gap-6">
        <p role="status" className="m-0 text-[var(--b-text-secondary)]">
          {t("store.community.appsLoading", {
            defaultValue: "Loading community apps…",
          })}
        </p>
        <div className="flex items-center gap-4" aria-hidden="true">
          <div className="size-16 shrink-0 animate-pulse rounded-[22%] bg-[var(--b-bg-raised)]" />
          <div className="flex flex-col gap-2">
            <div className="h-7 w-52 max-w-[60vw] animate-pulse rounded-md bg-[var(--b-bg-raised)]" />
            <div className="h-4 w-44 max-w-[50vw] animate-pulse rounded-md bg-[var(--b-bg-raised)]" />
          </div>
        </div>
      </div>
    );
  } else if (feed.status === "error") {
    content = (
      <div className="flex flex-col items-start gap-3">
        <h1 className="m-0 text-balance text-[length:var(--b-t-heading-3)] font-medium leading-tight">
          {t("store.community.appsLoadErrorTitle", {
            defaultValue: "Community apps aren’t loading",
          })}
        </h1>
        <p className="m-0 max-w-[68ch] text-base leading-relaxed text-[var(--b-text-secondary)]">
          {t("store.community.appsLoadError", {
            defaultValue:
              "Community apps aren’t loading right now. Official apps still work.",
          })}
        </p>
        <button
          type="button"
          onClick={feed.retry}
          className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-solid border-[var(--b-border-default)] px-3.5 py-1.5 text-sm font-medium hover:bg-[var(--b-bg-raised)] sm:min-h-0"
        >
          {t("store.community.retry", { defaultValue: "Try again" })}
        </button>
      </div>
    );
  } else {
    const app = feed.apps.find((entry) => entry.slug === slug);
    content = app ? <CommunityAppDetail app={app} /> : <h1>404</h1>;
  }

  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges">
        <GridInner className={storePanel}>
          <Link
            data-an-prefetch="viewport"
            className="inline-flex w-fit items-center gap-2 text-sm"
            to={storePath("/apps")}
          >
            <IconArrowLeft size={16} aria-hidden className="rtl:rotate-180" />
            {t("store.all")}
          </Link>
          {content}
        </GridInner>
      </PageSection>
      <StoreDisclaimer />
    </div>
  );
}
