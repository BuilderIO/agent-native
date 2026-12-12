import { describe, expect, it } from "vitest";

import { stampBlockIdentityIdsOnDoc } from "./block-identity-ids";
import {
  COMMENT_TABLE_ID_BLOCK_TYPES,
  derivedCommentAnchorBlockId,
  derivedToTableCommentAnchorIds,
  derivedVideoBlockId,
  keepVideoBlockIds,
  newlySharedCommentAnchorIds,
  nfmCommentAnchorBlocks,
} from "./comment-block-anchor";
import { nfmToDoc } from "./nfm";

const L = (...lines: string[]) => lines.join("\n");

describe("comment anchor blocks", () => {
  it("reads each video's id, and derives one for a video saved without", () => {
    const blocks = nfmCommentAnchorBlocks(
      nfmToDoc(
        L(
          '<video src="https://example.com/a.mp4" id="video-saved01"></video>',
          '<video src="https://example.com/b.mp4"></video>',
        ),
      ),
    );
    expect([...blocks]).toEqual([
      ["video-saved01", { blockType: "video", saved: true, shared: false }],
      [
        derivedVideoBlockId("https://example.com/b.mp4", 0),
        { blockType: "video", saved: false, shared: false },
      ],
    ]);
  });

  it("derives the same id on every reader, and a different one per source and copy", () => {
    const id = derivedVideoBlockId("https://example.com/a.mp4", 0);
    expect(id).toMatch(/^video-[a-z0-9]{8}$/);
    expect(derivedVideoBlockId("https://example.com/a.mp4", 0)).toBe(id);
    expect(derivedVideoBlockId("https://example.com/a.mp4", 1)).not.toBe(id);
    expect(derivedVideoBlockId("https://example.com/b.mp4", 0)).not.toBe(id);

    const twice = nfmCommentAnchorBlocks(
      nfmToDoc(
        L(
          '<video src="https://example.com/a.mp4"></video>',
          '<video src="https://example.com/a.mp4"></video>',
        ),
      ),
    );
    expect([...twice.keys()]).toEqual([
      derivedVideoBlockId("https://example.com/a.mp4", 0),
      derivedVideoBlockId("https://example.com/a.mp4", 1),
    ]);
  });

  it("marks an id two blocks go by as shared, whichever comes first", () => {
    const blocks = nfmCommentAnchorBlocks(
      nfmToDoc(
        L(
          '<video src="https://example.com/b.mp4" id="video-same0001">Copy</video>',
          '<video src="https://example.com/a.mp4" id="video-other001"></video>',
          '<video src="https://example.com/a.mp4" id="video-same0001">Original</video>',
        ),
      ),
    );
    expect([...blocks]).toEqual([
      ["video-same0001", { blockType: "video", saved: true, shared: true }],
      ["video-other001", { blockType: "video", saved: true, shared: false }],
    ]);
  });

  it("leaves a saved id to its video when a video added above it derives the same one", () => {
    const src = "https://example.com/a.mp4";
    const written = derivedVideoBlockId(src, 0);
    const original = `<video src="${src}" id="${written}">Original</video>`;
    const plain = `<video src="${src}">Added</video>`;
    const blocks = nfmCommentAnchorBlocks(nfmToDoc(L(plain, original)));
    expect([...blocks]).toEqual([
      [written, { blockType: "video", saved: true, shared: false }],
    ]);
    expect(newlySharedCommentAnchorIds(original, L(plain, original))).toEqual(
      [],
    );
    expect(newlySharedCommentAnchorIds(original, L(original, plain))).toEqual(
      [],
    );
    expect(
      newlySharedCommentAnchorIds(original, L(original, original)),
    ).toEqual([written]);
  });

  it("keeps the ids a page with no saved ids derives", () => {
    const src = "https://example.com/a.mp4";
    const blocks = nfmCommentAnchorBlocks(
      nfmToDoc(
        L(
          `<video src="${src}"></video>`,
          `<video src="${src}"></video>`,
          '<video src="https://example.com/b.mp4"></video>',
        ),
      ),
    );
    expect([...blocks]).toEqual([
      [
        derivedVideoBlockId(src, 0),
        { blockType: "video", saved: false, shared: false },
      ],
      [
        derivedVideoBlockId(src, 1),
        { blockType: "video", saved: false, shared: false },
      ],
      [
        derivedVideoBlockId("https://example.com/b.mp4", 0),
        { blockType: "video", saved: false, shared: false },
      ],
    ]);
  });

  it("finds a video inside a toggle or a list item", () => {
    const blocks = nfmCommentAnchorBlocks(
      nfmToDoc(
        L(
          '<details summary="Clips">',
          '\t<video src="https://example.com/a.mp4" id="video-intoggl"></video>',
          "</details>",
          "- Item",
          '\t<video src="https://example.com/b.mp4" id="video-inlist1"></video>',
        ),
      ),
    );
    expect([...blocks.keys()]).toEqual(["video-intoggl", "video-inlist1"]);
  });
});

