// @vitest-environment happy-dom

import {
  derivedCommentAnchorBlockId,
  derivedVideoBlockId,
} from "@shared/comment-block-anchor";
import { nfmQuoteAnchor } from "@shared/comment-quote-anchor";
import { nfmToDoc } from "@shared/nfm";
import { Schema } from "@tiptap/pm/model";
import { describe, expect, it } from "vitest";

import arSA from "@/i18n/ar-SA";
import deDE from "@/i18n/de-DE";
import enUS from "@/i18n/en-US";
import esES from "@/i18n/es-ES";
import frFR from "@/i18n/fr-FR";
import hiIN from "@/i18n/hi-IN";
import jaJP from "@/i18n/ja-JP";
import koKR from "@/i18n/ko-KR";
import ptBR from "@/i18n/pt-BR";
import zhCN from "@/i18n/zh-CN";
import zhTW from "@/i18n/zh-TW";

import { resolveAnchor } from "./comment-anchors";
import {
  commentAnchorBlockAt,
  commentThreadAt,
  commentThreadHoverHandlers,
  commentThreadQuote,
  LEGACY_VIDEO_COMMENT_QUOTES,
  threadCommentBlock,
} from "./comment-block-anchors";

function found<T>(value: T | null | undefined): T {
  if (value == null) throw new Error("Expected the fixture to have it");
  return value;
}

describe("comments from before videos had ids", () => {
  it("knows the video label each language quoted", () => {
    const catalogs = [
      enUS,
      arSA,
      deDE,
      esES,
      frFR,
      hiIN,
      jaJP,
      koKR,
      ptBR,
      zhCN,
      zhTW,
    ];
    for (const messages of catalogs) {
      expect(LEGACY_VIDEO_COMMENT_QUOTES).toContain(
        messages.editor.media.video,
      );
    }
  });
});

describe("the block a thread is on", () => {
  const schema = new Schema({
    nodes: {
      doc: { content: "block+" },
      paragraph: { group: "block", content: "text*" },
      video: {
        group: "block",
        atom: true,
        attrs: { src: { default: null }, blockId: { default: null } },
      },
      text: {},
    },
  });
  const page = schema.node("doc", null, [
    schema.node("paragraph", null, schema.text("Video notes")),
    schema.node("video", {
      src: "https://example.com/a.mp4",
      blockId: "video-only001",
    }),
  ]);
  const legacy = {
    quotedText: "Video",
    prefix: null,
    suffix: null,
    startOffset: null,
  };

  it("puts a thread from before videos had ids on the page's one video", () => {
    expect(threadCommentBlock(page, legacy)?.blockId).toBe("video-only001");
  });

  it("leaves a thread on the word Video in the text where it is", () => {
    expect(threadCommentBlock(page, { ...legacy, startOffset: 0 })).toBeNull();
  });

  const video = (blockId: string | null, src = "https://example.com/a.mp4") =>
    schema.node("video", { src, blockId });

  it("puts a thread on an id two videos share on neither, whichever is first", () => {
    const copied = schema.node("doc", null, [
      video("video-only001", "https://example.com/b.mp4"),
      ...page.children,
    ]);
    const thread = { block: { blockId: "video-only001" } };
    expect(threadCommentBlock(copied, thread as never)).toBeNull();
    expect(commentAnchorBlockAt(copied, 0)).toBeNull();
    const unique = schema.node("doc", null, [...page.children]);
    expect(threadCommentBlock(unique, thread as never)?.blockId).toBe(
      "video-only001",
    );
  });

  it("keeps a thread on the video that saved its id when a video added above derives the same one", () => {
    const written = derivedVideoBlockId("https://example.com/a.mp4", 0);
    const doc = schema.node("doc", null, [video(null), video(written)]);
    const thread = { block: { blockId: written } };
    expect(threadCommentBlock(doc, thread as never)).toEqual({
      blockId: written,
      blockType: "video",
      pos: 1,
      nodeSize: 1,
    });
    expect(commentAnchorBlockAt(doc, 0)).toBeNull();
  });

  it("puts an older thread on no video when the page has more than one, though only one goes by its own id", () => {
    const twoVideos = schema.node("doc", null, [
      ...page.children,
      video("video-only001"),
      video("video-other01"),
    ]);
    expect(threadCommentBlock(twoVideos, legacy)).toBeNull();
  });

  it("keeps a thread add-comment starts on the word Video on that word", () => {
    const saved = nfmToDoc(
      'Video notes\n<video src="https://example.com/a.mp4" id="video-only001"></video>',
    );
    const thread = {
      quotedText: "Video",
      ...found(nfmQuoteAnchor(saved, "Video")),
    };
    expect(threadCommentBlock(page, thread)).toBeNull();
    expect(resolveAnchor(page, thread)).toEqual({ from: 1, to: 6 });
  });
});

