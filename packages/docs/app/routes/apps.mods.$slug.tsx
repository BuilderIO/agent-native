import { useT } from "@agent-native/core/client/i18n";
import { withSsrHtmlContentType } from "@agent-native/core/shared";
import { IconArrowLeft } from "@tabler/icons-react";
import {
  data,
  Link,
  redirect,
  useLoaderData,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";

import {
  docsLocaleFromSegment,
  sitePathForLocale,
} from "../components/docs-locale";
import { StoreCommunityModDetailPage } from "../components/store-site/store-community-detail";
import { storeModMeta } from "../components/store-site/store-meta";
import type { modBenefits } from "../components/store-site/store-mod-benefits";
import { StoreModDetail } from "../components/store-site/store-mod-detail";
import { ModHost } from "../components/store-site/store-mods";
import type { Mod } from "../components/store-site/store-mods-data";
import {
  publicMod,
  retiredModRedirect,
  storeModPath,
} from "../components/store-site/store-pages";
import { StoreDisclaimer } from "../components/store-site/store-parts";
import {
  STORE_SITE_ENABLED,
  storeRequestEnabled,
  useStorePath,
} from "../components/store-site/store-site-flag";
import {
  GridInner,
  PageSection,
} from "../components/website-redesign/page-grid";
import type enUS from "../i18n/en-US";
import { socialCard } from "../lib/social-card.server";
import type { loader as rootLoader } from "../root";
import type { loader as localizedLoader } from "./$locale.apps.mods.$slug";

/** Loader shapes for this route: a catalog mod, a community slug, a redirect, or the 404 response. */
export type ModRouteLoaderData =
  | {
      mod: Mod;
      card?: string;
      benefits?: ReturnType<typeof modBenefits>;
    }
  | { communitySlug: string }
  | Response
  | ReturnType<typeof data<null>>;

export function clientLoader({
  params,
  request,
}: Pick<LoaderFunctionArgs, "params" | "request">): ModRouteLoaderData {
  if (!storeRequestEnabled(request)) return data(null, { status: 404 });
  const retired = retiredModRedirect(params.slug);
  if (retired) {
    const locale = docsLocaleFromSegment(params.locale);
    return withSsrHtmlContentType(
      redirect(sitePathForLocale(retired, locale), 301),
    );
  }
  const mod = publicMod(params.slug);
  if (mod) return { mod };
  // Community slugs resolve against the live Labs listing after hydration.
  // Anything else stays a 404 instead of guessing at a listing.
  const slug = params.slug ?? "";
  if (/^[a-z0-9][a-z0-9-]*$/.test(slug)) return { communitySlug: slug };
  return data(null, { status: 404 });
}

export function loader(
  args: Pick<LoaderFunctionArgs, "params" | "request">,
): ModRouteLoaderData {
  const result = clientLoader(args);
  if (result instanceof Response || !("mod" in result)) return result;
  const card = socialCard(storeModPath(result.mod));
  return { ...result, ...(card && { card }) };
}
export const meta: MetaFunction<typeof loader, { root: typeof rootLoader }> = ({
  loaderData,
  params,
  matches,
}) =>
  loaderData && "mod" in loaderData
    ? storeModMeta(
        loaderData.mod,
        params.locale,
        STORE_SITE_ENABLED,
        matches.at(0)?.loaderData.messages?.store as
          | typeof enUS.store
          | undefined,
        loaderData.card,
      )
    : [{ name: "robots", content: "noindex" }];

export default function Detail() {
  const result = useLoaderData<typeof localizedLoader>();
  const path = useStorePath();
  const t = useT();
  if (!result || result instanceof Response) return <h1>404</h1>;
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges">
        <GridInner className="flex flex-col gap-6 px-[var(--b-hero-px)] py-[var(--spacing-12)]">
          <Link
            to={path("/apps/mods")}
            className="inline-flex items-center gap-2 self-start text-sm hover:underline"
          >
            <IconArrowLeft size={16} aria-hidden className="rtl:rotate-180" />
            {t("store.seeAllMods")}
          </Link>
          {"mod" in result ? (
            <>
              <StoreModDetail mod={result.mod} translated={result.benefits} />
              <ModHost mod={result.mod} />
            </>
          ) : (
            <StoreCommunityModDetailPage slug={result.communitySlug} />
          )}
        </GridInner>
      </PageSection>
      <StoreDisclaimer />
    </div>
  );
}
