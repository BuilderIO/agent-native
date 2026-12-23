import { afterEach, describe, expect, it, vi } from "vitest";

import { recordingShareHeroHtml } from "./share-email-hero";

const owner = { ownerEmail: "owner@example.com", editsJson: null };
const CTX = { href: "https://clips.example.com/r/rec-1" };

describe("recordingShareHeroHtml", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("applies the owner scope to email previews during rollout and rollback", () => {
    vi.stubEnv("APP_URL", "https://clips.example.com");
    vi.stubEnv("CLIPS_VIEWER_COPIES", owner.ownerEmail);
    vi.stubEnv("CLIPS_RENDER_EXISTING_TRIMS", "1");
    const row = {
      ...owner,
      thumbnailUrl: "/poster.jpg",
      editsJson: JSON.stringify({
        viewerCopyId: "existing",
        trims: [{ startMs: 0, endMs: 500, excluded: true }],
      }),
    };
    expect(recordingShareHeroHtml(row, CTX)).toBeUndefined();
    expect(
      recordingShareHeroHtml({ ...row, ownerEmail: "other@example.com" }, CTX),
    ).toContain("/poster.jpg");
    vi.stubEnv("CLIPS_VIEWER_COPY_HOLD", owner.ownerEmail);
    vi.stubEnv("CLIPS_VIEWER_COPIES", undefined);
    expect(recordingShareHeroHtml(row, CTX)).toBeUndefined();
  });
  it("falls back to the animated thumbnail for GIF-only recordings", () => {
    vi.stubEnv("APP_URL", "https://clips.example.com");

    const html = recordingShareHeroHtml(
      {
        ...owner,
        thumbnailUrl: null,
        animatedThumbnailUrl: "/api/media/preview.gif",
      },
      CTX,
    );

    expect(html).toContain("https://clips.example.com/api/media/preview.gif");
  });

  it("prefers the still thumbnail when both are present", () => {
    vi.stubEnv("APP_URL", "https://clips.example.com");

    const html = recordingShareHeroHtml(
      {
        ...owner,
        thumbnailUrl: "/api/media/still.jpg",
        animatedThumbnailUrl: "/api/media/preview.gif",
      },
      CTX,
    );

    expect(html).toContain("https://clips.example.com/api/media/still.jpg");
    expect(html).not.toContain("preview.gif");
  });

  it("includes the configured base path in thumbnail and badge URLs", () => {
    vi.stubEnv("APP_URL", "https://gateway.example.com");
    vi.stubEnv("APP_BASE_PATH", "/clips");

    const html = recordingShareHeroHtml(
      { ...owner, thumbnailUrl: "/api/media/still.jpg" },
      CTX,
    );

    expect(html).toContain(
      "https://gateway.example.com/clips/api/media/still.jpg",
    );
    expect(html).toContain("https://gateway.example.com/clips/play-badge.png");
  });

  it("returns nothing when the recording has no thumbnail", () => {
    vi.stubEnv("APP_URL", "https://clips.example.com");

    expect(
      recordingShareHeroHtml(
        { ...owner, thumbnailUrl: null, animatedThumbnailUrl: null },
        CTX,
      ),
    ).toBeUndefined();
  });

  it("gives a screenshot no preview, since an email cannot pass its gate", () => {
    expect(
      recordingShareHeroHtml(
        {
          ...owner,
          kind: "image",
          thumbnailUrl: "https://cdn.example.com/shot.png",
        },
        { href: "https://clips.example.com/share/shot-1" },
      ),
    ).toBeUndefined();
  });
});
