import { describe, expect, it } from "vitest";

import { ROUTE_CHUNK_RECOVERY_BOOTSTRAP_SCRIPT } from "../shared/route-chunk-recovery-bootstrap.js";
import {
  CHUNK_RECOVERY_BOOTSTRAP_TAG,
  installEarlyHeadScripts,
} from "./early-head-scripts.js";

const TAGS = "<script>early()</script>";

async function chunksFor(
  chunks: Array<string | Uint8Array>,
): Promise<Uint8Array[]> {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(
          typeof chunk === "string" ? encoder.encode(chunk) : chunk,
        );
      }
      controller.close();
    },
  });

  const output: Uint8Array[] = [];
  const reader = installEarlyHeadScripts(body, TAGS).getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return output;
    output.push(value);
  }
}

async function htmlFor(chunks: Array<string | Uint8Array>): Promise<string> {
  const decoder = new TextDecoder();
  const output = await chunksFor(chunks);
  return (
    output.map((chunk) => decoder.decode(chunk, { stream: true })).join("") +
    decoder.decode()
  );
}

describe("installEarlyHeadScripts", () => {
  it("puts the tags directly after <head>", async () => {
    await expect(
      htmlFor(["<html><head><title>Docs</title></head><body></body></html>"]),
    ).resolves.toBe(
      `<html><head>${TAGS}<title>Docs</title></head><body></body></html>`,
    );
  });

  it("keeps the attributes of <head>, in any letter case", async () => {
    await expect(
      htmlFor(['<HTML><HEAD data-page="docs" lang="en"><title>Docs</title>']),
    ).resolves.toBe(
      `<HTML><HEAD data-page="docs" lang="en">${TAGS}<title>Docs</title>`,
    );
  });

  it("finds a <head> tag split across chunks", async () => {
    await expect(
      htmlFor(["<html><he", 'ad data-page="do', 'cs"><title>Docs</title>']),
    ).resolves.toBe(`<html><head data-page="docs">${TAGS}<title>Docs</title>`);
  });

  it("does not mistake <header> for <head>", async () => {
    await expect(htmlFor(["<html><header>Docs</header></html>"])).resolves.toBe(
      "<html><header>Docs</header></html>",
    );
  });

  it("adds the tags once, even when later content contains <head>", async () => {
    await expect(
      htmlFor(["<html><head><title>One</title>", "<pre><head></pre>", "end"]),
    ).resolves.toBe(
      `<html><head>${TAGS}<title>One</title><pre><head></pre>end`,
    );
  });

  it("keeps a character split across chunks, before and after <head>", async () => {
    const encoder = new TextEncoder();
    const before = encoder.encode("<!--é--><head>");
    const after = encoder.encode("<title>日本</title>");
    const splitBefore = before.indexOf(0xc3) + 1;
    const splitAfter = after.indexOf(0xe6) + 1;

    await expect(
      htmlFor([
        before.slice(0, splitBefore),
        before.slice(splitBefore),
        after.slice(0, splitAfter),
        after.slice(splitAfter),
      ]),
    ).resolves.toBe(`<!--é--><head>${TAGS}<title>日本</title>`);
  });

  it("passes a page without <head> through unchanged", async () => {
    await expect(htmlFor(["<p>No ", "head</p>"])).resolves.toBe(
      "<p>No head</p>",
    );
  });

  it("marks a character cut off by the end of the page", async () => {
    await expect(htmlFor(["<head>", new Uint8Array([0xc3])])).resolves.toBe(
      `<head>${TAGS}�`,
    );
  });

  it("streams each chunk on without empty ones", async () => {
    const decoder = new TextDecoder();
    const output = await chunksFor(["<head>", "<title>Docs</title>", "end"]);

    expect(output.map((chunk) => decoder.decode(chunk))).toEqual([
      `<head>${TAGS}`,
      "<title>Docs</title>",
      "end",
    ]);
  });
});

describe("CHUNK_RECOVERY_BOOTSTRAP_TAG", () => {
  it("wraps the recovery script in its marked inline tag", () => {
    expect(CHUNK_RECOVERY_BOOTSTRAP_TAG).toBe(
      `<script data-agent-native-chunk-recovery-bootstrap>${ROUTE_CHUNK_RECOVERY_BOOTSTRAP_SCRIPT}</script>`,
    );
  });
});
