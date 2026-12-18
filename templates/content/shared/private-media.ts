/**
 * Links to private images, as page bodies store them. The stored form never
 * carries the app's base path, so a page reads the same wherever Content is
 * mounted; the editor adds the base path when it renders the image.
 */
export const PRIVATE_MEDIA_PATH_PREFIX = "/api/private-media/";

/**
 * Asks the image route to open the image by its agent link alone, ignoring
 * any sign-in cookie the browser sends along. A page shown in a chat loads its
 * images this way, so a link that is missing or has expired shows nothing,
 * whoever's browser it is.
 */
export const PRIVATE_MEDIA_LINK_ONLY_PARAM = "link_only";

const PRIVATE_MEDIA_LINK =
  /\/api\/private-media\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?![0-9a-f-])/gu;

export function privateMediaPath(mediaId: string): string {
  return `${PRIVATE_MEDIA_PATH_PREFIX}${mediaId}`;
}

/** The private image IDs a body links to. */
export function privateMediaIdsInContent(content: string): Set<string> {
  const found = new Set<string>();
  if (!content.includes(PRIVATE_MEDIA_PATH_PREFIX)) return found;
  for (const [, id] of content.matchAll(PRIVATE_MEDIA_LINK)) {
    if (id) found.add(id);
  }
  return found;
}

export function replacePrivateMediaLinks(
  content: string,
  replacement: (id: string, link: string) => string,
): string {
  return content.replace(PRIVATE_MEDIA_LINK, (link, id: string) =>
    replacement(id, link),
  );
}

/** The image ID when `src` is a stored private image link, else null. */
export function privateMediaIdFromSrc(src: string): string | null {
  const id = /^\/api\/private-media\/([0-9a-f-]{36})$/u.exec(src)?.[1];
  return id && privateMediaIdsInContent(src).has(id) ? id : null;
}
