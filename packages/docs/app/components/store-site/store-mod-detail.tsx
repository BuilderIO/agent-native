import { useT } from "@agent-native/core/client/i18n";
import { type ReactNode, useId, useState } from "react";
import { Link } from "react-router";

import { TabItem } from "../website-redesign/ds/tab-item";
import { apps } from "./store-content";
import {
  modDetail,
  type ModArtwork,
  type ModComparisonDetail,
} from "./store-mod-details";
import { useModCopy } from "./store-mods-copy";
import { modIcon, type Mod } from "./store-mods-data";
import { StoreActions } from "./store-open";
import { storeModPath } from "./store-pages";
import { useStorePath } from "./store-site-flag";
import { AppIcon, StoreScreenshot } from "./store-tiles";

export function ModCloseUp({
  detail,
  before = false,
  src = detail.screenshot,
}: {
  detail: ModArtwork;
  before?: boolean;
  src?: string;
}) {
  const { focus } = detail;
  if ("closeUps" in focus) {
    return (
      <span
        className="block overflow-hidden rounded-xl ring-1 ring-[var(--b-border-subtle)]"
        aria-hidden="true"
      >
        <img
          src={before ? focus.closeUps.before : focus.closeUps.after}
          width={focus.width}
          height={focus.height}
          className="block h-auto w-full"
          loading="lazy"
          decoding="async"
          alt=""
        />
      </span>
    );
  }
  const [x, y] = before && focus.before ? focus.before : focus.after;
  return (
    <span
      className="relative block w-full overflow-hidden rounded-xl ring-1 ring-[var(--b-border-subtle)]"
      style={{ aspectRatio: focus.width / focus.height }}
      aria-hidden="true"
    >
      <img
        src={src}
        width={detail.width}
        height={detail.height}
        loading="lazy"
        decoding="async"
        alt=""
        className="absolute h-auto max-w-none"
        style={{
          width: `${(100 * detail.width) / focus.width}%`,
          left: `${(-100 * x) / focus.width}%`,
          top: `${(-100 * y) / focus.height}%`,
        }}
      />
    </span>
  );
}

export function StoreModDetail({ mod }: { mod: Mod }) {
  const t = useT();
  const path = useStorePath();
  const copy = useModCopy();
  const detail = modDetail(mod);
  const app = apps.find((entry) => entry.id === mod.app);
  if (!detail || !app) return null;

  const name = copy.name(mod.id);

  const secondary = "id" in detail ? detail.secondary : undefined;
  const frames =
    "id" in detail && secondary
      ? ([
          {
            src: detail.screenshot,
            alt: t(`store.modGuides.${detail.id}.alt`, {
              defaultValue: detail.alt,
            }),
          },
          {
            src: secondary.screenshot,
            alt: t(`store.modGuides.${detail.id}.detailAlt`, {
              defaultValue: secondary.alt,
            }),
          },
        ] as const)
      : undefined;
  const sister = "id" in detail ? detail.sister : undefined;
  const sibling = sister && apps.find((entry) => entry.id === sister.app);
  return (
    <article className="flex min-w-0 flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-5">
        <div className="flex min-w-0 items-center gap-4">
          <img
            src={modIcon(mod)}
            alt=""
            width={56}
            height={56}
            loading="lazy"
            decoding="async"
            className="shrink-0 rounded-xl"
          />
          <div className="min-w-0">
            <h1 className="m-0 text-balance text-[length:var(--b-t-heading-3)] font-medium leading-tight tracking-[-0.035em]">
              {"id" in detail
                ? t(`store.modGuides.${detail.id}.task`, {
                    defaultValue: detail.task,
                  })
                : name}
            </h1>
            {"id" in detail && <span className="text-sm">{name} · </span>}
            <Link
              className="text-sm underline underline-offset-4"
              to={path(`/apps/store/${app.id}`)}
            >
              {app.name}
            </Link>
          </div>
        </div>
        <div className="flex min-w-0 flex-col items-start gap-2 lg:items-end">
          <StoreActions type="mod" id={mod.id} />
          {!("openApp" in mod) && (
            <p className="m-0 text-sm text-[var(--b-text-secondary)]">
              {t("store.modDetail.customize")}
            </p>
          )}
        </div>
      </header>
      {"id" in detail ? (
        <figure className="m-0 grid min-w-0 items-center gap-5 lg:grid-cols-[2fr_3fr] lg:gap-10">
          <figcaption className="flex min-w-0 max-w-prose flex-col items-start gap-4 lg:col-start-1 lg:row-start-1">
            <p className="m-0 text-base leading-relaxed">
              {t(`store.modGuides.${detail.id}.workflow`, {
                defaultValue: detail.workflow,
              })}
            </p>
            {mod.app === "univer" && (
              <p className="m-0 text-sm text-[var(--b-text-secondary)]">
                {t("store.univerLimit")}
              </p>
            )}
            {detail.discussion && (
              <a
                href={detail.discussion.url}
                className="text-sm underline underline-offset-4"
              >
                {t(`store.modGuides.${detail.id}.link`, {
                  defaultValue: detail.discussion.label,
                })}
              </a>
            )}
            {sister && sibling && (
              <Link
                to={path(storeModPath(sister))}
                className="inline-flex items-center gap-2 text-sm font-medium hover:underline"
              >
                <img
                  src={modIcon(sister)}
                  alt=""
                  width={24}
                  height={24}
                  loading="lazy"
                  decoding="async"
                  className="rounded-md"
                />
                {sibling.name} · {copy.name(sister.id)}
              </Link>
            )}
          </figcaption>
          <div className="min-w-0 lg:col-start-2 lg:row-start-1">
            <ComparisonTabs
              key={mod.id}
              name={name}
              enabled={!!detail.before}
              thumbnails={frames}
            >
              {(before) => {
                const frame = before
                  ? (detail.before ?? secondary ?? detail)
                  : detail;
                return (
                  <a
                    href={frame.screenshot}
                    className="relative block min-w-0 cursor-zoom-in rounded-xl"
                  >
                    <StoreScreenshot
                      hero
                      src={frame.screenshot}
                      width={frame.width}
                      height={frame.height}
                      alt={
                        frames?.[before ? 1 : 0].alt ??
                        t(
                          `store.modGuides.${detail.id}.${before ? "beforeAlt" : "alt"}`,
                          { defaultValue: frame.alt },
                        )
                      }
                      className="block h-auto w-full rounded-xl border border-solid border-[var(--b-border-subtle)]"
                    />
                    <HostBadge app={app} />
                  </a>
                );
              }}
            </ComparisonTabs>
          </div>
        </figure>
      ) : (
        <>
          <h2 className="m-0 max-w-prose text-balance text-2xl font-medium leading-tight">
            {copy.summary(mod.id)}
          </h2>
          <ModComparison key={mod.id} detail={detail} name={name} app={app} />
        </>
      )}
    </article>
  );
}

