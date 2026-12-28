import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import { IconArrowRight } from "@tabler/icons-react";
import { Link } from "react-router";

import { notPlainlyOpenSource } from "./store-comparison";
import { apps, isReleased } from "./store-content";
import { Highlights } from "./store-highlights";
import { listingCopy, listingText } from "./store-listing-copy";
import { modDetail } from "./store-mod-details";
import { hostApp, needsTerminal } from "./store-mod-hosts";
import { listingModIntro, modIntro, modTarget } from "./store-mod-ideas";
import { AppBadge, AppModList, leadMods, ModCards } from "./store-mod-rows";
import { isReleasedMod, modsForApp, offersMods } from "./store-mods-data";
import { MakeModAction } from "./store-open";
import { modsHub } from "./store-pages";
import { useStorePath } from "./store-site-flag";

export function ModHost({ mod }: { mod: { app: string; id: string } }) {
  const t = useT();
  const path = useStorePath();
  const host = apps.find((item) => item.id === mod.app);
  if (!host) return <StoreMods appId={mod.app} current={mod} />;
  const listing = listingCopy(host.id);
  const product = !listing?.leadWithSummary && listing?.alternative;
  const summary = listingText(host.id, t).summary;
  return (
    <div className="mt-4 flex min-w-0 flex-col gap-10 border-t border-solid border-[var(--b-border-subtle)] pt-8">
      <section className="flex min-w-0 items-start gap-4">
        <Link
          to={path("/apps/store/" + host.id)}
          aria-label={host.name}
          className="shrink-0"
        >
          <AppBadge app={mod.app} size={56} />
        </Link>
        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="m-0 text-2xl font-medium leading-tight tracking-[-0.025em]">
            <Link
              to={path("/apps/store/" + host.id)}
              className="inline-flex items-center gap-2 text-[var(--b-text-primary)] no-underline hover:underline"
            >
              {t("store.modDetail.about", { app: host.name })}
              <IconArrowRight
                size={18}
                aria-hidden
                className="shrink-0 rtl:rotate-180"
              />
            </Link>
          </h2>
          <p className="m-0 max-w-[68ch] text-base leading-relaxed text-[var(--b-text-secondary)]">
            <Highlights text={summary} />{" "}
            {isReleased(host.id) &&
              (product && !notPlainlyOpenSource.has(host.id)
                ? t("store.modDetail.alternativeInfo", {
                    app: host.name,
                    product,
                  })
                : t("store.modDetail.appInfo", { app: host.name }))}
          </p>
        </div>
      </section>
      <StoreMods appId={host.id} current={mod} />
    </div>
  );
}

const reviewMods = {
  title: "Mods",
  all: "See all mods",
  what: "What are mods?",
};

export function ReviewMods({
  appId,
  name,
  used,
}: {
  appId: string;
  name: string;
  used?: ReadonlySet<string>;
}) {
  const t = useT();
  const english = (useOptionalLocale()?.locale ?? "en-US") === "en-US";
  const path = useStorePath();
  const list = modsForApp(appId).filter(isReleasedMod);
  if (!list.length) return null;
  const link = "underline! underline-offset-4";
  const intro = english
    ? modIntro(appId, name)
    : !offersMods(appId)
      ? ""
      : modTarget(appId)
        ? t("reviewMods.modIntroTarget", { name })
        : t("reviewMods.modIntroExisting");
  return (
    <section
      id="mods"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-10 md:pt-12"
    >
      <div className="flex items-center justify-between gap-5">
        <h2 className="m-0 text-2xl font-medium tracking-tight">
          {english ? reviewMods.title : t("reviewMods.modsTitle")}
        </h2>
        <Link
          to={path(modsHub.path, "?app=" + appId)}
          className="inline-flex items-center gap-1.5 text-[15px] whitespace-nowrap text-[var(--b-text-primary)] no-underline hover:underline"
        >
          {english ? reviewMods.all : t("reviewMods.seeAllMods")}
          <IconArrowRight size={15} aria-hidden />
        </Link>
      </div>
      <p className="mt-4 mb-0 max-w-[68ch] leading-relaxed text-[var(--b-text-secondary)]">
        <Highlights text={intro} />{" "}
        <Link className={link} to={path(modsHub.path)}>
          {english ? reviewMods.what : t("reviewMods.whatAreMods")}
        </Link>
      </p>
      <div className="mt-6">
        <AppModList list={list} used={used} />
      </div>
      {offersMods(appId) && (
        <div className="mt-6">
          <MakeModAction appId={appId} />
        </div>
      )}
    </section>
  );
}

export function StoreMods({
  appId,
  current,
}: {
  appId: string;
  current?: { app: string; id: string };
}) {
  const t = useT();
  const { locale } = useOptionalLocale() ?? { locale: "en-US" as const };
  const host = hostApp(appId);
  const storePath = useStorePath();
  const list = modsForApp(appId)
    .filter((mod) => mod.id !== current?.id)
    .sort((a, b) => Number(!!modDetail(b)) - Number(!!modDetail(a)));
  if (!list.length) return null;
  const promos = leadMods(list, current ? 4 : 2);
  const compact = list.filter((mod) => !promos.includes(mod));
  return (
    <section id="mods" className="flex scroll-mt-36 flex-col gap-5">
      <h2 className="m-0 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]">
        <Link
          data-an-prefetch="viewport"
          to={storePath(modsHub.path, "?app=" + appId)}
          className="inline-flex items-center gap-2.5 text-[var(--b-text-primary)] no-underline hover:no-underline"
        >
          {current
            ? t("store.modDetail.more", {
                app: hostApp(appId)?.name ?? appId,
              })
            : t("guides.mods")}{" "}
          <IconArrowRight size={18} aria-hidden className="rtl:rotate-180" />
        </Link>
      </h2>
      {!current && (
        <p className="m-0 -mt-2 max-w-[68ch] text-base leading-relaxed text-[var(--b-text-secondary)]">
          {locale === "en-US" && host ? (
            <Highlights
              text={listingModIntro(appId, host.name, t("store.getPaused"))}
            />
          ) : (
            t("store.modsIntro")
          )}
        </p>
      )}
      <AppModList
        list={list}
        few={<ModCards large={promos} small={compact} />}
      />
      {!(current && needsTerminal(current)) && <MakeModAction appId={appId} />}
    </section>
  );
}
