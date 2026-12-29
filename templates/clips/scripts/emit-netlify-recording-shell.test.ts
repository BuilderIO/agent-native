import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { CLIPS_RECORDING_BOOTSTRAP_MARKER } from "../app/lib/recording-player-bootstrap.js";
import {
  assertImpersonalRecordingShellData,
  assertImpersonalRecordingShellHtml,
  emitNetlifyRecordingShell,
  STATIC_RECORDING_SHELL_DATA,
  STATIC_RECORDING_SHELL_HTML,
} from "./emit-netlify-recording-shell.js";

const cleanup: string[] = [];
afterEach(async () => {
  await Promise.all(
    cleanup.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

const IMPERSONAL_SHELL_HTML = `<!doctype html><html><head><script ${CLIPS_RECORDING_BOOTSTRAP_MARKER}>()</script></head><body><script>window.__reactRouterContext={}</script></body></html>`;

const ROOT_ONLY_DATA = '[{"_1":2},"root",{"_3":4},"data",{}]\n';

describe("Netlify static /r/* recording shell emitter", () => {
  it("copies the prerendered shell outside /r/* while keeping the original client file intact", async () => {
    const publishDir = await mkdtemp(path.join(os.tmpdir(), "clips-r-shell-"));
    cleanup.push(publishDir);
    const sourceDir = path.join(publishDir, "r", "_shell");
    await mkdir(sourceDir, { recursive: true });
    await writeFile(path.join(sourceDir, "index.html"), IMPERSONAL_SHELL_HTML);
    await writeFile(path.join(publishDir, "r", "_shell.data"), ROOT_ONLY_DATA);

    const { htmlTarget, dataTarget } = emitNetlifyRecordingShell({
      publishDir,
    });

    expect(path.basename(htmlTarget)).toBe(STATIC_RECORDING_SHELL_HTML);
    expect(path.basename(dataTarget)).toBe(STATIC_RECORDING_SHELL_DATA);
    expect(await readFile(htmlTarget, "utf8")).toBe(IMPERSONAL_SHELL_HTML);
    expect(await readFile(path.join(sourceDir, "index.html"), "utf8")).toBe(
      IMPERSONAL_SHELL_HTML,
    );
    expect(await readFile(dataTarget, "utf8")).toBe(ROOT_ONLY_DATA);
  });

  it("refuses to emit HTML that leaks video URLs, thumbnails, discovery payloads, or sentinel paths", () => {
    expect(() =>
      assertImpersonalRecordingShellHtml(IMPERSONAL_SHELL_HTML),
    ).not.toThrow();

    expect(() =>
      assertImpersonalRecordingShellHtml(
        `${IMPERSONAL_SHELL_HTML}<!-- /api/video/secret-id -->`,
      ),
    ).toThrow(/video URL/);

    expect(() =>
      assertImpersonalRecordingShellHtml(
        `${IMPERSONAL_SHELL_HTML}<!-- /api/thumbnail/secret-id -->`,
      ),
    ).toThrow(/thumbnail URL/);

    expect(() =>
      assertImpersonalRecordingShellHtml(
        `${IMPERSONAL_SHELL_HTML}<script id="clips-agent-context">{}</script>`,
      ),
    ).toThrow(/agent discovery/);

    expect(() =>
      assertImpersonalRecordingShellHtml(
        `${IMPERSONAL_SHELL_HTML}<!-- /r/_shell -->`,
      ),
    ).toThrow(/sentinel path/);

    expect(() =>
      assertImpersonalRecordingShellHtml(
        "<html><head></head><body><script>window.__reactRouterContext={}</script></body></html>",
      ),
    ).toThrow(/data-clips-recording-bootstrap/);
  });

  it("refuses data that holds more than the root loader", () => {
    expect(() =>
      assertImpersonalRecordingShellData(ROOT_ONLY_DATA),
    ).not.toThrow();
    expect(() =>
      assertImpersonalRecordingShellData(
        '[{"_1":2,"_3":4},"root",{},"routes/_app.r.$recordingId",{}]\n',
      ),
    ).toThrow(/only hold the root loader/);
  });

  it("throws when the prerendered /r/_shell output is missing", async () => {
    const publishDir = await mkdtemp(
      path.join(os.tmpdir(), "clips-r-shell-missing-"),
    );
    cleanup.push(publishDir);
    expect(() => emitNetlifyRecordingShell({ publishDir })).toThrow(
      /Expected prerendered recording shell/,
    );
  });
});
