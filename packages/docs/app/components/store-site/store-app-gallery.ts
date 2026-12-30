import { appClip } from "./store-app-clips";
import {
  type AppPicture,
  appPictures,
  listingDescriptions,
} from "./store-app-pictures";
import { type App, appScreenshots } from "./store-content";

// Store and Desktop use this same order. A clip alone shouldn't hide a distinct listing picture.
export function appGallery(app: App) {
  const clip = appClip(app);
  const listed = appScreenshots(app);
  const shots =
    listed.length > 0 || !clip
      ? listed
      : [{ src: clip.poster, width: clip.width, height: clip.height }];
  const more = appPictures(app);
  const path = (src: string) => src.replace(/\?.*$/, "");
  const slides: (Omit<AppPicture, "alt"> & { alt?: string })[] = [
    ...(clip ? [{ src: clip.poster, alt: clip.alt, clip }] : []),
    ...more.filter((picture) => picture.clip),
    ...more.filter((picture) => picture.lead),
    ...shots
      .slice(clip && shots.length > 1 ? 1 : 0)
      .filter(
        ({ src }) =>
          (!clip || path(src) !== path(clip.poster)) &&
          !more.some((picture) => path(picture.src) === path(src)),
      )
      .map((shot) => {
        const alt = listingDescriptions[path(shot.src)];
        return alt ? { ...shot, alt } : shot;
      }),
    ...more.filter((picture) => !picture.clip && !picture.lead),
  ];
  return { clip, slides, more, shot: shots.at(0) };
}
