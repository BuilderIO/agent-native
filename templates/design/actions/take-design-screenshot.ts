import { defineAction, fail } from "@agent-native/core/action";
import {
  MAX_TOOL_RESULT_IMAGE_BASE64_CHARS,
  MAX_TOOL_RESULT_IMAGES,
} from "@agent-native/core/agent/tool-result-images";
import {
  captureHeight,
  captureWidth,
  collectPageDiagnostics,
} from "@agent-native/core/design-harness";
import { uploadFile } from "@agent-native/core/file-upload";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { accessFilter } from "@agent-native/core/sharing";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { routeAllowedRenderRequests } from "../server/lib/design-to-figma-svg.js";
import {
  createHubSpotEmailPreview,
  sampleContactValuesSchema,
} from "../server/lib/hubspot-email-preview.js";
import { prepareScreenshotPage } from "../server/lib/screenshot-readiness.js";
import { readLiveSourceFile } from "../server/source-workspace.js";
import "../server/db/index.js";

export interface ScreenshotViewport {
  label: string;
  widthPx: number;
  heightPx: number;
}

export type {
  DiagnosticsOverflowEntry,
  DiagnosticsContrastEntry,
  DiagnosticsZeroSizeEntry,
} from "@agent-native/core/design-harness";
export interface ScreenshotDiagnostics extends ReturnType<
  typeof collectPageDiagnostics
> {
  viewport: ScreenshotViewport;
  fontLoadFailures: string[];
  consoleErrors: string[];
}

export type ScreenshotUploadError =
  | {
      code: "file_storage_not_configured";
      message: string;
    }
  | {
      code: "file_upload_failed";
      message: string;
    };

export interface ScreenshotResult {
  viewport: ScreenshotViewport;
  url: string;
  persisted: boolean;
  uploadError?: ScreenshotUploadError;
  bytes: number;
  diagnostics: ScreenshotDiagnostics;
}

const screenshotPngs = new WeakMap<ScreenshotResult, Buffer>();

const MAX_INLINE_AGENT_IMAGE_BYTES =
  Math.floor(MAX_TOOL_RESULT_IMAGE_BASE64_CHARS / 4) * 3;

interface InlineAgentImage {
  data: string;
  mediaType: "image/png" | "image/jpeg";
}

export function getScreenshotPngData(
  screenshot: ScreenshotResult,
): Buffer | undefined {
  return screenshotPngs.get(screenshot);
}

const DEFAULT_VIEWPORTS: ScreenshotViewport[] = [
  { label: "desktop", widthPx: 1280, heightPx: 800 },
  { label: "mobile", widthPx: 375, heightPx: 812 },
];

function heightForWidth(widthPx: number): number {
  if (widthPx <= 480) return Math.round(widthPx * (812 / 375));
  if (widthPx <= 900) return Math.round(widthPx * (1024 / 768));
  return Math.round(widthPx * (800 / 1280));
}

function labelForWidth(widthPx: number): string {
  if (widthPx <= 480) return `mobile-${widthPx}`;
  if (widthPx <= 900) return `tablet-${widthPx}`;
  return `desktop-${widthPx}`;
}

export function resolveViewports(
  widths?: number[],
  heights?: number[],
): ScreenshotViewport[] {
  if (!widths || widths.length === 0) return DEFAULT_VIEWPORTS;
  return widths.map((widthPx, index) => ({
    label: labelForWidth(widthPx),
    widthPx,
    heightPx: heights?.[index] || heightForWidth(widthPx),
  }));
}

export {
  importPlaywright,
  isMissingBrowserError,
  launchChromium,
} from "../server/lib/playwright-runtime.js";
import {
  importPlaywright,
  launchChromium,
  type PlaywrightModule,
} from "../server/lib/playwright-runtime.js";
import { degradeWideColorsInHtml } from "../shared/export-color-fallback.js";
import { parseEffectsFromHtml } from "../shared/native-effects.js";

export function chromiumUnavailableReason(err: unknown): string {
  const detail = err instanceof Error ? err.message : String(err);
  return (
    "A headless Chromium browser is not available in this environment, so the " +
    "visual screenshot pass cannot run here (this is expected in hosted/" +
    "serverless deploys, which do not bundle a Chromium binary). Rely on the " +
    "manual by-eye pass instead of this action. " +
    `(${detail})`
  );
}

async function liveContent(
  fileId: string,
  storedContent: string,
): Promise<string> {
  return (
    await readLiveSourceFile({
      id: fileId,
      designId: "",
      filename: "index.html",
      fileType: "html",
      content: storedContent,
      createdAt: null,
      updatedAt: null,
    })
  ).content;
}

