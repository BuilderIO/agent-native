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
import { largeModCount, modsInOrder } from "./store-mod-order";
import { AppBadge, ModRows, type ModSummaries } from "./store-mod-rows";
import { useModCopy } from "./store-mods-copy";
import {
  isReleasedMod,
  modsForApp,
  modCardVideo,
  modCardPoster,
  modImage,
  modPoster,
  type Mod,
  type ModClip,
} from "./store-mods-data";
import { MakeModAction, StoreActions } from "./store-open";
import { modHref, modsHub } from "./store-pages";
import { PictureLink } from "./store-picture-dialog";
import { useStorePath } from "./store-site-flag";
import { StoreVideo } from "./store-video";

type Host = { id: string; name: string };
type Example = { mod: Mod; src: string; clip?: ModClip };

function task(mod: Mod) {
  return mod.id.startsWith(mod.app + "-")
    ? mod.id.slice(mod.app.length + 1)
    : mod.id;
}

function interleave(groups: readonly (readonly Mod[])[]) {
  const list: Mod[] = [];
  for (let i = 0; groups.some((group) => i < group.length); i++) {
    for (const group of groups) {
      const mod = group.at(i);
      if (mod) list.push(mod);
    }
  }
  return list;
}

function guideModSelection(
  hosts: readonly Host[],
  mods: readonly Mod[],
  used?: ReadonlySet<string>,
) {
  const seen = new Set<string>();
  const groups = hosts.map(({ id }) =>
    modsInOrder(
      mods.filter((mod) => {
        if (mod.app !== id || !isReleasedMod(mod) || seen.has(mod.id))
          return false;
        seen.add(mod.id);
        return true;
      }),
    ),
  );
  const fresh = (src?: string) => src && !used?.has(src.replace(/\?.*$/, ""));
  const examples = interleave(groups).flatMap<Example>((mod) => {
    const clip = modCardVideo(mod);
    const poster = modPoster(mod);
    if (clip && poster && fresh(clip.src) && fresh(poster))
      return [{ mod, src: modCardPoster(mod) ?? poster, clip }];
    const image = modImage(mod);
    return image && fresh(image) ? [{ mod, src: image }] : [];
  });
  const featured: typeof examples = [];
  for (const example of examples) {
    const { mod } = example;
    if (
      featured.some(
        (pick) => pick.mod.app === mod.app || task(pick.mod) === task(mod),
      )
    )
      continue;
    featured.push(example);
    if (featured.length === largeModCount) break;
  }
  for (const example of examples) {
    if (featured.length === largeModCount) break;
    if (!featured.includes(example)) featured.push(example);
  }
  return {
    featured,
    rows: interleave(
      groups.map((group) =>
        group.filter((mod) => !featured.some((pick) => pick.mod.id === mod.id)),
      ),
    ),
  };
}

function FeaturedMod({
  example,
  host,
  summary,
}: {
  example: Example;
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
  const alt = (english && visual) || stripHighlights(description) || name;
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
  const first = available.at(0);
  if (!first) return null;
  const selected =
    available.length === 1
      ? first
      : available.find((host) => host.id === filter);
  const { featured, rows } = guideModSelection(
    selected ? [selected] : available,
    list,
    used,
  );
  const primary =
    selected ?? available.find((host) => host.id === primaryId) ?? first;
  if (!featured.length && !rows.length) return null;
  const title = selected
    ? t("reviewMods.further", { name: selected.name })
    : t("reviewMods.across");
  const canAsk = (selected ? [selected] : available).some((host) =>
    modTarget(host.id),
  );
  const intro = canAsk
    ? t("reviewMods.agent")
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
          to={path(modsHub.path, selected ? "?app=" + selected.id : "")}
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
      {available.length > 1 && onFilter && (
        <div
          role="group"
          aria-label={t("reviewMods.filter")}
          className="mt-5 flex flex-wrap gap-2"
        >
          {[{ id: "", name: t("store.modsWhat.all") }, ...available].map(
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
                !selected
                  ? available.find((h) => h.id === example.mod.app)?.name
                  : undefined
              }
            />
          ))}
        </div>
      )}
      {rows.length > 0 && (
        <div
          key={selected?.id ?? ""}
          className="mt-7 min-w-0 border-t border-[var(--b-border-subtle)] pt-4"
          data-mods="rows"
        >
          <ModRows
            list={rows}
            summaries={summaries}
            scroll
            showApp={!selected}
          />
        </div>
      )}
      {(selected || canAsk) && (
        <div className="mt-7 grid items-center justify-items-start gap-4 border-t border-[var(--b-border-subtle)] pt-6 md:grid-cols-[1fr_auto]">
          <div className="grid gap-3">
            <p className="m-0 max-w-[72ch] leading-relaxed text-[var(--b-text-secondary)]">
              {canAsk ? t("reviewMods.prompt") : t("downloadPage.pickMod")}
            </p>
            {examplePrompt && (
              <blockquote className="m-0 max-w-[68ch] select-all border-s-2 border-[var(--b-border-default)] ps-4 leading-relaxed">
                {examplePrompt}
              </blockquote>
            )}
          </div>
          <MakeModAction appId={examplePrompt ? primary.id : selected?.id} />
        </div>
      )}
    </section>
  );
}
