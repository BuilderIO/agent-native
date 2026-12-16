const ASSET_LIKE_FINAL_SEGMENT = /\.\w+$/;

const STATIC_ASSET_EXTENSION =
  /\.(?:avif|bmp|cjs|css|eot|gif|ico|jpe?g|js|json|map|mjs|mp3|mp4|otf|pdf|png|svg|ttf|txt|wasm|webm|webmanifest|webp|woff2?|xml|zip)$/i;

const COMMITTED_SEARCH_PATH = /^\/(?:[^/]*(?:@|%40)[^/]*\/)?search\/[^/]+$/i;

export function rewriteAssetLikeMailPath(pathname: string): string {
  if (pathname.length <= 1 || pathname.endsWith("/")) return pathname;
  const lastSlash = pathname.lastIndexOf("/");
  const finalSegment = pathname.slice(lastSlash + 1);
  if (finalSegment.endsWith(".data")) return pathname;
  if (!ASSET_LIKE_FINAL_SEGMENT.test(`/${finalSegment}`)) return pathname;
  if (
    STATIC_ASSET_EXTENSION.test(finalSegment) &&
    !COMMITTED_SEARCH_PATH.test(pathname)
  )
    return pathname;
  const firstSlash = pathname.indexOf("/", 1);
  const firstSegment =
    firstSlash === -1 ? pathname.slice(1) : pathname.slice(1, firstSlash);
  if (firstSegment === "assets") return pathname;
  return `${pathname}/`;
}
