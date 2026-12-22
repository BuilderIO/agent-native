import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { RuntimeSnapshotResource } from "../../components/design/bridge/runtime-snapshot-resources";

const actionClient = vi.hoisted(() => ({ callActionBlob: vi.fn() }));
const stagedUploads = vi.hoisted(() => ({
  getTransportCeilingBytes: vi.fn(),
  stageUpload: vi.fn(),
}));

vi.mock("@agent-native/core/client/hooks", () => actionClient);
vi.mock("@agent-native/core/client/staged-upload", () => stagedUploads);
vi.mock("../../components/design/bridge/runtime-snapshot-resources", () => ({
  materializeRuntimeSnapshot: async (
    html: string,
    resources: readonly RuntimeSnapshotResource[],
  ) =>
    resources.reduce(
      (result, resource) =>
        result
          .split(`https://export.invalid/r/${resource.key}`)
          .join(
            `data:${resource.mimeType};base64,${"A".repeat(Math.ceil((resource.blob.size * 4) / 3))}`,
          ),
      html,
    ),
}));

import {
  NativeExportRenderError,
  renderNativeExportPng,
} from "./native-export-render";

const pngResponse = () => new Blob(["png"], { type: "image/png" });

function resource(
  key: string,
  sourceUrl: string,
  mimeType: string,
  bytes = 8,
): RuntimeSnapshotResource {
  return {
    key,
    sourceUrl,
    mimeType,
    blob: new Blob([new Uint8Array(bytes)], { type: mimeType }),
  };
}

const snapshotHtml =
  '<img src="https://export.invalid/r/r0"><style>@font-face{src:url("https://export.invalid/r/r1")}</style>';
const ownedImage = () =>
  resource("r0", "https://uploads.example.com/a.png", "image/png", 4_000);
const localFont = () =>
  resource("r1", "blob:https://design.example.com/font", "font/woff2", 4_000);

