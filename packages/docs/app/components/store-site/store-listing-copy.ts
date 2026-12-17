import { useT } from "@agent-native/core/client/i18n";

import { listings } from "./store-listing-data";

export type Listing = {
  alternative: string;
  overview: string;
  features: readonly string[];
};

// English listing copy for every Store app. Keys live under store.listing.*;
// locales without a translation fall back to these defaults.
export function listingCopy(id: string): Listing | undefined {
  return listings[id];
}

export function useListingCopy(id: string): Listing | undefined {
  const t = useT();
  const base = listings[id];
  if (!base) return undefined;
  const key = `store.listing.${id}`;
  return {
    alternative: t(`${key}.alternative`, { defaultValue: base.alternative }),
    overview: t(`${key}.overview`, { defaultValue: base.overview }),
    features: base.features.map((feature, index) =>
      t(`${key}.features.${index}`, { defaultValue: feature }),
    ),
  };
}
