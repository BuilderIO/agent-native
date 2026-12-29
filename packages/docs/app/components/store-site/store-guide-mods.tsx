import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import { IconArrowRight } from "@tabler/icons-react";
import { useState } from "react";
import { Link } from "react-router";

import { modGuide } from "./store-comparison";
import { Customization } from "./store-customization";
import { Highlights, stripHighlights } from "./store-highlights";
import { modDetail } from "./store-mod-details";
import { hostApp } from "./store-mod-hosts";
import { modIntro, modTarget } from "./store-mod-ideas";
import { type GuideExample, guideModSelection } from "./store-mod-order";
import { AppBadge, ModRows, type ModSummaries } from "./store-mod-rows";
import { useModCopy } from "./store-mods-copy";
import { isReleasedMod, modsForApp, type Mod } from "./store-mods-data";
import { MakeModAction, StoreActions } from "./store-open";
import { modHref, modsHub } from "./store-pages";
import { formatPerformanceList } from "./store-performance-reading";
import { PictureLink } from "./store-picture-dialog";
import { useStorePath } from "./store-site-flag";
import { StoreVideo } from "./store-video";

type Host = { id: string; name: string };
function FeaturedMod({
  example,
  host,
  summary,
}: {
  example: GuideExample;
  host?: string | undefined;
  summary?: string | undefined;
}) {
  const path = useStorePath();
  const copy = useModCopy();
  const { mod, clip, src } = example;
  const name = copy.name(mod.id);
  const t = useT();
  const english = (useOptionalLocale()?.locale ?? "en-US") === "en-US";
  const detail = modDetail(mod);
  const benefit =
    detail && "task" in detail
      ? t(`store.modGuides.${mod.id}.task`, { defaultValue: detail.task })
      : undefined;
  const description =
    summary && summary !== benefit ? summary : copy.summary(mod.id);
  const visual =
    clip?.alone?.alt ?? ("resultAlt" in mod ? mod.resultAlt : undefined);
  const alt =
    (clip?.alone && copy.demo(mod.id, clip.alone.alt)) ||
    (english && visual) ||
    stripHighlights(description) ||
    name;
  return (
    <article
      id={"mod-" + mod.id}
      className="flex min-w-0 scroll-mt-32 flex-col gap-4"
    >
      <div className="flex aspect-[8/5] w-full items-center justify-center overflow-hidden rounded-xl bg-[var(--b-bg-raised)] ring-1 ring-[var(--b-border-subtle)]">
        {clip ? (
          <div
            className="flex h-full max-w-full items-center"
            style={{ aspectRatio: clip.width / clip.height }}
          >
            <StoreVideo
              clip={clip}
              poster={src}
              posterWidth={clip.alone ? Math.min(800, clip.width) : clip.width}
              alt={alt}
              zoom
              sizes="(min-width: 1280px) 600px, (min-width: 768px) 46vw, 92vw"
            />
          </div>
        ) : (
          <PictureLink
            href={src}
            alt={alt}
            className="block size-full cursor-zoom-in"
          >
            <img
              src={src}
              alt={alt}
              loading="lazy"
              decoding="async"
              className="block size-full object-contain"
              {...("width" in mod
                ? { width: mod.width, height: mod.height }
                : {})}
            />
          </PictureLink>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
        {host && (
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--b-text-secondary)]">
            <AppBadge app={mod.app} size={24} />
            {host}
          </div>
        )}
        <h3 className="m-0 text-xl font-medium tracking-tight">
          <Link
            to={modHref(path, mod)}
            className="text-[var(--b-text-primary)] underline-offset-4 hover:underline!"
          >
            {benefit && benefit !== name && (
              <span className="mb-1 block text-sm font-normal tracking-normal text-[var(--b-text-secondary)]">
                {name}
              </span>
            )}
            {benefit || name}{" "}
            <IconArrowRight
              className="inline rtl:rotate-180"
              size={18}
              aria-hidden
            />
          </Link>
        </h3>
        <p className="m-0 max-w-[58ch] leading-relaxed text-[var(--b-text-secondary)]">
          <Highlights text={description} />
        </p>
        <div className="mt-auto pt-2">
          <StoreActions type="mod" id={mod.id} align="start" outline />
        </div>
      </div>
    </article>
  );
}

type GuideModsProps = {
  hosts: readonly Host[];
  list: readonly Mod[];
  used?: ReadonlySet<string> | undefined;
  summaries?: ModSummaries | undefined;
  prompt?: string | undefined;
  primaryId?: string | undefined;
};

export function ComparisonCustomization({
  names,
  modAppIds,
  optionName,
  ...props
}: {
  names: readonly string[];
  modAppIds: readonly string[];
  optionName: (app: Host) => string;
} & Partial<
  Pick<GuideModsProps, "list" | "summaries" | "primaryId" | "prompt">
>) {
  const [filter, setFilter] = useState("");
  const list = props.list ?? modAppIds.flatMap(modsForApp);
  const available = [...new Set(modAppIds)].flatMap((id) => {
    const host = hostApp(id);
    return host && list.some((mod) => mod.app === id && isReleasedMod(mod))
      ? [host]
      : [];
  });
  return (
    <>
      {names.length > 0 && (
        <Customization
          names={names}
          modLinks={
            new Map(
              available.map((host) => [
                optionName(host),
                { href: "#editor-mods", onClick: () => setFilter(host.id) },
              ]),
            )
          }
        />
      )}
      <GuideMods
        {...props}
        hosts={available}
        list={list}
        filter={filter}
        onFilter={setFilter}
      />
    </>
  );
}