beforeEach(() => {
  vi.stubGlobal("window", {
    location: { origin: "https://design.example.com" },
  });
  stagedUploads.getTransportCeilingBytes.mockResolvedValue(null);
  stagedUploads.stageUpload.mockImplementation(async (data: Blob) => ({
    handle: `staged-upload:${data.type}`,
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("stages a snapshot over the transport ceiling that has nothing else to stage", async () => {
  stagedUploads.getTransportCeilingBytes.mockResolvedValue(4_000_000);
  actionClient.callActionBlob.mockResolvedValueOnce(pngResponse());

  await renderNativeExportPng({
    html: "é".repeat(2_500_000),
    width: 1,
    height: 1,
    scale: 1,
  });

  expect(stagedUploads.stageUpload).toHaveBeenCalledOnce();
  expect(stagedUploads.stageUpload).toHaveBeenCalledWith(
    expect.objectContaining({ type: "text/html" }),
    expect.objectContaining({ purpose: "design-export" }),
  );
  const [, request] = actionClient.callActionBlob.mock.calls[0] ?? [];
  expect(request).toMatchObject({ htmlHandle: "staged-upload:text/html" });
  expect(request).not.toHaveProperty("html");
});

it("sends the inlined snapshot when the host has no transport ceiling", async () => {
  actionClient.callActionBlob.mockResolvedValueOnce(pngResponse());

  await renderNativeExportPng({
    html: snapshotHtml,
    resources: [ownedImage(), localFont()],
    width: 800,
    height: 600,
    scale: 1,
  });

  const [, request] = actionClient.callActionBlob.mock.calls[0] ?? [];
  expect(request.resources).toBeUndefined();
  expect(request.html).toContain("data:image/png;base64,");
  expect(request.html).not.toContain("https://export.invalid/r/");
  expect(stagedUploads.stageUpload).not.toHaveBeenCalled();
});

it("sends owned uploads by URL and stages the rest when inlining exceeds the ceiling", async () => {
  stagedUploads.getTransportCeilingBytes.mockResolvedValue(6_000);
  actionClient.callActionBlob.mockResolvedValueOnce(pngResponse());

  await renderNativeExportPng({
    html: snapshotHtml,
    resources: [ownedImage(), localFont()],
    width: 800,
    height: 600,
    scale: 1,
  });

  expect(stagedUploads.stageUpload).toHaveBeenCalledOnce();
  expect(stagedUploads.stageUpload).toHaveBeenCalledWith(
    expect.objectContaining({ type: "font/woff2", size: 4_000 }),
    expect.objectContaining({ purpose: "design-export" }),
  );
  const [, request] = actionClient.callActionBlob.mock.calls[0] ?? [];
  expect(request.html).toBe(snapshotHtml);
  expect(request.resources).toEqual([
    { key: "r0", ownedUrl: "https://uploads.example.com/a.png" },
    { key: "r1", handle: "staged-upload:font/woff2" },
  ]);
});

it("stages a refused owned URL and retries once", async () => {
  stagedUploads.getTransportCeilingBytes.mockResolvedValue(6_000);
  actionClient.callActionBlob
    .mockRejectedValueOnce(
      Object.assign(new Error("Storage refused."), {
        errorCode: "export_owned_resource_refused",
        status: 424,
        details: { refusedKeys: ["r0"] },
      }),
    )
    .mockResolvedValueOnce(pngResponse());

  await expect(
    renderNativeExportPng({
      html: snapshotHtml,
      resources: [ownedImage(), localFont()],
      width: 800,
      height: 600,
      scale: 1,
    }),
  ).resolves.toMatchObject({ type: "image/png" });

  expect(actionClient.callActionBlob).toHaveBeenCalledTimes(2);
  expect(actionClient.callActionBlob.mock.calls[1]?.[1].resources).toEqual([
    { key: "r0", handle: "staged-upload:image/png" },
    { key: "r1", handle: "staged-upload:font/woff2" },
  ]);
});

it.each([
  { kind: "storage_unavailable", code: "export_storage_unavailable" },
  { kind: "too_large", code: "export_file_too_large" },
  { kind: "network", code: "export_resources_unavailable" },
])("maps a $kind staging failure to $code", async ({ kind, code }) => {
  stagedUploads.getTransportCeilingBytes.mockResolvedValue(6_000);
  stagedUploads.stageUpload.mockRejectedValue(
    Object.assign(new Error("Staging failed."), { kind }),
  );

  await expect(
    renderNativeExportPng({
      html: snapshotHtml,
      resources: [ownedImage(), localFont()],
      width: 800,
      height: 600,
      scale: 1,
    }),
  ).rejects.toMatchObject({ code });
  expect(actionClient.callActionBlob).not.toHaveBeenCalled();
});

it("downloads a PNG the renderer returned as a storage link", async () => {
  actionClient.callActionBlob.mockResolvedValueOnce(
    new Blob(
      [
        JSON.stringify({
          downloadUrl: "https://bucket.example.com/png?signature=fake",
          expiresAt: "2026-12-02T01:00:00.000Z",
        }),
      ],
      { type: "application/json" },
    ),
  );
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(new Blob(["png"]), {
      headers: { "content-type": "binary/octet-stream" },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);

  await expect(
    renderNativeExportPng({
      html: "<html></html>",
      width: 800,
      height: 600,
      scale: 1,
    }),
  ).resolves.toMatchObject({ type: "image/png" });
  expect(fetchMock).toHaveBeenCalledWith(
    "https://bucket.example.com/png?signature=fake",
    { credentials: "omit" },
  );
});

it("maps a blocked storage download to the typed download error", async () => {
  actionClient.callActionBlob.mockResolvedValueOnce(
    new Blob(
      [JSON.stringify({ downloadUrl: "https://bucket.example.com/png" })],
      { type: "application/json" },
    ),
  );
  vi.stubGlobal(
    "fetch",
    vi.fn().mockRejectedValue(new TypeError("Failed to fetch")),
  );

  await expect(
    renderNativeExportPng({
      html: "<html></html>",
      width: 800,
      height: 600,
      scale: 1,
    }),
  ).rejects.toMatchObject({ code: "export_download_blocked" });
});

it.each([
  { errorCode: "export_too_large", status: 413 },
  { errorCode: "export_resources_unavailable", status: 424 },
  { errorCode: "export_render_timeout", status: 504 },
  { errorCode: "export_chromium_unavailable", status: 503 },
])(
  "preserves the action error code $errorCode",
  async ({ errorCode, status }) => {
    actionClient.callActionBlob.mockRejectedValueOnce(
      Object.assign(new Error("Renderer failed."), { errorCode, status }),
    );

    await expect(
      renderNativeExportPng({
        html: "<html></html>",
        width: 800,
        height: 600,
        scale: 1,
      }),
    ).rejects.toMatchObject({
      code: errorCode,
      message: "Renderer failed.",
    } satisfies Partial<NativeExportRenderError>);
  },
);

it("maps an untyped 413 response to the typed size error", async () => {
  actionClient.callActionBlob.mockRejectedValueOnce(
    Object.assign(new Error("Request body too large."), { status: 413 }),
  );

  await expect(
    renderNativeExportPng({
      html: "<html></html>",
      width: 800,
      height: 600,
      scale: 1,
    }),
  ).rejects.toMatchObject({ code: "export_too_large" });
});

it("maps a shared action timeout to the typed export timeout", async () => {
  actionClient.callActionBlob.mockRejectedValueOnce(
    Object.assign(new Error("Action render-export-png timed out."), {
      timedOut: true,
      status: 408,
    }),
  );

  await expect(
    renderNativeExportPng({
      html: "<html></html>",
      width: 800,
      height: 600,
      scale: 1,
    }),
  ).rejects.toMatchObject({ code: "export_render_timeout" });
});

it("sends an optional crop rectangle with the render request", async () => {
  actionClient.callActionBlob.mockResolvedValueOnce(pngResponse());

  await renderNativeExportPng({
    html: "<html></html>",
    width: 800,
    height: 600,
    scale: 2,
    clip: { x: 20, y: 30, width: 100, height: 80 },
  });

  expect(actionClient.callActionBlob).toHaveBeenCalledWith(
    "render-export-png",
    expect.objectContaining({
      clip: { x: 20, y: 30, width: 100, height: 80 },
    }),
    { timeoutMs: 45_000, uiOnly: true },
  );
});

describe("staged HTML fallback", () => {
  const isHtmlBlob = expect.objectContaining({ type: "text/html" });
  const purpose = expect.objectContaining({ purpose: "design-export" });

  it("stages the HTML and sends htmlHandle when the placeholder request is over the ceiling", async () => {
    stagedUploads.getTransportCeilingBytes.mockResolvedValue(10_000);
    actionClient.callActionBlob.mockResolvedValueOnce(pngResponse());
    const html = `${snapshotHtml}<p>${"x".repeat(10_000)}</p>`;

    await renderNativeExportPng({
      html,
      resources: [ownedImage(), localFont()],
      width: 800,
      height: 600,
      scale: 1,
    });

    expect(stagedUploads.stageUpload).toHaveBeenCalledWith(isHtmlBlob, purpose);
    const [, request] = actionClient.callActionBlob.mock.calls[0] ?? [];
    expect(request).toMatchObject({
      htmlHandle: "staged-upload:text/html",
      resources: [
        { key: "r0", ownedUrl: "https://uploads.example.com/a.png" },
        { key: "r1", handle: "staged-upload:font/woff2" },
      ],
    });
    expect(request).not.toHaveProperty("html");
  });

  it("does not stage the HTML when the placeholder request fits", async () => {
    stagedUploads.getTransportCeilingBytes.mockResolvedValue(6_000);
    actionClient.callActionBlob.mockResolvedValueOnce(pngResponse());

    await renderNativeExportPng({
      html: snapshotHtml,
      resources: [ownedImage(), localFont()],
      width: 800,
      height: 600,
      scale: 1,
    });

    expect(stagedUploads.stageUpload).toHaveBeenCalledOnce();
    expect(stagedUploads.stageUpload).not.toHaveBeenCalledWith(
      isHtmlBlob,
      purpose,
    );
    const [, request] = actionClient.callActionBlob.mock.calls[0] ?? [];
    expect(request).toMatchObject({ html: snapshotHtml });
    expect(request).not.toHaveProperty("htmlHandle");
  });

  it("stages the HTML instead of throwing when there are zero resources and the HTML is over the ceiling", async () => {
    stagedUploads.getTransportCeilingBytes.mockResolvedValue(10_000);
    actionClient.callActionBlob.mockResolvedValueOnce(pngResponse());

    await renderNativeExportPng({
      html: `<p>${"x".repeat(10_000)}</p>`,
      width: 800,
      height: 600,
      scale: 1,
    });

    expect(stagedUploads.stageUpload).toHaveBeenCalledOnce();
    expect(stagedUploads.stageUpload).toHaveBeenCalledWith(isHtmlBlob, purpose);
    const [, request] = actionClient.callActionBlob.mock.calls[0] ?? [];
    expect(request).toMatchObject({
      htmlHandle: "staged-upload:text/html",
      resources: [],
    });
    expect(request).not.toHaveProperty("html");
  });

  it("throws export_too_large when the htmlHandle request still exceeds the ceiling", async () => {
    stagedUploads.getTransportCeilingBytes.mockResolvedValue(50);

    await expect(
      renderNativeExportPng({
        html: "x".repeat(100),
        width: 800,
        height: 600,
        scale: 1,
      }),
    ).rejects.toMatchObject({
      name: "NativeExportRenderError",
      code: "export_too_large",
    });
    expect(actionClient.callActionBlob).not.toHaveBeenCalled();
  });
});
