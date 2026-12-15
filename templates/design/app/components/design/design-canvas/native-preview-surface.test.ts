// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";

import {
  connectNativePreviewSurface,
  nativePreviewSurfaceConnection,
  prepareNativePreviewSurface,
} from "./native-preview-surface";

const html =
  "<!doctype html><html><head></head><body><p>Board</p></body></html>";

describe("native preview surface clock", () => {
  it("pins an optional host epoch on the generated runtime script", () => {
    const epochMs = 1_790_000_000_123.5;
    const prepared = prepareNativePreviewSurface({
      html,
      sandbox: "allow-scripts",
      profile: "overview",
      alwaysRuntime: true,
      initialPixelRatio: 2,
      animationEpochMs: epochMs,
    });
    const document = new DOMParser().parseFromString(
      prepared.html,
      "text/html",
    );
    const script = document.querySelector<HTMLScriptElement>(
      "script[data-agent-native-native-shader-runtime]",
    );
    expect(script?.dataset.agentNativeAnimationEpochMs).toBe(String(epochMs));
    expect(script?.dataset.agentNativeExportInitialPixelRatio).toBe("2");
  });

  it("keeps ordinary documents without a native runtime inert", () => {
    const prepared = prepareNativePreviewSurface({
      html,
      sandbox: "allow-scripts",
      profile: "overview",
      animationEpochMs: 1_790_000_000_123.5,
    });
    expect(prepared.html).toContain(
      '<meta data-agent-native-preview-revision="',
    );
    expect(prepared.html).not.toContain(
      "data-agent-native-native-shader-runtime",
    );
  });
  it("keeps revision placement stable in documents and headless fragments", () => {
    for (const source of [
      html,
      "<p>Board</p>",
      "<body><p>Board</p></body>",
      '<script>const html="</head>"</script>',
    ]) {
      const prepared = prepareNativePreviewSurface({
        html: source,
        sandbox: "allow-scripts",
        profile: "interactive",
        alwaysRuntime: true,
      });
      const revision = prepared.html.indexOf(
        "<meta data-agent-native-preview-revision=",
      );
      const runtime = prepared.html.indexOf(
        "<script data-agent-native-native-shader-runtime",
      );
      expect(revision).toBeGreaterThanOrEqual(0);
      expect(runtime).toBeGreaterThanOrEqual(0);
      expect(revision < runtime).toBe(source === html);
    }
  });
});

describe("native preview surface connection", () => {
  const options = {
    sandbox: "allow-scripts",
    profile: "thumbnail",
    baseHref: "https://preview.example.test/",
  } as const;

  it("reuses a profile across ordinary document revisions and republishes it on load", () => {
    const connection = nativePreviewSurfaceConnection(
      prepareNativePreviewSurface({ ...options, html }),
    );
    const revision = prepareNativePreviewSurface({
      ...options,
      html: html.replace("Board", "Edited"),
    });
    expect(nativePreviewSurfaceConnection(revision)).toBe(connection);
    const frame = document.createElement("iframe");
    document.body.append(frame);
    try {
      const target = frame.contentWindow;
      if (!target) throw new Error("Frame window unavailable");
      const post = vi.spyOn(target, "postMessage");
      const disconnect = connectNativePreviewSurface(frame, connection);
      const message = {
        type: "native-shader-overview-preview-mode",
        schemaVersion: 1,
        compact: true,
      };
      expect(post).toHaveBeenCalledWith(message, "*");
      post.mockClear();
      frame.dispatchEvent(new Event("load"));
      expect(post).toHaveBeenCalledWith(message, "*");
      disconnect();
      post.mockClear();
      frame.dispatchEvent(new Event("load"));
      expect(post).not.toHaveBeenCalled();
    } finally {
      frame.remove();
    }
  });

  it("pins the exact prepared document when a public asset or worker needs it", () => {
    const manifest =
      '<script type="application/x-agent-native-effects">{"schemaVersion":2,"definitions":[],"instances":[]}</script>';
    const worker = prepareNativePreviewSurface({ ...options, html: manifest });
    expect(worker.publicWorker).not.toBeNull();
    expect(nativePreviewSurfaceConnection(worker)).toBe(worker);
    const asset = prepareNativePreviewSurface({
      ...options,
      html: manifest + '<img src="/art.png">',
    });
    expect(asset.publicAsset?.urls).toContain(
      "https://preview.example.test/art.png",
    );
    const assetOnly = { ...asset, publicWorker: null };
    expect(nativePreviewSurfaceConnection(assetOnly)).toBe(assetOnly);
  });
});
