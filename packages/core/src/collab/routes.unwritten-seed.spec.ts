import { beforeEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";

type StateRead = {
  _params: Record<string, string>;
  _query: Record<string, string>;
  _status?: number;
  context: Record<string, unknown>;
};

vi.mock("h3", () => ({
  defineEventHandler: (handler: unknown) => handler,
  getRouterParam: (event: StateRead, name: string) => event._params[name],
  setResponseStatus: (event: StateRead, status: number) => {
    event._status = status;
  },
  setResponseHeader: () => {},
  getRequestHeader: () => undefined,
  getQuery: (event: StateRead) => event._query,
}));

vi.mock("./ydoc-manager.js", () => ({
  getState: vi.fn(),
  getIncUpdateWithStateVector: vi.fn(),
  searchAndReplace: vi.fn(),
}));

vi.mock("./storage.js", () => ({
  uint8ArrayToBase64: (v: Uint8Array) => Buffer.from(v).toString("base64"),
  base64ToUint8Array: (s: string) => new Uint8Array(Buffer.from(s, "base64")),
}));

import { getCollabState } from "./routes.js";
import * as manager from "./ydoc-manager.js";

const base64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");

function written(text: string): Y.Doc {
  const doc = new Y.Doc();
  doc.getText("default").insert(0, text);
  return doc;
}

const unwrittenDoc = new Y.Doc();
const unwrittenState = Y.encodeStateAsUpdate(unwrittenDoc);
const unwrittenVector = Y.encodeStateVector(unwrittenDoc);
const seededDoc = written("seeded body");
const seededState = Y.encodeStateAsUpdate(seededDoc);
const seededVector = Y.encodeStateVector(seededDoc);

function stateRead(
  query: Record<string, string>,
  seedUnwritten?: (docId: string) => Promise<boolean>,
): never {
  const read: StateRead = {
    _params: { docId: "doc-1" },
    _query: query,
    context: seedUnwritten ? { _collabSeedUnwritten: seedUnwritten } : {},
  };
  return read as never;
}

function serveUnwrittenUntilSeeded(): { seed: ReturnType<typeof vi.fn> } {
  let seeded = false;
  vi.mocked(manager.getState).mockImplementation(async () =>
    seeded ? seededState : unwrittenState,
  );
  vi.mocked(manager.getIncUpdateWithStateVector).mockImplementation(async () =>
    seeded
      ? { update: seededState, stateVector: seededVector }
      : { update: unwrittenState, stateVector: unwrittenVector },
  );
  const seed = vi.fn(async () => {
    seeded = true;
    return true;
  });
  return { seed };
}

beforeEach(() => {
  vi.mocked(manager.getState).mockReset();
  vi.mocked(manager.getIncUpdateWithStateVector).mockReset();
});

describe("getCollabState for a doc nothing has written", () => {
  it("answers a full read with the state the seeder writes", async () => {
    const { seed } = serveUnwrittenUntilSeeded();

    const answer = await getCollabState(stateRead({}, seed));

    expect(seed).toHaveBeenCalledWith("doc-1");
    expect(answer).toMatchObject({ state: base64(seededState) });
    expect(answer).not.toHaveProperty("stateVector");
  });

  it("answers a diff read from a client that holds nothing with the seeded state", async () => {
    const { seed } = serveUnwrittenUntilSeeded();

    const answer = await getCollabState(
      stateRead({ stateVector: base64(unwrittenVector) }, seed),
    );

    expect(seed).toHaveBeenCalledWith("doc-1");
    expect(answer).toMatchObject({
      state: base64(seededState),
      stateVector: base64(seededVector),
    });
  });

  it("leaves the doc to a client that brings a saved copy", async () => {
    const { seed } = serveUnwrittenUntilSeeded();
    const savedCopy = Y.encodeStateVector(written("saved in this browser"));

    const answer = await getCollabState(
      stateRead({ stateVector: base64(savedCopy) }, seed),
    );

    expect(seed).not.toHaveBeenCalled();
    expect(answer).toMatchObject({ state: base64(unwrittenState) });
  });

  it("does not seed a doc that already holds writes", async () => {
    const seed = vi.fn(async () => true);
    vi.mocked(manager.getState).mockResolvedValue(seededState);
    vi.mocked(manager.getIncUpdateWithStateVector).mockResolvedValue({
      update: seededState,
      stateVector: seededVector,
    });

    await getCollabState(stateRead({}, seed));
    await getCollabState(
      stateRead({ stateVector: base64(unwrittenVector) }, seed),
    );

    expect(seed).not.toHaveBeenCalled();
  });

  it("does not seed a doc whose only write waits on an earlier one", async () => {
    const seed = vi.fn(async () => true);
    const writer = written("a");
    const before = Y.encodeStateVector(writer);
    writer.getText("default").insert(1, "b");
    const waiting = new Y.Doc();
    Y.applyUpdate(waiting, Y.encodeStateAsUpdate(writer, before));
    vi.mocked(manager.getState).mockResolvedValue(
      Y.encodeStateAsUpdate(waiting),
    );
    vi.mocked(manager.getIncUpdateWithStateVector).mockResolvedValue({
      update: Y.encodeStateAsUpdate(waiting, unwrittenVector),
      stateVector: Y.encodeStateVector(waiting),
    });

    await getCollabState(stateRead({}, seed));
    await getCollabState(
      stateRead({ stateVector: base64(unwrittenVector) }, seed),
    );

    expect(seed).not.toHaveBeenCalled();
  });

  it("reads once when no seeder is offered or the seeder declines", async () => {
    vi.mocked(manager.getState).mockResolvedValue(unwrittenState);
    const decline = vi.fn(async () => false);

    expect(await getCollabState(stateRead({}))).toMatchObject({
      state: base64(unwrittenState),
    });
    expect(await getCollabState(stateRead({}, decline))).toMatchObject({
      state: base64(unwrittenState),
    });

    expect(decline).toHaveBeenCalledTimes(1);
    expect(manager.getState).toHaveBeenCalledTimes(2);
  });
});
