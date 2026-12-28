// What a browser knows about every guide before a page loads its own: enough
// for links, menus and cards, with none of the guides' text.
import type { GuideImage, GuideGroup, OutsideApp } from "./types";

const picture = (image: GuideImage | { src: string } | undefined) =>
  image && {
    src: image.src,
    ...("width" in image && { width: image.width, height: image.height }),
  };

const listing = ({ id, name, icon, href, action, ungraded }: OutsideApp) => ({
  id,
  name,
  icon,
  href,
  action,
  ...(ungraded && { ungraded }),
});

export function guideSummary(groups: readonly GuideGroup[]) {
  const each = <K extends keyof GuideGroup>(key: K) =>
    groups.flatMap((group) => group[key] as GuideGroup[K][number][]);
  return {
    originals: (each("originals") as GuideGroup["originals"]).map(
      ({ slug, name, icon, guideLink }) => ({ slug, name, icon, guideLink }),
    ),
    reviews: (each("reviews") as GuideGroup["reviews"]).map(
      ({ id, name, path, original, window, outside }) => ({
        id,
        name,
        path,
        original,
        ...(window && { window: picture(window) }),
        ...(outside && { outside: listing(outside) }),
      }),
    ),
    alternatives: (each("alternatives") as GuideGroup["alternatives"]).map(
      ({ slug, apps, outside, original }) => ({
        slug,
        apps: Object.fromEntries(
          Object.entries(apps).map(([id, app]) => [
            id,
            { slides: app.slides?.slice(0, 1).map(picture) },
          ]),
        ),
        original: { slides: original.slides?.slice(0, 1).map(picture) },
        ...(outside && { outside: outside.map(listing) }),
      }),
    ),
    comparisons: (each("comparisons") as GuideGroup["comparisons"]).map(
      ({ slug }) => ({ slug }),
    ),
  };
}

/** The review list's cards. Only that page loads these. */
export function guideCards(groups: readonly GuideGroup[]) {
  return groups
    .flatMap((group) => group.reviews)
    .map(({ id, description, reason, choice, window, pairs, slides }) => ({
      id,
      description,
      reason,
      choice,
      window,
      ...(pairs && { pairs: { windows: pairs.windows.slice(0, 1) } }),
      slides: slides.map(({ src, credit }) => ({ src, credit })),
    }));
}
