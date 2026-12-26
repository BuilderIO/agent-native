type ListingTranslation = {
  overview?: string;
  features: Record<string, string>;
};

export function appAbout({ units }: { units: Record<string, { t: string }> }) {
  const listings: Record<string, ListingTranslation> = {};
  for (const [key, { t }] of Object.entries(units)) {
    const match = /^app:([a-z0-9-]+):(overview|features\.(\d+))$/.exec(key);
    if (!match?.[1] || !t) continue;
    const listing = (listings[match[1]] ??= { features: {} });
    if (match[3]) listing.features[match[3]] = t;
    else listing.overview = t;
  }
  return listings;
}