interface NotAttached {
  screenshot: ScreenshotResult;
  reason: "too_large" | "jpeg_failed";
}

function widthsOf(screenshots: ScreenshotResult[]): string {
  return screenshots.map((s) => `${s.viewport.widthPx}px`).join(", ");
}

/** Tells the agent which screenshots it did not get inline or were not saved. */
function describeUndelivered(
  screenshots: ScreenshotResult[],
  notAttached: NotAttached[],
): string | undefined {
  const sentences: string[] = [];
  for (const reason of ["too_large", "jpeg_failed"] as const) {
    const shots = notAttached
      .filter((entry) => entry.reason === reason)
      .map((entry) => entry.screenshot);
    if (shots.length === 0) continue;
    const why =
      reason === "too_large"
        ? "was too large to attach inline"
        : "could not be attached inline because re-encoding it as JPEG failed";
    const hint = shots.some((s) => s.url) ? "; open its url to view it" : "";
    sentences.push(`The ${widthsOf(shots)} screenshot ${why}${hint}.`);
  }
  const codes = new Set(
    screenshots.flatMap((s) => (s.uploadError ? [s.uploadError.code] : [])),
  );
  for (const code of codes) {
    const shots = screenshots.filter((s) => s.uploadError?.code === code);
    sentences.push(
      `The ${widthsOf(shots)} screenshot was not saved (${code}), so it has no url.`,
    );
  }
  return sentences.length > 0 ? sentences.join(" ") : undefined;
}

