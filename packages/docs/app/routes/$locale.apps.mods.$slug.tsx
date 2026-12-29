import type { LoaderFunctionArgs } from "react-router";

import { docsLocaleFromSegment } from "../components/docs-locale";
import { modBenefits } from "../components/store-site/store-mod-benefits";
import { loadDocsMessages } from "../i18n";
import { loader as loadMod, type ModRouteLoaderData } from "./apps.mods.$slug";

export { default, meta } from "./apps.mods.$slug";

export async function loader(
  args: LoaderFunctionArgs,
): Promise<ModRouteLoaderData> {
  const result = loadMod(args);
  if (result instanceof Response || !("mod" in result)) return result;
  const locale = docsLocaleFromSegment(args.params.locale);
  if (locale) await loadDocsMessages(locale);
  return {
    ...result,
    benefits: locale ? modBenefits(result.mod.id, locale) : undefined,
  };
}