describe("a thread on a whole image or audio clip", () => {
  const schema = new Schema({
    nodes: {
      doc: { content: "block+" },
      paragraph: { group: "block", content: "text*" },
      video: {
        group: "block",
        atom: true,
        attrs: { src: { default: null }, blockId: { default: null } },
      },
      image: {
        group: "block",
        atom: true,
        attrs: { src: { default: null }, identityId: { default: null } },
      },
      audio: {
        group: "block",
        atom: true,
        attrs: { src: { default: null }, identityId: { default: null } },
      },
      text: {},
    },
  });
  const PNG = "https://example.com/a.png";
  const image = (src = PNG, identityId: string | null = null) =>
    schema.node("image", { src, identityId });
  const onBlock = (blockId: string, blockType: string) => ({
    block: { blockId, blockType },
    quotedText: null,
    prefix: null,
    suffix: null,
    startOffset: null,
  });

  it("is on the image its file and copy name", () => {
    const page = schema.node("doc", null, [
      image(),
      schema.node("paragraph", null, schema.text("Between")),
      image(),
    ]);
    const second = derivedCommentAnchorBlockId("image", PNG, 1);
    expect(threadCommentBlock(page, onBlock(second, "image"))).toMatchObject({
      blockId: second,
      blockType: "image",
      pos: 10,
    });
  });

  it("is on no block once its file is replaced", () => {
    const thread = onBlock(
      derivedCommentAnchorBlockId("image", PNG, 0),
      "image",
    );
    const page = schema.node("doc", null, [image("https://example.com/b.png")]);
    expect(threadCommentBlock(page, thread)).toBeNull();
  });

  it("starts a thread on an image's table id once the tab has read it", () => {
    const page = schema.node("doc", null, [image(PNG, "block_painting0001")]);
    expect(commentAnchorBlockAt(page, 0)).toMatchObject({
      blockId: "block_painting0001",
      blockType: "image",
    });
    const before = schema.node("doc", null, [image()]);
    expect(commentAnchorBlockAt(before, 0)?.blockId).toBe(
      derivedCommentAnchorBlockId("image", PNG, 0),
    );
  });

  it("keeps a thread on an image's table id when its file is replaced", () => {
    const thread = onBlock("block_painting0001", "image");
    const page = schema.node("doc", null, [
      image("https://example.com/b.png", "block_painting0001"),
    ]);
    expect(threadCommentBlock(page, thread)?.pos).toBe(0);
  });

  it("keeps a thread on its own copy when a copy of the file is added above", () => {
    const thread = onBlock("block_second0001", "image");
    const page = schema.node("doc", null, [
      image(PNG, "block_first00001"),
      image(PNG, "block_second0001"),
    ]);
    expect(threadCommentBlock(page, thread)?.pos).toBe(1);
    const added = schema.node("doc", null, [
      image(),
      image(PNG, "block_first00001"),
      image(PNG, "block_second0001"),
    ]);
    expect(threadCommentBlock(added, thread)?.pos).toBe(2);
  });

  it("still finds an older thread by the id its file gave the image", () => {
    const older = onBlock(
      derivedCommentAnchorBlockId("image", PNG, 1),
      "image",
    );
    const page = schema.node("doc", null, [
      image(PNG, "block_first00001"),
      image(PNG, "block_second0001"),
    ]);
    expect(threadCommentBlock(page, older)).toMatchObject({
      blockId: "block_second0001",
      pos: 1,
    });
  });

  it("never puts an image's thread on a video that goes by the same id", () => {
    const thread = onBlock("block_painting0001", "image");
    const video = schema.node("video", {
      src: "https://example.com/a.mp4",
      blockId: "block_painting0001",
    });
    expect(threadCommentBlock(schema.node("doc", null, [video]), thread)).toBe(
      null,
    );
  });

  it("finds the audio clip a thread on its table id is on", () => {
    const page = schema.node("doc", null, [
      schema.node("audio", {
        src: "https://example.com/a.mp3",
        identityId: "block_memo000001",
      }),
    ]);
    expect(
      threadCommentBlock(page, onBlock("block_memo000001", "audio"))?.pos,
    ).toBe(0);
  });

  it("finds the audio clip a thread is on", () => {
    const MP3 = "https://example.com/a.mp3";
    const blockId = derivedCommentAnchorBlockId("audio", MP3, 0);
    const page = schema.node("doc", null, [schema.node("audio", { src: MP3 })]);
    expect(threadCommentBlock(page, onBlock(blockId, "audio"))?.pos).toBe(0);
  });

  it("leaves a thread from before videos had ids on the one video beside images", () => {
    const page = schema.node("doc", null, [
      image(),
      schema.node("video", { src: "https://example.com/a.mp4" }),
      schema.node("audio", { src: "https://example.com/a.mp3" }),
    ]);
    expect(
      threadCommentBlock(page, {
        quotedText: "Video",
        prefix: null,
        suffix: null,
        startOffset: null,
      })?.blockType,
    ).toBe("video");
  });

  it("shows the block's name as its quote", () => {
    const t = ((key: string) => key) as Parameters<
      typeof commentThreadQuote
    >[1];
    const quote = (blockType: string) =>
      commentThreadQuote(
        { block: { blockId: "x", blockType }, quotedText: null, clip: null },
        t,
      );
    expect(quote("image")).toBe("editor.media.image");
    expect(quote("audio")).toBe("editor.media.audio");
    expect(quote("video")).toBe("editor.media.video");
    expect(quote("table")).toBeNull();
  });
});

