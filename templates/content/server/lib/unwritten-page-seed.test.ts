import { yXmlFragmentToProseMirrorRootNode } from "@tiptap/y-tiptap";
import { describe, expect, it } from "vitest";
import * as Y from "yjs";

import { createContentEditorStructuralSchema } from "../../shared/content-editor-structural-schema.js";
import { LIVE_BODY_FIELD } from "../../shared/live-body.js";
import { docToNfm, nfmToDoc } from "../../shared/nfm.js";
import {
  MAX_SERVER_SEEDED_BODY_BYTES,
  seedUpdateForBody,
} from "./unwritten-page-seed.js";

function bodyOf(update: Uint8Array): string {
  const doc = new Y.Doc();
  try {
    Y.applyUpdate(doc, update);
    expect([...doc.share.keys()]).toEqual([LIVE_BODY_FIELD]);
    return docToNfm(
      yXmlFragmentToProseMirrorRootNode(
        doc.getXmlFragment(LIVE_BODY_FIELD),
        createContentEditorStructuralSchema(),
      ).toJSON(),
    );
  } finally {
    doc.destroy();
  }
}

describe("seedUpdateForBody", () => {
  it("builds a live copy that reads back as the stored body", () => {
    const body =
      "# Goal\n\nShip the **fix** today.\n\n- One\n- Two\n\n> A quote";

    const update = seedUpdateForBody(body);

    if (!update) throw new Error("expected a seed for a representable body");
    expect(bodyOf(update)).toBe(docToNfm(nfmToDoc(body)));
  });

  it.each([
    ["an empty body", ""],
    ["a body of blank lines", "\n\n  \n"],
    ["a body of empty blocks", "<empty-block/>\n<empty-block />"],
  ])("leaves %s for the editor", (_label, body) => {
    expect(seedUpdateForBody(body)).toBeNull();
  });

  it("leaves a body the editor's schema can't keep in full", () => {
    expect(
      seedUpdateForBody(
        "Hello\n<table>\nStray text\n<tr><td>a</td></tr>\n</table>",
      ),
    ).toBeNull();
  });

  it("leaves a body longer than the server builds", () => {
    const paragraph = "word ".repeat(200).trim();
    const longBody = Array.from(
      { length: Math.ceil(MAX_SERVER_SEEDED_BODY_BYTES / paragraph.length) },
      () => paragraph,
    ).join("\n\n");

    expect(longBody.length).toBeGreaterThan(MAX_SERVER_SEEDED_BODY_BYTES);
    expect(seedUpdateForBody(longBody)).toBeNull();
    expect(seedUpdateForBody(paragraph)).not.toBeNull();
  });

  it("measures that limit in bytes, not characters", () => {
    const paragraph = "語".repeat(1000);
    const wideBody = Array.from(
      { length: Math.ceil(MAX_SERVER_SEEDED_BODY_BYTES / 3 / 1000) + 1 },
      () => paragraph,
    ).join("\n\n");

    expect(wideBody.length).toBeLessThan(MAX_SERVER_SEEDED_BODY_BYTES);
    expect(seedUpdateForBody(wideBody)).toBeNull();
  });
});
