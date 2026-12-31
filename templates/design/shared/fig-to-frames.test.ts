import { describe, expect, it, vi } from "vitest";

import { BROWSER_FIG_LIMITS, SERVER_FIG_LIMITS } from "./fig-file-limits.js";
import { renderHtmlTemplates } from "./fig-file-to-html.js";
import {
  completeFigImport,
  convertDecodedFigToEditableHtml,
  inspectDecodedFig,
  MAX_FIG_FILE_FRAME_HTML_BYTES,
  renderFigImport,
} from "./fig-to-frames.js";

function frame(localID: number, name: string, x: number, imageHash?: string) {
  return {
    guid: { sessionID: 1, localID },
    parentIndex: { guid: { sessionID: 1, localID: 2 }, position: `${localID}` },
    type: "FRAME",
    name,
    size: { x: 320, y: 200 },
    transform: { m00: 1, m01: 0, m02: x, m10: 0, m11: 1, m12: 40 },
    fillPaints: imageHash
      ? [{ type: "IMAGE", image: { hash: imageHash } }]
      : [{ type: "SOLID", color: { r: 1, g: 0, b: 0, a: 1 } }],
  };
}

function decodedFig(frames: ReturnType<typeof frame>[], imageHashes: string[]) {
  return {
    format: "kiwi" as const,
    version: 124,
    document: {
      nodeChanges: [
        { guid: { sessionID: 1, localID: 1 }, type: "DOCUMENT", name: "Doc" },
        {
          guid: { sessionID: 1, localID: 2 },
          parentIndex: { guid: { sessionID: 1, localID: 1 }, position: "a" },
          type: "CANVAS",
          name: "Page 1",
        },
        ...frames,
      ],
    },
    images: imageHashes.map((hash, index) => ({
      hash,
      ext: "png",
      bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, index]),
    })),
    thumbnail: null,
  };
}

const options = {
  originalName: "synthetic.fig",
  ownerEmail: "example@example.com",
  normalizeHtml: (content: string) => content,
};