describe("keeping video ids through a copy that has none", () => {
  const video = (caption: string, id?: string) =>
    `<video src="https://example.com/a.mp4"${id ? ` id="${id}"` : ""}>${caption}</video>`;
  const local = L(
    video("First", "video-first"),
    video("Second", "video-second"),
  );

  it("keeps each video's id when another with its source is deleted", () => {
    expect(keepVideoBlockIds(local, video("Second"))).toBe(
      video("Second", "video-second"),
    );
  });

  it("keeps each video's id when videos with one source trade places", () => {
    expect(keepVideoBlockIds(local, L(video("Second"), video("First")))).toBe(
      L(video("Second", "video-second"), video("First", "video-first")),
    );
  });

  it("keeps the id of the one video with a source whose caption changed", () => {
    expect(
      keepVideoBlockIds(video("First", "video-first"), video("Opening")),
    ).toBe(video("Opening", "video-first"));
  });

  const ids = (nfm: string) =>
    [...nfm.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id);

  it("gives a video it can't tell apart a new id, never another video's", () => {
    const twins = L(video("", "video-one"), video("", "video-two"));
    const [single] = ids(keepVideoBlockIds(twins, video("")));
    expect(single).toMatch(/^video-/);
    expect(["video-one", "video-two"]).not.toContain(single);
    const renamed = ids(
      keepVideoBlockIds(local, L(video("Opening"), video("Closing"))),
    );
    expect(renamed).toHaveLength(2);
    expect(renamed).not.toContain("video-first");
    expect(renamed).not.toContain("video-second");
  });

  it("keeps the id a video saved without one goes by", () => {
    const unsaved = L(video("First"), video("Second"));
    expect(keepVideoBlockIds(unsaved, video("Second"))).toBe(
      video("Second", derivedVideoBlockId("https://example.com/a.mp4", 1)),
    );
  });

  it("tells identical videos apart by the text around them", () => {
    const sections = L(
      "Intro",
      video("", "video-first"),
      "Outro",
      video("", "video-second"),
    );
    expect(
      ids(
        keepVideoBlockIds(sections, L("Outro", video(""), "Intro", video(""))),
      ),
    ).toEqual(["video-second", "video-first"]);
  });

  it("gives no video an id other videos share, since nothing says whose it is", () => {
    const shared = L(
      video("Copy", "video-shared"),
      video("Original", "video-shared"),
    );
    const kept = ids(
      keepVideoBlockIds(shared, L(video("Copy"), video("Original"))),
    );
    expect(kept).toHaveLength(2);
    expect(kept).not.toContain("video-shared");
  });

  it("keeps identical videos' ids in order when nothing around them moved", () => {
    const twins = L(video("", "video-one"), video("", "video-two"));
    expect(keepVideoBlockIds(twins, L(video(""), video("")))).toBe(twins);
  });
});