export function GuideMods({
  hosts: available,
  list,
  used,
  summaries,
  filter,
  onFilter,
  prompt,
  primaryId,
}: GuideModsProps & {
  filter?: string;
  onFilter?: (id: string) => void;
}) {
  const t = useT();
  const path = useStorePath();
  const locale = useOptionalLocale()?.locale ?? "en-US";
  const first = available.at(0);
  if (!first) return null;
  const single = available.length === 1 ? first : undefined;
  const { featured, rows } = guideModSelection(
    available.map((host) => host.id),
    list,
    used,
  );
  if (!featured.length && !rows.length) return null;
  const filters = available.filter(({ id }) =>
    rows.some((mod) => mod.app === id),
  );
  const selected =
    filters.length > 1 ? filters.find(({ id }) => id === filter) : undefined;
  const primary = available.find((host) => host.id === primaryId) ?? first;
  const title = single
    ? t("reviewMods.further", { name: single.name })
    : t("reviewMods.across");
  const editable = available.filter((host) => modTarget(host.id));
  const canAsk = editable.length > 0;
  const intro = canAsk
    ? t("reviewMods.agent", {
        name: formatPerformanceList(
          editable.map((host) => host.name),
          locale,
        ),
      })
    : modIntro(primary.id, primary.name, t);
  const examplePrompt =
    primary.id === primaryId && modTarget(primary.id) ? prompt : undefined;
  return (
    <section
      id={onFilter ? undefined : "mods"}
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-10 md:pt-12"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id={onFilter ? "editor-mods" : undefined}
          className="m-0 scroll-mt-32 text-2xl font-medium tracking-tight"
        >
          {title}
        </h2>
        <Link
          to={path(modsHub.path, single ? "?app=" + single.id : "")}
          className="inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline!"
        >
          {t("reviewMods.seeAllMods")}
          <IconArrowRight size={16} className="rtl:rotate-180" aria-hidden />
        </Link>
      </div>
      <p className="mt-3 mb-0 max-w-[98ch] leading-relaxed text-[var(--b-text-secondary)]">
        {intro.split(/(Agent-Native)/).map((part, index) =>
          part === "Agent-Native" ? (
            <a
              key={index}
              href={path("/")}
              target="_blank"
              rel="noopener noreferrer"
              className="underline! underline-offset-4"
            >
              {part}
            </a>
          ) : (
            <Highlights key={index} text={part} />
          ),
        )}{" "}
        <Link
          className="underline! underline-offset-4"
          to={path(modGuide.about.path) + modGuide.about.hash}
        >
          {t("reviewMods.whatAreMods")}
        </Link>
      </p>
      {featured.length > 0 && (
        <div
          data-mods="large"
          className="mt-7 grid gap-x-8 gap-y-9 md:grid-cols-2"
        >
          {featured.map((example) => (
            <FeaturedMod
              key={example.mod.id}
              example={example}
              summary={summaries?.[example.mod.id]}
              host={
                !single
                  ? available.find((h) => h.id === example.mod.app)?.name
                  : undefined
              }
            />
          ))}
        </div>
      )}
      {rows.length > 0 && (
        <div
          className="mt-7 min-w-0 border-t border-[var(--b-border-subtle)] pt-4"
          data-mods="rows"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <h3 className="m-0 text-xl font-medium tracking-tight">
              {t("reviewMods.more")}
            </h3>
            {filters.length > 1 && onFilter && (
              <div
                role="group"
                aria-label={t("reviewMods.filter")}
                className="flex min-w-0 flex-wrap gap-2"
              >
                {[{ id: "", name: t("store.modsWhat.all") }, ...filters].map(
                  ({ id, name }) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={id === (selected?.id ?? "")}
                      onClick={() => onFilter(id)}
                      className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-[var(--b-border-default)] bg-transparent px-4 py-2 text-sm font-medium aria-pressed:border-[var(--b-text-primary)] aria-pressed:bg-[var(--b-text-primary)] aria-pressed:text-[var(--b-bg-page)]"
                    >
                      {id && <AppBadge app={id} size={20} />}
                      {name}
                    </button>
                  ),
                )}
              </div>
            )}
          </div>
          <ModRows
            key={selected?.id ?? ""}
            list={
              selected ? rows.filter((mod) => mod.app === selected.id) : rows
            }
            summaries={summaries}
            scroll
            showApp={!single && !selected}
          />
        </div>
      )}
      {(single || canAsk) && (
        <div className="mt-7 grid items-center justify-items-start gap-4 border-t border-[var(--b-border-subtle)] pt-6 md:grid-cols-[1fr_auto]">
          <div className="grid gap-3">
            <p className="m-0 max-w-[72ch] leading-relaxed text-[var(--b-text-secondary)]">
              {canAsk ? (
                <Highlights text={t("reviewMods.prompt")} />
              ) : (
                t("downloadPage.pickMod")
              )}
            </p>
            {examplePrompt && (
              <blockquote className="m-0 max-w-[68ch] select-all border-s-2 border-[var(--b-border-default)] ps-4 leading-relaxed">
                {examplePrompt}
              </blockquote>
            )}
          </div>
          <MakeModAction appId={examplePrompt ? primary.id : single?.id} />
        </div>
      )}
    </section>
  );
}