describe("the thread under the pointer", () => {
  function page() {
    document.body.innerHTML = [
      '<p><span data-comment-thread="text">quoted</span> plain</p>',
      '<div data-comment-block-threads="first second"><video></video></div>',
    ].join("");
    return {
      quoted: found(document.querySelector("span")),
      plain: found(document.querySelector("p")),
      ring: found(document.querySelector("div")),
      video: found(document.querySelector("video")),
    };
  }

  it("is a highlight's thread, or on a video the open one of its threads", () => {
    const { quoted, plain, video } = page();
    expect(commentThreadAt(quoted)).toBe("text");
    expect(commentThreadAt(plain)).toBeNull();
    expect(commentThreadAt(video)).toBe("first");
    expect(commentThreadAt(video, "second")).toBe("second");
    expect(commentThreadAt(video, "text")).toBe("first");
  });

  it("fronts a video's thread while the pointer rests on the video", () => {
    const { plain, ring, video } = page();
    const hovered: Array<string | null> = [];
    const hover = commentThreadHoverHandlers("second", (threadId) =>
      hovered.push(threadId),
    );
    hover.onPointerOverCapture({ target: video });
    // Moving from the video onto its outline stays on the thread.
    hover.onPointerOutCapture({ target: video, relatedTarget: ring });
    hover.onPointerOutCapture({ target: ring, relatedTarget: plain });
    expect(hovered).toEqual(["second", null]);
  });
});
