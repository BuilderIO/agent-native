import { useT } from "@agent-native/core/client/i18n";
import { IconBrandAppleFilled } from "@tabler/icons-react";
import { useId, useState } from "react";
import { Link } from "react-router";

import { TabItem } from "../website-redesign/ds/tab-item";
import { apps } from "./store-content";
import { modDetail, type ModArtwork } from "./store-mod-details";
import { useModCopy } from "./store-mods-copy";
import { modIcon, type Mod } from "./store-mods-data";
import { OpenInApp } from "./store-open";
import { useStorePath } from "./store-site-flag";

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
  const panel = useId();
  const [beforeId, showBefore] = useState<string>();
  const detail = modDetail(mod);
  const app = apps.find((entry) => entry.id === mod.app);
  if (!detail || !app) return null;

  const before = beforeId === mod.id;
  const name = copy.name(mod.id);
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
              {name}
            </h1>
            <Link
              className="text-sm hover:underline"
              to={path(`/apps/store/${app.id}`)}
            >
              {detail.alternative
                ? t("store.modDetail.alternative", {
                    app: app.name,
                    product: detail.alternative,
                  })
                : app.name}
            </Link>
          </div>
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-x-5 gap-y-3">
          <OpenInApp type="mod" id={mod.id} />
          <Link
            className="inline-flex items-center gap-2 text-sm font-medium hover:underline"
            to={path("/download")}
          >
            <IconBrandAppleFilled size={16} aria-hidden="true" />
            {t("store.download")}
          </Link>
        </div>
      </header>
      <p className="m-0 max-w-prose text-xl">{copy.summary(mod.id)}</p>
      <figure className="m-0 flex flex-col gap-3">
        <div role="tablist" aria-label={name} className="flex self-start">
          <TabItem
            id={panel + "-before"}
            controls={panel}
            active={before}
            onClick={() => showBefore(mod.id)}
          >
            {t("store.modDetail.before")}
          </TabItem>
          <TabItem
            id={panel + "-after"}
            controls={panel}
            active={!before}
            onClick={() => showBefore(undefined)}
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
          {shots.map(({ src, theme }) => (
            <a
              key={theme ?? "default"}
              href={src}
              className={`col-start-1 row-start-1 grid min-w-0 cursor-zoom-in items-center gap-4 rounded-xl md:grid-cols-[2fr_3fr] ${theme ? "theme-img-" + theme : ""}`}
            >
              <ModCloseUp detail={detail} src={src} before={before} />
              <img
                src={src}
                width={detail.width}
                height={detail.height}
                loading="lazy"
                decoding="async"
                alt={`${app.name} · ${description}`}
                className="block h-auto w-full rounded-xl border border-solid border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)]"
              />
            </a>
          ))}
        </div>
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
      </figure>
      <p className="m-0 max-w-prose text-sm text-[var(--b-text-secondary)]">
        {t("store.modDetail.customize")}
      </p>
    </article>
  );
}
