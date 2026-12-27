import { useT } from "@agent-native/core/client/i18n";

import { StoreMods } from "./store-app-mods";
import { useCommunityMods } from "./store-community-mods";
import { StoreModDetail } from "./store-mod-detail";

/**
 * Resolves a shared community link after hydration. Unknown slugs stay a
 * plain 404; known but unchecked revisions explain themselves inside the
 * shared mod-page template instead of opening an install.
 */
export function StoreCommunityModDetailPage({ slug }: { slug: string }) {
  const t = useT();
  const feed = useCommunityMods();
  if (feed.status === "loading") {
    return (
      <div aria-busy="true" className="flex flex-col gap-6">
        <p role="status" className="m-0 text-[var(--b-text-secondary)]">
          {t("store.community.loading", {
            defaultValue: "Loading community mods…",
          })}
        </p>
        <div className="flex items-center gap-4" aria-hidden="true">
          <div className="size-14 shrink-0 animate-pulse rounded-[22%] bg-[var(--b-bg-raised)]" />
          <div className="flex flex-col gap-2">
            <div className="h-7 w-52 max-w-[60vw] animate-pulse rounded-md bg-[var(--b-bg-raised)]" />
            <div className="h-4 w-36 max-w-[50vw] animate-pulse rounded-md bg-[var(--b-bg-raised)]" />
          </div>
        </div>
      </div>
    );
  }
  if (feed.status === "error") {
    return (
      <div className="flex flex-col items-start gap-3">
        <h1 className="m-0 text-balance text-[length:var(--b-t-heading-3)] font-medium leading-tight">
          {t("store.community.loadErrorTitle", {
            defaultValue: "Community mods aren’t loading",
          })}
        </h1>
        <p className="m-0 max-w-[68ch] text-base leading-relaxed text-[var(--b-text-secondary)]">
          {t("store.community.loadError", {
            defaultValue:
              "Community mods aren’t loading right now. Official mods still work.",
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
  }
  const mod = feed.mods.find((entry) => entry.slug === slug);
  if (!mod) return <h1>404</h1>;
  return (
    <>
      <StoreModDetail community={mod} />
      <div className="mt-4 border-t border-solid border-[var(--b-border-subtle)] pt-8">
        <StoreMods appId={mod.app} />
      </div>
    </>
  );
}