export default defineAction({
  description:
    "Render a design screen's stored HTML in headless Chromium and return a " +
    "viewable screenshot URL plus a computed diagnostics report (real DOM/CSS " +
    "contrast ratios, clipped text, target bounds, overflow, broken images, zero-size " +
    "or off-screen text, console errors) for each requested viewport (default: " +
    "1280px desktop + 375px mobile). Use this for the Phase 5 visual pass — " +
    "the diagnostics are actionable immediately, and screenshots are saved " +
    "at durable URLs for review. Requires a headless Chromium binary; in hosted/serverless " +
    "deploys where one isn't available, returns `{ ok: false, reason }` " +
    "instead of throwing — fall back to a manual by-eye pass in that case. Agent calls (in-app and MCP) receive the screenshots inline as images; a screenshot that could not be saved has an empty url and a top-level message. Prefer one call with widths [600,375] for the HubSpot desktop/mobile completion pass. Optional templatePreview=hubspot-email renders documented tokens with fake sample values/contact defaults for browser-layout checks only, not HubSpot compilation or inbox proof; source and HTML export stay unchanged.",
  schema: z
    .object({
      designId: z
        .string()
        .optional()
        .describe(
          "Design project id. Required unless fileId is provided. Combined with filename to resolve the screen.",
        ),
      fileId: z
        .string()
        .optional()
        .describe(
          "Specific design_files.id to screenshot. Takes priority over designId/filename.",
        ),
      filename: z
        .string()
        .optional()
        .default("index.html")
        .describe(
          "Filename to screenshot when fileId is not provided. Defaults to index.html.",
        ),
      templatePreview: z
        .literal("hubspot-email")
        .optional()
        .describe(
          "Optional hubspot-email sample browser preview; substitutes supported template tokens in a temporary HTML copy and reports unresolved tokens. Omit for unchanged raw HTML rendering.",
        ),
      sampleContactValues: sampleContactValuesSchema
        .optional()
        .describe(
          "Optional in-memory recipient samples for templatePreview=hubspot-email only: an array of at most 8 unique {field, value} entries, with contact.field names and values of at most 500 characters. For example, [{field: 'contact.firstname', value: 'Alex'}]. Fields must match supported personalization_token calls in this frame; unknown or unused fields fail. Omit a field to use its literal default. No source or QA frame is saved.",
        ),
      targetNodeIds: z
        .array(z.string().min(1).max(256))
        .max(25)
        .optional()
        .describe(
          "Measure up to 25 data-agent-native-node-id values (HTML id for unstamped elements) at every viewport. Missing or ambiguous IDs are reported. Omit for general diagnostics.",
        ),
      widths: z
        .array(captureWidth)
        .optional()
        .describe(
          "Viewport widths in px to render. Defaults to [1280, 375] (desktop + mobile). " +
            "Height is derived per width using standard device aspect ratios.",
        ),
      heights: z
        .array(captureHeight)
        .optional()
        .describe(
          "Exact viewport heights in px, matched index-for-index against `widths`. " +
            "Use when the caller needs the screenshot's aspect ratio to match a " +
            "known on-screen rect exactly (e.g. compositing an overlay on top) " +
            "instead of the device-heuristic default. Omit an index to fall back " +
            "to the standard derived height for that width.",
        ),
    })
    .refine(
      ({ templatePreview, sampleContactValues }) =>
        sampleContactValues === undefined ||
        templatePreview === "hubspot-email",
      {
        message:
          'sampleContactValues requires templatePreview="hubspot-email".',
        path: ["sampleContactValues"],
      },
    ),
  readOnly: true,
  http: { method: "POST" },
  mcpTool: "search",
  run: async (
    {
      designId,
      fileId,
      filename,
      widths,
      heights,
      targetNodeIds,
      templatePreview,
      sampleContactValues,
    },
    ctx,
  ) => {
    if (!designId && !fileId) {
      throw new Error("designId or fileId is required.");
    }

    const db = getDb();
    const conditions = [
      accessFilter(schema.designs, schema.designShares, undefined, "viewer", {
        includePublic: true,
      }),
      fileId
        ? eq(schema.designFiles.id, fileId)
        : eq(schema.designFiles.designId, designId ?? ""),
    ];
    if (!fileId) {
      conditions.push(
        eq(schema.designFiles.filename, filename ?? "index.html"),
      );
    }

    const [file] = await db
      .select({
        id: schema.designFiles.id,
        designId: schema.designFiles.designId,
        filename: schema.designFiles.filename,
        fileType: schema.designFiles.fileType,
        content: schema.designFiles.content,
      })
      .from(schema.designFiles)
      .innerJoin(
        schema.designs,
        eq(schema.designFiles.designId, schema.designs.id),
      )
      .where(and(...conditions))
      .limit(1);

    if (!file) {
      const err = new Error("Design file not found") as Error & {
        statusCode: number;
      };
      err.statusCode = 404;
      throw err;
    }
    if (file.fileType !== "html") {
      throw new Error(
        `take-design-screenshot only supports HTML files (got "${file.fileType}").`,
      );
    }

    const html = await liveContent(file.id, file.content ?? "");
    const emailPreview =
      templatePreview === "hubspot-email"
        ? createHubSpotEmailPreview(html, sampleContactValues)
        : undefined;
    const renderHtml = emailPreview?.html ?? html;
    const native = parseEffectsFromHtml(html);
    if (
      native.errors.length ||
      native.document?.instances.some((instance) => instance.enabled)
    ) {
      fail("Native Design effects require a live editor PNG capture.", {
        errorCode: "native_export_live_frame_required",
        statusCode: 422,
      });
    }

    const captureTimings: Array<{
      stage: string;
      durationMs: number;
      viewportWidth?: number;
      status: "completed" | "failed";
      error?: { name: string; message: string };
    }> = [];
    const measure = async <T>(
      stage: string,
      work: () => Promise<T>,
      viewportWidth?: number,
    ): Promise<T> => {
      const startedAt = Date.now();
      console.info("[design-screenshot] stage started", {
        stage,
        designId: file.designId,
        fileId: file.id,
        ...(viewportWidth === undefined ? {} : { viewportWidth }),
      });
      let status: "completed" | "failed" = "failed";
      let failure: { name: string; message: string } | undefined;
      try {
        const result = await work();
        status = "completed";
        return result;
      } catch (error) {
        failure = {
          name: error instanceof Error ? error.name : "Error",
          message: error instanceof Error ? error.message : String(error),
        };
        throw error;
      } finally {
        captureTimings.push({
          stage,
          durationMs: Date.now() - startedAt,
          ...(viewportWidth === undefined ? {} : { viewportWidth }),
          status,
          ...(failure ? { error: failure } : {}),
        });
        if (status === "failed")
          console.error("[design-screenshot] stage failed", {
            designId: file.designId,
            fileId: file.id,
            captureTimings,
          });
      }
    };
    let playwright: PlaywrightModule;
    try {
      playwright = await measure("load-renderer", () => importPlaywright());
    } catch (err) {
      return { ok: false as const, reason: chromiumUnavailableReason(err) };
    }

    const viewports = resolveViewports(widths, heights);
    let browser: import("@playwright/test").Browser | undefined;
    try {
      browser = await measure("allocate-browser", () =>
        launchChromium(playwright.chromium),
      );
    } catch (err) {
      return { ok: false as const, reason: chromiumUnavailableReason(err) };
    }

    const ownerEmail = getRequestUserEmail() ?? undefined;
    const screenshots: ScreenshotResult[] = [];
    // Claude models through the Builder gateway reject a screenshot sent as a
    // URL ("internal error"), so the agent gets the pixels inline. Model
    // providers downscale wide images anyway, and 2x often exceeds the inline
    // limit, so the agent's capture is 1x. export-png runs this action with its
    // own ctx and returns no inline image to the model: its file is for a
    // person, so it keeps the 2x export scale even when the agent asked.
    // Only the in-app loop and the MCP server turn `_agentImages` into image
    // blocks; A2A and WebMCP would get an unreadable note or raw base64.
    const exportingPng = ctx?.actionName === "export-png";
    const forAgent =
      (ctx?.caller === "tool" || ctx?.caller === "mcp") && !exportingPng;
    const inlineAgentImages = new Map<ScreenshotResult, InlineAgentImage>();
    const notAttached: NotAttached[] = [];

    try {
      for (const viewport of viewports) {
        ctx?.signal?.throwIfAborted();
        const context = await measure(
          "setup-context",
          () =>
            browser!.newContext({
              viewport: { width: viewport.widthPx, height: viewport.heightPx },
              deviceScaleFactor: forAgent ? 1 : 2,
            }),
          viewport.widthPx,
        );
        const { page, requests } = await measure(
          "setup-page",
          async () => {
            await context.addInitScript(
              "globalThis.__name = globalThis.__name || function (value) { return value; };",
            );
            const requests = await routeAllowedRenderRequests(context);
            await context.routeWebSocket("**/*", () => {});
            return { page: await context.newPage(), requests };
          },
          viewport.widthPx,
        );
        const consoleErrors: string[] = [];
        const fontLoadFailures: string[] = [];
        page.on("console", (msg) => {
          if (msg.type() === "error") {
            consoleErrors.push(msg.text().slice(0, 300));
            return;
          }
          if (msg.type() === "warning" && /Alpine/.test(msg.text())) {
            consoleErrors.push(msg.text().slice(0, 300));
          }
        });
        page.on("pageerror", (err) => {
          consoleErrors.push(String(err).slice(0, 300));
        });
        page.on("requestfailed", (req) => {
          const url = req.url();
          if (/\.(woff2?|ttf|otf)(\?|$)/i.test(url) || /fonts\./i.test(url)) {
            fontLoadFailures.push(url);
          }
        });

        try {
          await measure(
            "ready",
            () =>
              prepareScreenshotPage(page, degradeWideColorsInHtml(renderHtml)),
            viewport.widthPx,
          );
          const pageDiagnostics = await measure(
            "diagnostics",
            () => page.evaluate(collectPageDiagnostics, targetNodeIds ?? []),
            viewport.widthPx,
          );
          const png = await measure(
            "capture",
            () =>
              page.screenshot({ type: "png", fullPage: true, timeout: 30_000 }),
            viewport.widthPx,
          );
          if (requests.blockedNavigations.length > 0) {
            fail(
              "The screen navigates the page away from its own document, so it cannot be captured. Remove the script that changes the page location.",
              { errorCode: "screenshot_navigated_away", statusCode: 422 },
            );
          }

          let uploaded: Awaited<ReturnType<typeof uploadFile>> | null = null;
          let uploadError: ScreenshotUploadError | undefined;
          try {
            uploaded = await measure(
              "upload",
              () =>
                uploadFile({
                  data: png,
                  mimeType: "image/png",
                  filename: `design-${file.designId}-${file.filename}-${viewport.label}.png`,
                  ownerEmail,
                }),
              viewport.widthPx,
            );
          } catch {
            uploadError = {
              code: "file_upload_failed",
              message:
                "Configured file storage rejected the screenshot upload.",
            };
          }
          if (!uploaded && !uploadError) {
            uploadError = {
              code: "file_storage_not_configured",
              message:
                "Screenshot was rendered but not returned because file storage is not configured.",
            };
          }

          const screenshot = {
            viewport,
            url: uploaded?.url ?? "",
            persisted: !!uploaded,
            ...(uploadError ? { uploadError } : {}),
            bytes: png.byteLength,
            diagnostics: {
              viewport,
              ...pageDiagnostics,
              fontLoadFailures,
              consoleErrors,
            },
          } satisfies ScreenshotResult;
          screenshots.push(screenshot);
          if (forAgent && inlineAgentImages.size < MAX_TOOL_RESULT_IMAGES) {
            const inline = await measure(
              "agent-image",
              async (): Promise<InlineAgentImage | NotAttached["reason"]> => {
                if (png.byteLength <= MAX_INLINE_AGENT_IMAGE_BYTES) {
                  return {
                    data: png.toString("base64"),
                    mediaType: "image/png",
                  };
                }
                let jpeg: Buffer;
                try {
                  jpeg = await page.screenshot({
                    type: "jpeg",
                    quality: 80,
                    fullPage: true,
                    timeout: 30_000,
                  });
                } catch {
                  return "jpeg_failed";
                }
                return jpeg.byteLength <= MAX_INLINE_AGENT_IMAGE_BYTES
                  ? { data: jpeg.toString("base64"), mediaType: "image/jpeg" }
                  : "too_large";
              },
              viewport.widthPx,
            );
            if (typeof inline === "string") {
              notAttached.push({ screenshot, reason: inline });
            } else {
              inlineAgentImages.set(screenshot, inline);
            }
          }
          if (
            screenshots.length === 1 &&
            ctx?.caller === "mcp" &&
            exportingPng
          ) {
            screenshotPngs.set(screenshot, png);
          }
        } finally {
          await measure(
            "cleanup-context",
            () => context.close(),
            viewport.widthPx,
          ).catch(() => {});
        }
      }
    } finally {
      await measure("cleanup-browser", () => browser!.close()).catch(() => {});
      console.info("[design-screenshot] stage timings", {
        designId: file.designId,
        fileId: file.id,
        captureTimings,
      });
    }

    const repairHints = new Set<string>();
    let totalIssues = 0;
    function report(count: number, hint: string) {
      totalIssues += count;
      if (count) repairHints.add(hint);
    }
    // Contrast pairs, broken images and failed fonts don't change with width,
    // so each counts once for the page rather than once per capture.
    const contrastPairs = new Set<string>();
    const unmeasuredText = new Set<string>();
    const failedResources = new Set<string>();
    for (const { diagnostics: d } of screenshots) {
      report(
        d.targets.filter((target) => target.status !== "resolved").length,
        "Read get-design-snapshot and verify the target IDs before editing.",
      );
      report(
        d.clippedText.length,
        "Check clippedBy and clippedPx for intentional cropping. For lost text, adjust the wrapper or wrapping and recheck the same viewports.",
      );
      report(
        Number(d.horizontalOverflowPx > 0) + d.overflowingElements.length,
        "Compare overflow and container widths. Let oversized children shrink or wrap.",
      );
      report(
        d.consoleErrors.length,
        "Review resource loading and console errors before judging the layout.",
      );
      report(
        d.zeroSizeOrOffscreen.length,
        "Check whether off-screen or zero-size text should be visible at this width.",
      );
      for (const f of d.lowContrastText) {
        contrastPairs.add(
          [
            f.selector,
            f.text,
            f.foreground,
            f.background,
            f.requiredRatio,
          ].join("|"),
        );
      }
      for (const f of d.unmeasuredContrastText) {
        unmeasuredText.add([f.selector, f.text, f.reason].join("|"));
      }
      for (const src of d.brokenImages) failedResources.add(`image|${src}`);
      for (const url of d.fontLoadFailures) failedResources.add(`font|${url}`);
    }
    report(
      contrastPairs.size,
      "Check the rendered background and adjust color tokens to meet requiredRatio.",
    );
    report(
      unmeasuredText.size,
      "Judge unmeasuredContrastText by eye in the screenshot: an image or gradient shows through, or a color could not be resolved.",
    );
    report(
      failedResources.size,
      "Review resource loading and console errors before judging the layout.",
    );

    const message = describeUndelivered(screenshots, notAttached);

    return {
      ok: true as const,
      designId: file.designId,
      fileId: file.id,
      filename: file.filename,
      capturedAt: new Date().toISOString(),
      captureTimings,
      ...(emailPreview ? { preview: emailPreview.preview } : {}),
      ...(forAgent && inlineAgentImages.size > 0
        ? {
            _agentImages: screenshots.flatMap((screenshot) => {
              const inline = inlineAgentImages.get(screenshot);
              return inline
                ? [
                    {
                      ...inline,
                      label: `${file.filename} (${screenshot.viewport.widthPx}px)`,
                    },
                  ]
                : [];
            }),
          }
        : {}),
      ...(message ? { message } : {}),
      screenshots,
      summary: {
        viewportsRendered: screenshots.length,
        totalDiagnosticIssues: totalIssues,
        repairHints: [...repairHints],
      },
    };
  },
});
