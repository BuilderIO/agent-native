import { describe, expect, it } from "vitest";
import * as Y from "yjs";

import { writeCollabText } from "./collab-sync";
import { ContentUndoManager } from "./content-undo-manager";
import { LOCAL_EDIT_ORIGIN } from "./editor-session";

const abandonedLabel = "unreachable layer name".repeat(128);

function editor(doc: Y.Doc) {
  const content = doc.getText("content");
  const manager = new ContentUndoManager(content, {
    trackedOrigins: new Set([LOCAL_EDIT_ORIGIN]),
  });
  const write = (source: string) => {
    manager.stopCapturing();
    writeCollabText(doc, content, source, LOCAL_EDIT_ORIGIN);
  };
  return { content, manager, write };
}

function serializedContent(doc: Y.Doc) {
  return new TextDecoder().decode(Y.encodeStateAsUpdate(doc));
}

describe("collaborative content history", () => {
  it("releases an abandoned redo payload and preserves deep history and peer edits", async () => {
    const doc = new Y.Doc();
    const peer = new Y.Doc();
    const { content, manager, write } = editor(doc);
    const versions = Array.from({ length: 56 }, (_, i) => `width:${i}px`);
    for (const version of versions) write(version);
    write(content.toString() + abandonedLabel);
    manager.undo();
    expect(serializedContent(doc)).toContain(abandonedLabel);

    Y.applyUpdate(peer, Y.encodeStateAsUpdate(doc));
    peer.getText("content").insert(0, "peer;");
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(peer));
    write(content.toString() + ";height:10px");
    await Promise.resolve();
    expect(manager.canRedo()).toBe(false);
    expect(serializedContent(doc)).not.toContain(abandonedLabel);
    manager.undo();
    for (const version of [...versions].reverse()) {
      expect(content.toString()).toBe("peer;" + version);
      manager.undo();
    }
    expect(content.toString()).toBe("peer;");
    for (const version of versions) {
      manager.redo();
      expect(content.toString()).toBe("peer;" + version);
    }
    manager.redo();
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(doc));
    expect(peer.getText("content").toString()).toBe(
      "peer;width:55px;height:10px",
    );
    manager.destroy();
    peer.destroy();
    doc.destroy();
  });

  it.each([{ gc: false }, { gcFilter: () => false }])(
    "respects the document's collection policy",
    async (options) => {
      const doc = new Y.Doc(options);
      const { manager, write } = editor(doc);
      write(abandonedLabel);
      manager.undo();
      write("replacement");
      await Promise.resolve();
      expect(manager.canRedo()).toBe(false);
      expect(serializedContent(doc)).toContain(abandonedLabel);
      manager.destroy();
      doc.destroy();
    },
  );
});
