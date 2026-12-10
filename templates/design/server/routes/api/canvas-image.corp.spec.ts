import { H3, setResponseHeader } from "h3";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

const mockFetch = vi.hoisted(() => vi.fn());

vi.mock("@agent-native/core/extensions/url-safety", () => ({
  ssrfSafeFetch: (...args: unknown[]) => mockFetch(...args),
}));

import { mintCanvasImageToken } from "../../lib/canvas-image-token.js";
import handler from "./canvas-image.get.js";

describe("canvas-image route behind the core security headers", () => {
  it("answers cross-origin CORP so opaque-origin canvas frames can show the image", async () => {
    const photo = await sharp({
      create: { width: 40, height: 40, channels: 3, background: "#c00" },
    })
      .jpeg()
      .toBuffer();
    mockFetch.mockResolvedValue(
      new Response(new Blob([new Uint8Array(photo)]), {
        headers: { "content-type": "image/jpeg" },
      }),
    );
    const minted = mintCanvasImageToken("viewer@example.test", Date.now());
    if (minted === null) throw new Error("expected a minted token");

    const app = new H3();
    app.use(function coreSecurityHeadersStageSameSiteCorp(event) {
      setResponseHeader(event, "Cross-Origin-Resource-Policy", "same-site");
    });
    app.get("/api/canvas-image", handler);

    const query = new URLSearchParams({
      src: "https://images.example.com/photo.jpg",
      w: "2048",
      u: minted.subject,
      exp: String(minted.exp),
      t: minted.token,
    });
    const res = await app.request(`/api/canvas-image?${query}`);

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("image/jpeg");
    expect(res.headers.get("Cross-Origin-Resource-Policy")).toBe(
      "cross-origin",
    );
  });
});
