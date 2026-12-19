import { useT } from "@agent-native/core/client/i18n";

import type enUS from "../../i18n/en-US";
import type { App } from "./store-content";
import { listings } from "./store-listing-data";

export type Listing = {
  alternative?: string;
  overview: string;
  features: readonly string[];
};

// English listing copy for every Store app. Keys live under store.listing.*;
// locales without a translation fall back to these defaults.
export function listingCopy(id: string): Listing | undefined {
  return listings[id];
}

type StoreCopy = typeof enUS.store | ReturnType<typeof useT>;

function craftTagline(id: string, copy: StoreCopy) {
  const product = id.endsWith("craft")
    ? listingCopy(id)?.alternative
    : undefined;
  if (!product) return undefined;
  return typeof copy === "function"
    ? copy("store.craftTagline", { product })
    : copy.craftTagline.replace("{{product}}", product);
}

export function listingText(id: string, copy: StoreCopy) {
  const summary =
    typeof copy === "function"
      ? copy(`store.summaries.${id}`)
      : copy.summaries[id as keyof typeof copy.summaries];
  const comparison = craftTagline(id, copy);
  return {
    comparison,
    summary,
    tagline: comparison ?? summary,
    description: comparison ? comparison + " · " + summary : summary,
  };
}

export function modHostText(
  app: App,
  product: string | undefined,
  copy: StoreCopy,
) {
  const comparison = craftTagline(app.id, copy);
  if (comparison) return { host: app.name + " · " + comparison, comparison };
  if (!product) return { host: app.name };
  const host =
    typeof copy === "function"
      ? copy("store.modDetail.alternative", { app: app.name, product })
      : copy.modDetail.alternative
          .replace("{{app}}", app.name)
          .replace("{{product}}", product);
  return { host };
}

export function useListingCopy(id: string): Listing | undefined {
  const t = useT();
  const base = listings[id];
  if (!base) return undefined;
  const key = `store.listing.${id}`;
  return {
    alternative: base.alternative,
    overview: t(`${key}.overview`, { defaultValue: base.overview }),
    features: base.features.map((feature, index) =>
      t(`${key}.features.${index}`, { defaultValue: feature }),
    ),
  };
}