describe("single-pass .fig render", () => {
  it.each([
    [
      "an absolute URL that needs escaping",
      "https://cdn.example.test/a?x=1&y='2'",
    ],
    ["a relative URL", "/api/uploads/image.png"],
  ])("matches a render with the real URL for %s", async (_label, url) => {
    const decoded = decodedFig([frame(3, "Card", 0, "image-a")], ["image-a"]);

    const result = await convertDecodedFigToEditableHtml(decoded, {
      ...options,
      uploader: vi.fn().mockResolvedValue({ url }),
    });

    const direct = renderHtmlTemplates(
      decodedFig([frame(3, "Card", 0, "image-a")], []).document,
      {
        imageMap: new Map([["image-a", url]]),
        missingImageUrl: "about:blank",
        trackUnresolvedImageRefs: true,
      },
    );
    expect(result.files[0]!.content).toBe(direct.frames[0]!.html);
    expect(result.files[0]!.content).not.toContain("fig-image.invalid");
  });

  it("rejects before uploading only a frame no URL could fit, then checks the real URLs", async () => {
    const decoded = decodedFig([frame(3, "Card", 0, "image-a")], ["image-a"]);
    const rendered = renderFigImport(decoded);
    const { html, htmlBytes } = rendered.frames[0]!;
    const { placeholder } = rendered.images[0]!;
    const urlFreeBytes =
      htmlBytes - (html.split(placeholder).length - 1) * placeholder.length;

    expect(() =>
      renderFigImport(decoded, { maxFrameHtmlBytes: urlFreeBytes - 1 }),
    ).toThrow(/too complex/);

    const maxFrameHtmlBytes = urlFreeBytes + 100;
    const cleanup = vi.fn().mockResolvedValue(true);
    await expect(
      completeFigImport(renderFigImport(decoded, { maxFrameHtmlBytes }), {
        ...options,
        maxFrameHtmlBytes,
        uploader: vi.fn().mockResolvedValue({
          url: `https://assets.example.com/${"a".repeat(1_500)}.png`,
          cleanup,
        }),
      }),
    ).rejects.toThrow(/too complex/);
    expect(cleanup).toHaveBeenCalledOnce();
  });

  it("imports a 10 MB frame instead of skipping it", () => {
    const text = Array.from({ length: 3 }, () => "x".repeat(3_500_000));
    const decoded = decodedFig([frame(3, "Detailed screen", 0)], []);
    decoded.document.nodeChanges.push(
      ...text.map((characters, index) => ({
        guid: { sessionID: 1, localID: 4 + index },
        parentIndex: {
          guid: { sessionID: 1, localID: 3 },
          position: `${index}`,
        },
        type: "TEXT",
        name: `Detailed content ${index}`,
        size: { x: 320, y: 200 },
        transform: { m00: 1, m01: 0, m02: 0, m10: 0, m11: 1, m12: 0 },
        textData: { characters },
      })),
    );

    const result = renderFigImport(decoded, {
      maxFrameHtmlBytes: MAX_FIG_FILE_FRAME_HTML_BYTES,
    });

    expect(result.frames.map((entry) => entry.frameName)).toEqual([
      "Detailed screen",
    ]);
    expect(
      text.every((content) => result.frames[0]?.html.includes(content)),
    ).toBe(true);
    expect(result.skippedFrames).toEqual([]);
  });

  it("skips only the frame its real URLs push over the limit and keeps the rest", async () => {
    const decoded = decodedFig(
      [frame(3, "Card", 0, "image-a"), frame(4, "Plain", 400)],
      ["image-a"],
    );
    const rendered = renderFigImport(decoded);
    const { placeholder } = rendered.images[0]!;
    const urlFreeBytes = rendered.frames.map(
      ({ html, htmlBytes }) =>
        htmlBytes - (html.split(placeholder).length - 1) * placeholder.length,
    );
    const maxFrameHtmlBytes = Math.max(...urlFreeBytes) + 100;

    const result = await completeFigImport(
      renderFigImport(decoded, { maxFrameHtmlBytes }),
      {
        ...options,
        maxFrameHtmlBytes,
        uploader: vi.fn().mockResolvedValue({
          url: `https://assets.example.com/${"a".repeat(1_500)}.png`,
        }),
      },
    );

    expect(result.files.map((file) => file.preferredFrame?.title)).toEqual([
      "Plain",
    ]);
    expect(result.skippedFrames).toEqual([
      { pageName: "Page 1", frameName: "Card" },
    ]);
  });

  it("deletes uploads that only a frame skipped after URL substitution used", async () => {
    const decoded = decodedFig(
      [frame(3, "Card", 0, "image-a"), frame(4, "Plain", 400, "image-b")],
      ["image-a", "image-b"],
    );
    const rendered = renderFigImport(decoded);
    const urlFreeBytes = rendered.frames.map(({ html, htmlBytes }) =>
      rendered.images.reduce(
        (bytes, { placeholder }) =>
          bytes - (html.split(placeholder).length - 1) * placeholder.length,
        htmlBytes,
      ),
    );
    const maxFrameHtmlBytes = Math.max(...urlFreeBytes) + 100;
    const cleanups = { a: vi.fn(), b: vi.fn() };
    const finalizers = { a: vi.fn(), b: vi.fn() };
    const uploader = vi.fn(async ({ filename }: { filename: string }) => {
      const key = filename.includes("image-a") ? "a" : "b";
      return {
        url:
          key === "a"
            ? `https://assets.example.com/${"a".repeat(1_500)}.png`
            : "https://assets.example.com/b.png",
        cleanup: cleanups[key].mockResolvedValue(true),
        finalize: finalizers[key].mockResolvedValue(true),
      };
    });

    const result = await completeFigImport(
      renderFigImport(decoded, { maxFrameHtmlBytes }),
      { ...options, maxFrameHtmlBytes, uploader },
    );
    await result.finalize?.();

    expect(result.skippedFrames).toEqual([
      { pageName: "Page 1", frameName: "Card" },
    ]);
    expect(cleanups.a).toHaveBeenCalledOnce();
    expect(cleanups.b).not.toHaveBeenCalled();
    expect(finalizers.a).not.toHaveBeenCalled();
    expect(finalizers.b).toHaveBeenCalledOnce();
  });

  it("does not upload images that only skipped frames use", async () => {
    const heavyName = `Card ${"x".repeat(4_000)}`;
    const decoded = decodedFig(
      [frame(3, heavyName, 0, "image-a"), frame(4, "Plain", 400)],
      ["image-a"],
    );
    const plainBytes = renderFigImport(decoded).frames.find(
      (rendered) => rendered.frameName === "Plain",
    )!.htmlBytes;
    const uploader = vi.fn();

    const result = await convertDecodedFigToEditableHtml(decoded, {
      ...options,
      uploader,
      maxFrameHtmlBytes: plainBytes + 100,
    });

    expect(uploader).not.toHaveBeenCalled();
    expect(result.files).toHaveLength(1);
    expect(result.skippedFrames).toEqual([
      { pageName: "Page 1", frameName: heavyName },
    ]);
  });

  it("saves a frame whose real URLs fit though the longest allowed URL would not", async () => {
    const decoded = decodedFig([frame(3, "Card", 0, "image-a")], ["image-a"]);
    const uploader = vi
      .fn()
      .mockResolvedValue({ url: "https://assets.example.com/a.png" });
    const { content } = (
      await convertDecodedFigToEditableHtml(decoded, { ...options, uploader })
    ).files[0]!;

    const result = await convertDecodedFigToEditableHtml(decoded, {
      ...options,
      uploader,
      maxFrameHtmlBytes: new TextEncoder().encode(content).length,
    });

    expect(result.files[0]!.content).toBe(content);
  });

  it("counts the pages frames come from, since each has its own coordinates", () => {
    const decoded = decodedFig(
      [
        frame(3, "Card", 0),
        {
          ...frame(4, "Card", 0),
          parentIndex: { guid: { sessionID: 1, localID: 5 }, position: "4" },
        },
      ],
      [],
    );
    decoded.document.nodeChanges.push({
      guid: { sessionID: 1, localID: 5 },
      parentIndex: { guid: { sessionID: 1, localID: 1 }, position: "b" },
      type: "CANVAS",
      name: "Page 2",
    });

    const rendered = renderFigImport(decoded);
    expect(rendered.pageCount).toBe(2);
    expect(rendered.frames.map(({ x, y }) => ({ x, y }))).toEqual([
      { x: 0, y: 40 },
      { x: 0, y: 40 },
    ]);
    expect(
      renderFigImport(decoded, { selection: new Set(["1:4"]) }).pageCount,
    ).toBe(1);
  });

  it("stores only the images a selection references", async () => {
    const decoded = decodedFig(
      [frame(3, "Card", 0, "image-a"), frame(4, "Banner", 400, "image-b")],
      ["image-a", "image-b", "unused"],
    );
    const uploader = vi.fn().mockResolvedValue({
      url: "https://assets.example.com/selected.png",
    });

    const rendered = renderFigImport(decoded, { selection: new Set(["1:3"]) });
    const result = await completeFigImport(rendered, { ...options, uploader });

    expect(rendered.images.map((image) => image.hash)).toEqual(["image-a"]);
    expect(uploader).toHaveBeenCalledTimes(1);
    expect(result.files).toHaveLength(1);
    expect(result.files[0]!.content).toContain(
      "url('https://assets.example.com/selected.png')",
    );
  });

  it("takes its frame budget from the limits profile", () => {
    const frames = Array.from(
      { length: SERVER_FIG_LIMITS.frames + 1 },
      (_, i) => frame(10 + i, `F${i}`, i * 400),
    );
    const decoded = decodedFig(frames, []);

    expect(() => renderFigImport(decoded)).toThrow(/too many top-level frames/);
    expect(
      renderFigImport(decoded, { limits: BROWSER_FIG_LIMITS }).frames,
    ).toHaveLength(frames.length);
  });

  it("yields to the event loop between slow frames instead of blocking", async () => {
    const order: string[] = [];
    const busy = (ms: number) => {
      const end = Date.now() + ms;
      while (Date.now() < end);
    };
    const frames = ["A", "B", "C"].map((name) => ({
      html: `<div>${name}</div>`,
      htmlBytes: 12,
      filename: `${name}.html`,
      pageName: "Page",
      frameName: name,
    }));
    setTimeout(() => order.push("timer"), 0);

    await completeFigImport(
      {
        format: "kiwi",
        pageCount: 1,
        nodeCount: 3,
        imageCount: 0,
        approximatedNodeCount: 0,
        unresolvedImageRefCount: 0,
        skipCounts: {
          unresolvedOverrideCount: 0,
          unresolvedVariableAliasCount: 0,
          missingComponentCount: 0,
          skippedNodeTypeCount: 0,
        },
        frames,
        skippedFrames: [],
        skippedLayers: [],
        imagePlaceholderPrefix: "__img_",
        images: [],
      },
      {
        originalName: "slow.fig",
        ownerEmail: "",
        uploader: vi.fn(),
        normalizeHtml: (html) => {
          busy(25);
          order.push(html);
          return html;
        },
        limits: BROWSER_FIG_LIMITS,
      },
    );

    expect(order.indexOf("timer")).toBeGreaterThan(0);
    expect(order.indexOf("timer")).toBeLessThan(order.length - 1);
  });

  it("returns plain data a Worker can post", () => {
    const rendered = renderFigImport(
      decodedFig([frame(3, "Card", 0, "image-a")], ["image-a"]),
    );

    expect(structuredClone(rendered)).toEqual(rendered);
  });
});