describe("comment anchor ids for images and audio", () => {
  const PNG = "https://example.com/a.png";
  const MP3 = "https://example.com/a.mp3";

  it("keeps the ids videos saved without one already go by", () => {
    expect(derivedVideoBlockId("https://example.com/a.mp4", 0)).toBe(
      "video-5ey7lao1",
    );
  });

  it("derives an id for every image and audio clip, by type, file and copy", () => {
    const blocks = nfmCommentAnchorBlocks(
      nfmToDoc(
        L(
          `![First](${PNG})`,
          `<audio src="${MP3}"></audio>`,
          `![Second](${PNG})`,
        ),
      ),
    );
    expect([...blocks]).toEqual([
      ["image-gdlitpfu", { blockType: "image", saved: false, shared: false }],
      ["audio-nl25cxdx", { blockType: "audio", saved: false, shared: false }],
      ["image-xask6cbr", { blockType: "image", saved: false, shared: false }],
    ]);
    expect(derivedCommentAnchorBlockId("image", PNG, 0)).toBe("image-gdlitpfu");
    expect(derivedCommentAnchorBlockId("image", PNG, 1)).toBe("image-xask6cbr");
  });

  it("counts copies of a file per type, so an image doesn't move a video's id", () => {
    const blocks = nfmCommentAnchorBlocks(
      nfmToDoc(
        L(
          '<video src="https://example.com/a.mp4"></video>',
          "![](https://example.com/a.mp4)",
        ),
      ),
    );
    expect([...blocks.keys()]).toEqual([
      derivedVideoBlockId("https://example.com/a.mp4", 0),
      derivedCommentAnchorBlockId("image", "https://example.com/a.mp4", 0),
    ]);
  });

  it("goes by the derived id even where an audio tag carries an id", () => {
    const blocks = nfmCommentAnchorBlocks(
      nfmToDoc(`<audio src="${MP3}" id="audio-saved01"></audio>`),
    );
    expect([...blocks.keys()]).toEqual(["audio-nl25cxdx"]);
  });

  it("leaves images and audio alone when keeping video ids through a copy", () => {
    const page = L(
      `![First](${PNG})`,
      '<video src="https://example.com/a.mp4" id="video-first">First</video>',
      `<audio src="${MP3}"></audio>`,
    );
    const incoming = L(
      `![First](${PNG})`,
      '<video src="https://example.com/a.mp4">First</video>',
      `<audio src="${MP3}"></audio>`,
    );
    expect(keepVideoBlockIds(page, incoming)).toBe(page);
    const onlyMedia = L(`![First](${PNG})`, `<audio src="${MP3}"></audio>`);
    expect(keepVideoBlockIds(onlyMedia, onlyMedia)).toBe(onlyMedia);
  });

  it("never counts an image or audio clip as a newly shared saved id", () => {
    const before = `![First](${PNG})`;
    expect(
      newlySharedCommentAnchorIds(before, L(before, before, before)),
    ).toEqual([]);
  });
});

describe("comment anchor ids from the block table", () => {
  const PNG = "https://example.com/a.png";
  const MP3 = "https://example.com/a.mp3";
  const page = L(
    "Intro",
    `![First](${PNG})`,
    `![Second](${PNG})`,
    `<audio src="${MP3}"></audio>`,
    '<video src="https://example.com/a.mp4" id="video-saved01"></video>',
  );
  const withIds = (idsByPath: Record<string, string>) =>
    stampBlockIdentityIdsOnDoc(
      nfmToDoc(page),
      idsByPath,
      COMMENT_TABLE_ID_BLOCK_TYPES,
    );
  const ids = {
    "0": "block_intro00001",
    "1": "block_first00001",
    "2": "block_second0001",
    "3": "block_memo000001",
    "4": "block_video00001",
  };

  it("goes by each image's and audio clip's table id, kept by the page", () => {
    const blocks = nfmCommentAnchorBlocks(withIds(ids));
    expect(blocks.get("block_second0001")).toEqual({
      blockType: "image",
      saved: true,
      shared: false,
    });
    expect(blocks.get("block_memo000001")?.blockType).toBe("audio");
    expect(blocks.has("block_intro00001")).toBe(false);
    expect(blocks.has("block_video00001")).toBe(false);
    expect(blocks.get("video-saved01")?.saved).toBe(true);
  });

  it("still goes by the derived ids older threads name", () => {
    const blocks = nfmCommentAnchorBlocks(withIds(ids));
    expect(blocks.get(derivedCommentAnchorBlockId("image", PNG, 1))).toEqual({
      blockType: "image",
      saved: false,
      shared: false,
    });
  });

  it("marks an image's table id a video also saves as its id as shared", () => {
    const clash = stampBlockIdentityIdsOnDoc(
      nfmToDoc(
        L(
          `![Second](${PNG})`,
          '<video src="https://example.com/a.mp4" id="block_second0001"></video>',
        ),
      ),
      { "0": "block_second0001" },
      COMMENT_TABLE_ID_BLOCK_TYPES,
    );
    expect(nfmCommentAnchorBlocks(clash).get("block_second0001")).toEqual({
      blockType: "image",
      saved: true,
      shared: true,
    });
  });

  it("maps each derived id to the table id of the block that goes by it", () => {
    expect(derivedToTableCommentAnchorIds(withIds(ids))).toEqual(
      new Map([
        [derivedCommentAnchorBlockId("image", PNG, 0), "block_first00001"],
        [derivedCommentAnchorBlockId("image", PNG, 1), "block_second0001"],
        [derivedCommentAnchorBlockId("audio", MP3, 0), "block_memo000001"],
      ]),
    );
  });

  it("maps nothing for a block the table has no id for", () => {
    const moves = derivedToTableCommentAnchorIds(
      withIds({ "2": "block_second0001" }),
    );
    expect([...moves.values()]).toEqual(["block_second0001"]);
    expect(derivedToTableCommentAnchorIds(nfmToDoc(page)).size).toBe(0);
  });
});
