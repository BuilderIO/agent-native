import { useT } from "@agent-native/core/client/i18n";
import { IconArrowLeft, IconArrowRight } from "@tabler/icons-react";
import {
  data,
  Link,
  useLoaderData,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";

import { storeModMeta } from "../components/store-site/store-meta";
import { StoreModDetail } from "../components/store-site/store-mod-detail";
import { modComparison, publicMod } from "../components/store-site/store-pages";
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
import type { loader as rootLoader } from "../root";

function loadMod({
  params,
  request,
}: Pick<LoaderFunctionArgs, "params" | "request">) {
  const mod = publicMod(params.slug);
  if (!mod || !storeRequestEnabled(request)) return data(null, { status: 404 });
  return { mod };
}

export const loader = loadMod;
export const clientLoader = loadMod;
export const meta: MetaFunction<typeof loader, { root: typeof rootLoader }> = ({
  loaderData,
  params,
  matches,
}) =>
  loaderData
    ? storeModMeta(
        loaderData.mod,
        params.locale,
        STORE_SITE_ENABLED,
        matches.at(0)?.loaderData.messages?.store as
          | typeof enUS.store
          | undefined,
      )
    : [{ name: "robots", content: "noindex" }];

export default function Detail() {
  const result = useLoaderData<typeof loader>();
  const path = useStorePath();
  const t = useT();
  if (!result) return <h1>404</h1>;
  const guide = modComparison(result.mod);
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges">
        <GridInner className="flex flex-col gap-6 px-[var(--b-hero-px)] py-[var(--spacing-12)]">
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <Link
              to={path("/apps/mods")}
              className="inline-flex items-center gap-2 hover:underline"
            >
              <IconArrowLeft size={16} aria-hidden className="rtl:rotate-180" />
              {t("store.seeAllMods")}
            </Link>
            {guide && (
              <Link
                to={path(guide.path)}
                className="inline-flex items-center gap-2 hover:underline"
              >
                {t("alternatives.title", { product: guide.name })}
                <IconArrowRight
                  size={16}
                  aria-hidden
                  className="shrink-0 rtl:rotate-180"
                />
              </Link>
            )}
          </div>
          <StoreModDetail mod={result.mod} />
        </GridInner>
      </PageSection>
      <StoreDisclaimer />
    </div>
  );
}