describe("layers outside a frame", () => {
  const picture = (localID: number, name: string, x: number) => ({
    ...frame(localID, name, x, "image-a"),
    type: "ROUNDED_RECTANGLE",
  });
  const inSection = <T extends object>(node: T) => ({
    ...node,
    parentIndex: { guid: { sessionID: 1, localID: 90 }, position: "a" },
  });
  const section = {
    ...frame(90, "Section", 1000),
    type: "SECTION",
    fillPaints: [],
  };
  const summaryOf = (rendered: ReturnType<typeof renderFigImport>) =>
    rendered.frames.map(({ frameName, x, y, width, height }) => ({
      frameName,
      x,
      y,
      width,
      height,
    }));

  it("imports a picture on the page at its own place and size", () => {
    const decoded = decodedFig(
      [frame(3, "Card", 0), picture(4, "Photo", 400)],
      ["image-a"],
    );

    const rendered = renderFigImport(decoded);

    expect(summaryOf(rendered)).toEqual([
      { frameName: "Card", x: 0, y: 40, width: 320, height: 200 },
      { frameName: "Photo", x: 400, y: 40, width: 320, height: 200 },
    ]);
    expect(rendered.frames[1]?.html).toContain(rendered.images[0]?.placeholder);
    expect(rendered.skippedLayers).toEqual([]);
    expect(inspectDecodedFig(decoded).frameCount).toBe(2);
  });

  it("imports a picture in a section", () => {
    const rendered = renderFigImport(
      decodedFig([section, inSection(picture(4, "Photo", 50))], ["image-a"]),
    );

    expect(rendered.frames.map((entry) => entry.frameName)).toEqual(["Photo"]);
    expect(rendered.skippedLayers).toEqual([]);
  });

  it("fits a rotated picture inside its screen", () => {
    const rendered = renderFigImport(
      decodedFig(
        [
          {
            ...picture(4, "Photo", 0),
            transform: { m00: 0, m01: -1, m02: 500, m10: 1, m11: 0, m12: 60 },
          },
        ],
        ["image-a"],
      ),
    );

    expect(summaryOf(rendered)).toEqual([
      { frameName: "Photo", x: 300, y: 60, width: 200, height: 320 },
    ]);
  });

  it("names other loose layers and ignores hidden ones and slices", () => {
    const rendered = renderFigImport(
      decodedFig(
        [
          frame(3, "Card", 0),
          { ...frame(4, "Note", 400), type: "TEXT" },
          { ...frame(5, "Export", 800), type: "SLICE" },
          { ...picture(6, "Hidden", 1200), visible: false } as never,
        ],
        ["image-a"],
      ),
    );

    expect(rendered.frames.map((entry) => entry.frameName)).toEqual(["Card"]);
    expect(rendered.skippedLayers).toEqual(["Note"]);
  });

  it("leaves pictures out when they would push the file past the frame limit", () => {
    const frames = Array.from({ length: SERVER_FIG_LIMITS.frames }, (_, i) =>
      frame(100 + i, `F${i}`, i * 400),
    );
    const decoded = decodedFig(
      [...frames, picture(4, "Photo", -400)],
      ["image-a"],
    );

    const rendered = renderFigImport(decoded);

    expect(rendered.frames).toHaveLength(frames.length);
    expect(rendered.skippedLayers).toEqual(["Photo"]);
  });
});

describe("which pictures an import uploads and reports", () => {
  it("uploads only the pictures a screen paints", () => {
    const decoded = decodedFig(
      [frame(3, "Card", 0, "image-a")],
      ["image-a", "unused"],
    );

    expect(renderFigImport(decoded).images.map((image) => image.hash)).toEqual([
      "image-a",
    ]);
  });

  it("reports only pictures the file does not hold as missing", () => {
    const decoded = decodedFig(
      [frame(3, "Card", 0, "too-large"), frame(4, "Other", 400, "absent")],
      [],
    );

    expect(
      renderFigImport(decoded, {
        omittedImageHashes: new Set(["too-large"]),
      }).unresolvedImageRefCount,
    ).toBe(1);
  });

  it("names the screens when none fits", () => {
    const decoded = decodedFig([frame(3, "Huge", 0)], []);
    const htmlBytes = renderFigImport(decoded).frames[0]?.htmlBytes ?? 0;

    expect(() =>
      renderFigImport(decoded, { maxFrameHtmlBytes: htmlBytes - 1 }),
    ).toThrow(/: Huge\./);
  });
});
