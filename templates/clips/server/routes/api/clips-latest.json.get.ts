import { createError, defineEventHandler, setResponseHeaders } from "h3";
import { z } from "zod";

import {
  desktopDownloadAsset,
  desktopDownloadUrl,
  desktopReleaseRepository,
} from "../../../app/lib/desktop-download";

const desktopRelease = z.object({
  tag_name: z.string(),
  published_at: z.string().nullable(),
  body: z.string().nullish(),
  assets: z.array(z.object({ name: z.string(), size: z.number() })),
});

export default defineEventHandler(async (event) => {
  const response = await fetch(
    `https://api.github.com/repos/${desktopReleaseRepository}/releases/latest`,
    { signal: AbortSignal.timeout(5000) },
  ).catch((cause: unknown) => {
    throw createError({
      statusCode: 502,
      statusMessage: "Could not load desktop release",
      cause,
    });
  });
  if (!response.ok) {
    throw createError({
      statusCode: 502,
      statusMessage: "Could not load desktop release",
    });
  }
  const release = desktopRelease.safeParse(await response.json());
  if (!release.success) {
    throw createError({
      statusCode: 502,
      statusMessage: "Invalid desktop release",
    });
  }
  const { tag_name, published_at, body, assets } = release.data;
  const installer = assets.find(({ name }) => name === desktopDownloadAsset);
  if (!installer) {
    throw createError({
      statusCode: 502,
      statusMessage: "Desktop installer is unavailable",
    });
  }
  setResponseHeaders(event, {
    "cache-control":
      "public, max-age=300, stale-while-revalidate=86400, stale-if-error=86400",
    "cdn-cache-control":
      "public, max-age=300, stale-while-revalidate=86400, stale-if-error=86400",
    "netlify-cdn-cache-control":
      "public, durable, s-maxage=300, stale-while-revalidate=86400, stale-if-error=86400",
  });
  return {
    version: tag_name.replace(/^v/, ""),
    tag: tag_name,
    pub_date: published_at,
    notes: body ?? undefined,
    assets: [{ ...installer, url: desktopDownloadUrl, kind: "mac-arm64" }],
  };
});
