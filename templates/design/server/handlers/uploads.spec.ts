import os from "os";
import path from "path";

import { describe, expect, it } from "vitest";

import { extractUploadText, uploadsRootForRuntime } from "./uploads.js";

describe("uploadsRootForRuntime", () => {
  it("uses the app data directory outside serverless", () => {
    expect(uploadsRootForRuntime("/repo/templates/design", {})).toBe(
      path.join("/repo/templates/design", "data", "uploads"),
    );
  });

  it("uses writable temp storage on serverless hosts", () => {
    expect(uploadsRootForRuntime("/var/task", { NETLIFY: "true" })).toBe(
      path.join(os.tmpdir(), "agent-native-design", "data", "uploads"),
    );
  });
});

describe("extractUploadText", () => {
  const bytes = (text: string) => new TextEncoder().encode(text);

  it("extracts valid UTF-8 text", async () => {
    expect(
      await extractUploadText(".txt", bytes("Build a pricing page")),
    ).toEqual({ textContent: "Build a pricing page" });
  });

  it("keeps truncation explicit past the extraction cap", async () => {
    const result = await extractUploadText(".md", bytes("a".repeat(61_000)));

    expect(result.textTruncated).toBe(true);
    expect(result.textContent).toHaveLength(60_000);
  });

  it("marks invalid UTF-8 unreadable instead of passing replacement characters off as text", async () => {
    const latin1 = Uint8Array.from([
      0x43, 0x61, 0x66, 0xe9, 0x20, 0x6d, 0x65, 0x6e, 0x75,
    ]);

    expect(await extractUploadText(".txt", latin1)).toEqual({
      textUnreadable: true,
    });
  });

  it("reports an empty file as having no text, not as unreadable", async () => {
    expect(await extractUploadText(".txt", bytes("  \n"))).toEqual({});
  });

  it("distinguishes unsupported office documents from empty text files", async () => {
    expect(
      await extractUploadText(".docx", Uint8Array.from([0x50, 0x4b])),
    ).toEqual({
      textUnsupported: true,
    });
  });

  it("leaves images without extraction", async () => {
    expect(
      await extractUploadText(".png", Uint8Array.from([0x89, 0x50])),
    ).toEqual({});
  });
});
