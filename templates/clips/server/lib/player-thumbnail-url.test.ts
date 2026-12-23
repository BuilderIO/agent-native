import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.stubEnv("CLIPS_VIEWER_COPIES", "1");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

import {
  embedThumbnails,
  listingThumbnailUrl,
  localRecordingThumbnailRoute,
  resolvePlayerThumbnailUrl,
} from "./player-thumbnail-url";

describe("player thumbnail URLs", () => {
  it("uses a same-origin route for static thumbnails", () => {
    expect(
      resolvePlayerThumbnailUrl({
        id: "rec/1",
        thumbnailUrl: "https://cdn.example.com/thumb.jpg",
      }),
    ).toBe("/api/thumbnail/rec%2F1");
  });

  it("falls back to animated thumbnails and preserves access tokens", () => {
    expect(
      resolvePlayerThumbnailUrl(
        { id: "rec-1", thumbnailUrl: null, animatedThumbnailUrl: "gif" },
        {
          accessToken: "media-token",
          appPath: (path) => `/clips${path}`,
        },
      ),
    ).toBe("/clips/api/thumbnail/rec-1?t=media-token");
  });

  it("uses the animated proxy route when requested", () => {
    expect(
      resolvePlayerThumbnailUrl(
        {
          id: "rec-1",
          thumbnailUrl: "https://cdn.example.com/thumb.jpg",
          animatedThumbnailUrl: "https://cdn.example.com/preview.gif",
        },
        { animated: true },
      ),
    ).toBe("/api/thumbnail/rec-1?animated=1");
  });

  it("returns null when no thumbnail exists", () => {
    expect(resolvePlayerThumbnailUrl({ id: "rec-1" })).toBeNull();
  });

  it("encodes ids in the route", () => {
    expect(localRecordingThumbnailRoute("rec/1")).toBe(
      "/api/thumbnail/rec%2F1",
    );
  });
});

describe("resolvePlayerThumbnailUrl versioning", () => {
  it("changes the URL when the stored image changes, so a card refetches it", () => {
    const before = resolvePlayerThumbnailUrl({
      id: "rec1",
      thumbnailUrl: "https://storage/a.png",
      mediaUpdatedAt: "2026-09-23T10:00:00.000Z",
    });
    const after = resolvePlayerThumbnailUrl({
      id: "rec1",
      thumbnailUrl: "https://storage/a.png",
      mediaUpdatedAt: "2026-09-23T10:05:00.000Z",
    });
    expect(before).toContain("media=");
    expect(after).not.toBe(before);
  });

  it("leaves a never-edited image's URL as it was", () => {
    expect(
      resolvePlayerThumbnailUrl({
        id: "rec1",
        thumbnailUrl: "https://storage/a.png",
      }),
    ).toBe("/api/thumbnail/rec1");
  });
});

describe("listingThumbnailUrl", () => {
  it("sends a screenshot through the gated route, never its storage URL", () => {
    // The thumbnail is the whole picture; the raw URL skips the password,
    // expiry and redaction-hold checks.
    const url = listingThumbnailUrl({
      id: "shot-1",
      kind: "image",
      thumbnailUrl: "https://store.example/shot.png",
    });
    expect(url).toBe("/api/thumbnail/shot-1");
  });

  it("leaves a video's poster as stored", () => {
    expect(
      listingThumbnailUrl({
        id: "rec-1",
        kind: "video",
        thumbnailUrl: "https://store.example/poster.jpg",
      }),
    ).toBe("https://store.example/poster.jpg");
  });
});

it("keeps source thumbnails out of embed metadata and library cards after a cut", () => {
  const rec = {
    id: "one",
    thumbnailUrl: "source.jpg",
    animatedThumbnailUrl: "source.gif",
  };
  expect(embedThumbnails(rec)).toMatchObject({
    thumbnailUrl: "source.jpg",
    animatedThumbnailUrl: "source.gif",
  });
  const edited = {
    ...rec,
    editsJson: JSON.stringify({
      viewerCopyId: "test",
      trims: [{ startMs: 0, endMs: 1000, excluded: true }],
    }),
  };
  expect(embedThumbnails(edited)).toEqual({
    thumbnailUrl: "/api/thumbnail/one",
    animatedThumbnailUrl: "/api/thumbnail/one?animated=1",
  });
  expect(listingThumbnailUrl(edited)).toBe("/api/thumbnail/one");
});
