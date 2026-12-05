import { afterEach, describe, expect, it, vi } from "vitest";

import { createBlockFieldSaveController } from "./blockFieldSaveController";
import {
  __resetBlockFieldSaveRegistry,
  acquireBlockFieldSaveController,
  activeControllerCount,
  blockFieldRevision,
  blockFieldSaveImplRef,
  createBlockFieldPersistenceRef,
  readBlockFieldEditorState,
  flushAllBlockFieldSaveControllersForDocument,
  flushBlockFieldSaveController,
  forgetBlockFieldSaveController,
  isBlockFieldDeleting,
  peekBlockFieldSaveController,
  releaseBlockFieldSaveController,
  setBlockFieldDeleting,
} from "./blockFieldSaveRegistry";

afterEach(() => {
  vi.useRealTimers();
  __resetBlockFieldSaveRegistry();
});

function factoryFor(key: string, initialContent = "") {
  const impl = blockFieldSaveImplRef(key);
  return () =>
    createBlockFieldSaveController({
      initialContent,
      save: (value) => impl.current(value),
    });
}

describe("blockFieldSaveRegistry", () => {
  it("returns the SAME controller instance for a key while ref-count > 0", () => {
    const key = "doc:field";
    const a = acquireBlockFieldSaveController(key, factoryFor(key));
    const b = acquireBlockFieldSaveController(key, factoryFor(key));
    expect(b).toBe(a);
    expect(activeControllerCount()).toBe(1);

    void releaseBlockFieldSaveController(key);
    const c = acquireBlockFieldSaveController(key, factoryFor(key));
    expect(c).toBe(a);
    expect(activeControllerCount()).toBe(1);
  });

  it("evicts only AFTER ref-count hits 0 and the final flush settles", async () => {
    const key = "doc:field";
    const resolvers: Array<() => void> = [];
    const saved: string[] = [];
    blockFieldSaveImplRef(key).current = (value) => {
      saved.push(value);
      return new Promise<void>((resolve) => resolvers.push(resolve));
    };

    vi.useFakeTimers();
    const controller = acquireBlockFieldSaveController(key, factoryFor(key));

    controller.change("draft");

    const released = releaseBlockFieldSaveController(key);
    expect(saved).toEqual(["draft"]);
    expect(activeControllerCount()).toBe(1);

    expect(peekBlockFieldSaveController(key)).toBe(controller);

    await act(() => {
      resolvers[0]!();
    });
    await expect(released).resolves.toBe(true);
    expect(activeControllerCount()).toBe(0);
    expect(peekBlockFieldSaveController(key)).toBeUndefined();
  });

  it("keeps a dirty controller after a failed release flush so reopen can retry", async () => {
    const key = "doc:field";
    blockFieldSaveImplRef(key).current = () =>
      Promise.reject(new Error("network"));

    const controller = acquireBlockFieldSaveController(key, factoryFor(key));
    controller.change("draft");

    void releaseBlockFieldSaveController(key);
    for (let i = 0; i < 8; i++) await Promise.resolve();

    expect(activeControllerCount()).toBe(1);
    expect(peekBlockFieldSaveController(key)).toBe(controller);
    expect(controller.pending).toBe("draft");
    expect(controller.lastSaved).toBe("");

    const saved: string[] = [];
    blockFieldSaveImplRef(key).current = (value) => {
      saved.push(value);
      return Promise.resolve();
    };
    const reopened = acquireBlockFieldSaveController(key, factoryFor(key));
    expect(reopened).toBe(controller);

    void releaseBlockFieldSaveController(key);
    for (let i = 0; i < 8; i++) await Promise.resolve();

    expect(saved).toEqual(["draft"]);
    expect(activeControllerCount()).toBe(0);
  });

  it("a flush during release still persists the latest dirty content", async () => {
    const key = "doc:field";
    const saved: string[] = [];
    blockFieldSaveImplRef(key).current = (value) => {
      saved.push(value);
      return Promise.resolve();
    };

    const controller = acquireBlockFieldSaveController(key, factoryFor(key));
    controller.change("unsaved final edit");

    void releaseBlockFieldSaveController(key);
    for (let i = 0; i < 8; i++) await Promise.resolve();

    expect(saved).toContain("unsaved final edit");
    expect(activeControllerCount()).toBe(0);
  });

  it("retains an uncertain reverted write across release and refuses reads and navigation until undo is accepted", async () => {
    vi.useFakeTimers();
    const key = "doc:field";
    let stored = "Saved";
    let available = true;
    let loseResponse = true;
    blockFieldSaveImplRef(key).current = async (value) => {
      if (!available) throw new Error("offline");
      stored = value;
      if (loseResponse) throw new Error("response lost after commit");
    };
    const controller = acquireBlockFieldSaveController(
      key,
      factoryFor(key, stored),
    );
    controller.change("Committed edit");
    await controller.flush();
    controller.change("Saved");
    available = false;
    await expect(flushBlockFieldSaveController("doc", "field")).rejects.toThrow(
      "could not be saved",
    );
    await expect(
      flushAllBlockFieldSaveControllersForDocument("doc"),
    ).rejects.toThrow("could not be saved");
    await expect(releaseBlockFieldSaveController(key)).resolves.toBe(false);
    expect(peekBlockFieldSaveController(key)).toBe(controller);
    expect(stored).toBe("Committed edit");
    expect(acquireBlockFieldSaveController(key, factoryFor(key, stored))).toBe(
      controller,
    );
    available = true;
    loseResponse = false;
    await flushBlockFieldSaveController("doc", "field");
    await flushAllBlockFieldSaveControllersForDocument("doc");
    expect(stored).toBe("Saved");
    await expect(releaseBlockFieldSaveController(key)).resolves.toBe(true);
    expect(
      acquireBlockFieldSaveController(key, factoryFor(key, stored)).lastSaved,
    ).toBe("Saved");
  });

  it("reopen BEFORE the flush settles reuses the same controller (eviction cancelled)", async () => {
    const key = "doc:field";
    const resolvers: Array<() => void> = [];
    blockFieldSaveImplRef(key).current = (value) =>
      new Promise<void>((resolve) => resolvers.push(resolve));

    const first = acquireBlockFieldSaveController(key, factoryFor(key));
    first.change("content");

    void releaseBlockFieldSaveController(key);
    expect(activeControllerCount()).toBe(1);

    const second = acquireBlockFieldSaveController(key, factoryFor(key));
    expect(second).toBe(first);

    await act(() => {
      resolvers.forEach((r) => r());
    });
    expect(activeControllerCount()).toBe(1);
    expect(peekBlockFieldSaveController(key)).toBe(second);
  });

  it("evicting a controller also removes its saveImpls entry; re-acquire rebuilds it and saves work", async () => {
    const key = "doc:field";
    const saved: string[] = [];
    blockFieldSaveImplRef(key).current = (value) => {
      saved.push(value);
      return Promise.resolve();
    };

    const first = acquireBlockFieldSaveController(key, factoryFor(key));
    first.change("first content");

    void releaseBlockFieldSaveController(key);
    for (let i = 0; i < 8; i++) await Promise.resolve();
    expect(activeControllerCount()).toBe(0);
    expect(saved).toContain("first content");

    const freshRef = blockFieldSaveImplRef(key);
    await expect(freshRef.current("anything")).rejects.toThrow(
      /No save impl registered/,
    );

    const saved2: string[] = [];
    blockFieldSaveImplRef(key).current = (value) => {
      saved2.push(value);
      return Promise.resolve();
    };
    const second = acquireBlockFieldSaveController(key, factoryFor(key));
    expect(second).not.toBe(first);
    expect(activeControllerCount()).toBe(1);

    second.change("second content");
    await second.flush();
    expect(saved2).toEqual(["second content"]);
    expect(saved).toEqual(["first content"]);
  });

  it("different keys are fully independent (no shared state or stalls)", async () => {
    const k1 = "doc:f1";
    const k2 = "doc:f2";
    const saved1: string[] = [];
    const saved2: string[] = [];
    let resolveK1!: () => void;
    blockFieldSaveImplRef(k1).current = (value) => {
      saved1.push(value);
      return new Promise<void>((resolve) => (resolveK1 = resolve));
    };
    blockFieldSaveImplRef(k2).current = (value) => {
      saved2.push(value);
      return Promise.resolve();
    };

    const c1 = acquireBlockFieldSaveController(k1, factoryFor(k1));
    const c2 = acquireBlockFieldSaveController(k2, factoryFor(k2));
    expect(c1).not.toBe(c2);
    expect(activeControllerCount()).toBe(2);

    c1.change("k1 value");
    const k1Flush = c1.flush();
    void k1Flush;
    expect(saved1).toEqual(["k1 value"]);

    c2.change("k2 value");
    await c2.flush();
    expect(saved2).toEqual(["k2 value"]);

    resolveK1();
    await k1Flush;
  });

  it("flushes only the exact requested additional field", async () => {
    const saved: string[] = [];
    for (const key of ["doc-a:notes", "doc-a:draft", "doc-b:notes"]) {
      blockFieldSaveImplRef(key).current = (value) => {
        saved.push(`${key}=${value}`);
        return Promise.resolve();
      };
      const controller = acquireBlockFieldSaveController(key, factoryFor(key));
      controller.change("pending");
    }

    await flushBlockFieldSaveController("doc-a", "notes");

    expect(saved).toEqual(["doc-a:notes=pending"]);
    expect(peekBlockFieldSaveController("doc-a:draft")?.lastSaved).toBe("");
    expect(peekBlockFieldSaveController("doc-b:notes")?.lastSaved).toBe("");
  });

  it("flushes every additional field for one document only", async () => {
    const saved: string[] = [];
    for (const key of ["doc-a:notes", "doc-a:draft", "doc-b:notes"]) {
      blockFieldSaveImplRef(key).current = (value) => {
        saved.push(`${key}=${value}`);
        return Promise.resolve();
      };
      const controller = acquireBlockFieldSaveController(key, factoryFor(key));
      controller.change("pending");
    }

    await flushAllBlockFieldSaveControllersForDocument("doc-a");

    expect(saved).toEqual(["doc-a:notes=pending", "doc-a:draft=pending"]);
    expect(peekBlockFieldSaveController("doc-b:notes")?.lastSaved).toBe("");
  });

  it("fails after attempting every field when any document field stays dirty", async () => {
    const saved: string[] = [];
    blockFieldSaveImplRef("doc:failed").current = () =>
      Promise.reject(new Error("save failed"));
    blockFieldSaveImplRef("doc:succeeds").current = (value) => {
      saved.push(value);
      return Promise.resolve();
    };
    acquireBlockFieldSaveController(
      "doc:failed",
      factoryFor("doc:failed"),
    ).change("failed value");
    acquireBlockFieldSaveController(
      "doc:succeeds",
      factoryFor("doc:succeeds"),
    ).change("saved value");

    await expect(
      flushAllBlockFieldSaveControllersForDocument("doc"),
    ).rejects.toThrow("could not be saved");
    expect(saved).toEqual(["saved value"]);
  });

  it("uses persisted SQL when the requested field is not mounted", async () => {
    await expect(
      flushBlockFieldSaveController("closed-document", "closed-field"),
    ).resolves.toBeUndefined();
  });

  it("forgets a deleted field's dirty controller so the page can still flush", async () => {
    const key = "doc:notes";
    const saved: string[] = [];
    blockFieldSaveImplRef(key).current = (value) => {
      saved.push(value);
      return Promise.reject(new Error("Property not found"));
    };
    const controller = acquireBlockFieldSaveController(key, factoryFor(key));
    controller.change("typed before the delete");
    void releaseBlockFieldSaveController(key);
    for (let i = 0; i < 8; i++) await Promise.resolve();
    await expect(
      flushAllBlockFieldSaveControllersForDocument("doc"),
    ).rejects.toThrow("could not be saved");

    forgetBlockFieldSaveController(key);

    expect(peekBlockFieldSaveController(key)).toBeUndefined();
    await expect(
      flushAllBlockFieldSaveControllersForDocument("doc"),
    ).resolves.toBeUndefined();
  });

  it("fails when an additional field remains dirty after its save rejects", async () => {
    const key = "doc:notes";
    blockFieldSaveImplRef(key).current = () =>
      Promise.reject(new Error("save failed"));
    const controller = acquireBlockFieldSaveController(key, factoryFor(key));
    controller.change("pending");

    await expect(flushBlockFieldSaveController("doc", "notes")).rejects.toThrow(
      "could not be saved",
    );
  });

  it("requires every mounted projection's live controller and observes its visual version", async () => {
    const first = createBlockFieldPersistenceRef();
    const second = createBlockFieldPersistenceRef();
    acquireBlockFieldSaveController(
      "doc:notes",
      factoryFor("doc:notes"),
      first,
    );
    acquireBlockFieldSaveController(
      "doc:notes",
      factoryFor("doc:notes"),
      second,
    );
    first.current = { version: {}, flushLatest: vi.fn(async () => true) };
    expect(readBlockFieldEditorState("doc:notes")?.clean).toBe(false);
    await expect(flushBlockFieldSaveController("doc", "notes")).rejects.toThrow(
      "unavailable",
    );
    let version = {};
    second.current = {
      get version() {
        return version;
      },
      flushLatest: vi.fn(async () => true),
    };
    const before = readBlockFieldEditorState("doc:notes")!;
    expect(before.clean).toBe(true);
    expect(readBlockFieldEditorState("doc:notes")!.visualVersion).toBe(
      before.visualVersion,
    );
    version = {};
    expect(readBlockFieldEditorState("doc:notes")!.visualVersion).not.toBe(
      before.visualVersion,
    );
    const changed = readBlockFieldEditorState("doc:notes")!.visualVersion;
    const controller = second.current;
    second.current = null;
    second.current = controller;
    expect(readBlockFieldEditorState("doc:notes")!.visualVersion).not.toBe(
      changed,
    );
    second.current = { version: {}, flushLatest: vi.fn(async () => false) };
    await expect(flushBlockFieldSaveController("doc", "notes")).rejects.toThrow(
      "could not be saved",
    );
  });

  it("drains the exact live serializer through single-field and all-field barriers", async () => {
    const saved: string[] = [];
    blockFieldSaveImplRef("doc:notes").current = async (value) => {
      saved.push(value);
    };
    const editor = createBlockFieldPersistenceRef();
    const controller = acquireBlockFieldSaveController(
      "doc:notes",
      factoryFor("doc:notes"),
      editor,
    );
    let text = "first un-emitted body";
    editor.current = {
      version: {},
      flushLatest: vi.fn(async () => {
        controller.change(text);
        await controller.flush();
        return controller.isClean;
      }),
    };
    await flushBlockFieldSaveController("doc", "notes");
    text = "second un-emitted body";
    await flushAllBlockFieldSaveControllersForDocument("doc");
    expect(saved).toEqual(["first un-emitted body", "second un-emitted body"]);
    expect(editor.current.flushLatest).toHaveBeenCalledTimes(2);
  });

  it("releases only its own projection and ignores retired cleanup after deletion and reacquisition", async () => {
    const first = createBlockFieldPersistenceRef();
    const second = createBlockFieldPersistenceRef();
    first.current = { version: {}, flushLatest: vi.fn(async () => true) };
    second.current = { version: {}, flushLatest: vi.fn(async () => true) };
    acquireBlockFieldSaveController(
      "doc:notes",
      factoryFor("doc:notes"),
      first,
    );
    acquireBlockFieldSaveController(
      "doc:notes",
      factoryFor("doc:notes"),
      second,
    );
    await expect(
      releaseBlockFieldSaveController("doc:notes", first),
    ).resolves.toBe(false);
    expect(readBlockFieldEditorState("doc:notes")?.clean).toBe(true);
    forgetBlockFieldSaveController("doc:notes");
    const current = createBlockFieldPersistenceRef();
    current.current = { version: {}, flushLatest: vi.fn(async () => true) };
    const save = acquireBlockFieldSaveController(
      "doc:notes",
      factoryFor("doc:notes"),
      current,
    );
    await expect(
      releaseBlockFieldSaveController("doc:notes", second),
    ).resolves.toBe(false);
    expect(readBlockFieldEditorState("doc:notes")?.clean).toBe(true);
    expect(peekBlockFieldSaveController("doc:notes")).toBe(save);
    await flushBlockFieldSaveController("doc", "notes");
    expect(current.current.flushLatest).toHaveBeenCalledOnce();
    expect(second.current.flushLatest).not.toHaveBeenCalled();
    await expect(
      releaseBlockFieldSaveController("doc:notes", current),
    ).resolves.toBe(true);
    expect(readBlockFieldEditorState("doc:notes")).toBeUndefined();
    expect(activeControllerCount()).toBe(0);
  });

  it("keeps a reopened projection alive when the old release's save settles", async () => {
    const first = createBlockFieldPersistenceRef();
    first.current = { version: {}, flushLatest: vi.fn(async () => true) };
    let finish!: () => void;
    blockFieldSaveImplRef("doc:notes").current = () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      });
    const controller = acquireBlockFieldSaveController(
      "doc:notes",
      factoryFor("doc:notes"),
      first,
    );
    controller.change("pending old mount");
    const released = releaseBlockFieldSaveController("doc:notes", first);
    const second = createBlockFieldPersistenceRef();
    second.current = { version: {}, flushLatest: vi.fn(async () => true) };
    expect(
      acquireBlockFieldSaveController(
        "doc:notes",
        factoryFor("doc:notes"),
        second,
      ),
    ).toBe(controller);
    await act(() => finish());
    await expect(released).resolves.toBe(false);
    const before = readBlockFieldEditorState("doc:notes")!;
    expect(before.clean).toBe(true);
    first.current = null;
    expect(readBlockFieldEditorState("doc:notes")!.visualVersion).toBe(
      before.visualVersion,
    );
    await expect(
      releaseBlockFieldSaveController("doc:notes", second),
    ).resolves.toBe(true);
    expect(activeControllerCount()).toBe(0);
  });

  it("keeps a field's revision for as long as its controller", async () => {
    const key = "doc:notes";
    blockFieldSaveImplRef(key).current = () => Promise.resolve();
    acquireBlockFieldSaveController(key, factoryFor(key));
    const revision = blockFieldRevision(key, 4);
    revision.base = 7;
    expect(blockFieldRevision(key, 4)).toBe(revision);

    await releaseBlockFieldSaveController(key);

    expect(blockFieldRevision(key, 4)).toEqual({ base: 4, stale: false });
  });

  it("clears a field's delete mark when the field is forgotten", () => {
    const key = "doc:notes";
    setBlockFieldDeleting(key, true);
    expect(isBlockFieldDeleting(key)).toBe(true);

    forgetBlockFieldSaveController(key);

    expect(isBlockFieldDeleting(key)).toBe(false);
  });
});

async function act(fn: () => void): Promise<void> {
  fn();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}