function HostBadge({ app }: { app: (typeof apps)[number] }) {
  return (
    <span className="pointer-events-none absolute bottom-0 left-0 translate-y-1/4 -translate-x-1/4 rounded-xl bg-[var(--b-bg-raised)] p-1 shadow-md">
      <AppIcon app={app} size={32} />
    </span>
  );
}

function ComparisonTabs({
  name,
  enabled = true,
  thumbnails,
  children,
}: {
  name: string;
  enabled?: boolean;
  thumbnails?:
    | readonly [{ src: string; alt: string }, { src: string; alt: string }]
    | undefined;
  children: (before: boolean) => ReactNode;
}) {
  const t = useT();
  const panel = useId();
  const [before, showBefore] = useState(false);
  if (thumbnails)
    return (
      <div className="flex min-w-0 flex-col gap-5">
        {children(before)}
        <div
          className="flex justify-center gap-3"
          role="group"
          aria-label={name}
        >
          {thumbnails.map(({ src, alt }, index) => (
            <button
              key={src}
              type="button"
              aria-pressed={before === (index === 1)}
              onClick={() => showBefore(index === 1)}
              className="cursor-pointer rounded-lg border border-solid border-[var(--b-border-subtle)] p-0.5 opacity-70 hover:opacity-100 aria-pressed:opacity-100 aria-pressed:outline aria-pressed:outline-offset-2"
            >
              <img
                src={src}
                alt={alt}
                width={80}
                height={50}
                className="block rounded-md"
                loading="lazy"
              />
            </button>
          ))}
        </div>
      </div>
    );
  if (!enabled) return children(false);
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div role="tablist" aria-label={name} className="flex self-start">
        <TabItem
          id={panel + "-before"}
          controls={panel}
          active={before}
          onClick={() => showBefore(true)}
        >
          {t("store.modDetail.before")}
        </TabItem>
        <TabItem
          id={panel + "-after"}
          controls={panel}
          active={!before}
          onClick={() => showBefore(false)}
        >
          {t("store.modDetail.after")}
        </TabItem>
      </div>
      <div
        id={panel}
        role="tabpanel"
        className="grid"
        aria-labelledby={panel + (before ? "-before" : "-after")}
      >
        {children(before)}
      </div>
    </div>
  );
}

function ModComparison({
  detail,
  name,
  app,
}: {
  detail: ModComparisonDetail;
  name: string;
  app: (typeof apps)[number];
}) {
  const t = useT();
  return (
    <figure className="m-0 flex flex-col gap-3">
      <figcaption className="max-w-prose text-base leading-relaxed">
        {t(`store.modDetail.${detail.key}`, {
          defaultValue: detail.workflow,
        })}
        {detail.key === "hyperframes" && (
          <span className="mt-2 block text-sm text-[var(--b-text-secondary)]">
            {t("store.modDetail.narrationExample")}
          </span>
        )}
        {detail.discussion && (
          <a
            href={detail.discussion.url}
            className="mt-2 block text-sm underline underline-offset-4"
          >
            {t(`store.modDetail.${detail.discussion.key}`)}
          </a>
        )}
      </figcaption>
      <ComparisonTabs name={name}>
        {(before) => {
          const description = t(
            `store.modImages.${detail.key}.${before ? "before" : "after"}`,
          );
          const step = before ? "before" : "screenshot";
          const shots = detail.otherTheme
            ? [
                { src: detail[step], theme: detail.theme },
                {
                  src: detail.otherTheme[step],
                  theme: detail.theme === "light" ? "dark" : "light",
                },
              ]
            : [{ src: detail[step], theme: undefined }];

          return shots.map(({ src, theme }) => (
            <a
              key={theme ?? "default"}
              href={src}
              className={`col-start-1 row-start-1 grid min-w-0 cursor-zoom-in items-center gap-4 rounded-xl md:grid-cols-[2fr_3fr] ${theme ? "theme-img-" + theme : ""}`}
            >
              <ModCloseUp detail={detail} src={src} before={before} />
              <span className="relative block min-w-0">
                <StoreScreenshot
                  hero={theme !== "dark"}
                  src={src}
                  width={detail.width}
                  height={detail.height}
                  alt={`${app.name} · ${description}`}
                  className="block h-auto w-full rounded-xl border border-solid border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)]"
                />
                <HostBadge app={app} />
              </span>
            </a>
          ));
        }}
      </ComparisonTabs>
    </figure>
  );
}
