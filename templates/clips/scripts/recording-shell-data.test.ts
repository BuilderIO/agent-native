import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";

import recordingShellData, {
  config,
} from "../netlify/edge-functions/recording-shell-data.js";
import { checkLiveRecordingData } from "./check-live-recording-data.js";

const ROOT_ONLY_DATA = '[{"_1":2},"root",{"_3":4},"data",{}]\n';

afterEach(() => vi.unstubAllGlobals());

const serve = (asset: () => Response) =>
  vi.stubGlobal("fetch", async () => asset());

const answer = (url: URL | RequestInfo) =>
  recordingShellData(new Request(url as URL));

describe("/r/<id>.data on Netlify", () => {
  it("matches data requests and leaves the HTML shell to the redirect", () => {
    const pattern = new RegExp(config.pattern);
    expect(pattern.test("/r/abc123.data")).toBe(true);
    expect(pattern.test("/r/abc123")).toBe(false);
    expect(pattern.test("/share/abc123.data")).toBe(false);
  });

  it("serves unstored route data that says nothing about the clip", async () => {
    serve(() => new Response(ROOT_ONLY_DATA));
    await expect(
      checkLiveRecordingData({
        baseUrl: "https://clips.example",
        recordingId: "private-clip",
        privateText: ["Quarterly numbers"],
        request: answer as typeof fetch,
      }),
    ).resolves.toBeInstanceOf(Headers);
  });

  it("fails loudly instead of passing an HTML fallback through", async () => {
    serve(
      () =>
        new Response("<!DOCTYPE html>", {
          headers: { "content-type": "text/html" },
        }),
    );
    const response = await answer(new URL("https://clips.example/r/a.data"));
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("is declared to Netlify, with no redirect splat in mid-path", () => {
    const toml = readFileSync(
      new URL("../netlify.toml", import.meta.url),
      "utf8",
    );
    expect(toml).toContain(
      'edge_functions = "templates/clips/netlify/edge-functions"',
    );
    const sources = [...toml.matchAll(/^from = "([^"]+)"/gm)].flatMap((match) =>
      match.slice(1),
    );
    expect(sources.filter((from) => /\*./.test(from))).toEqual([]);
  });
});
