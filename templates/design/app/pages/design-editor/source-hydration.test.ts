// @vitest-environment happy-dom

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

const callAction = vi.hoisted(() => vi.fn());
vi.mock("@agent-native/core/client/hooks", () => ({ callAction }));

import {
  EAGER_SOURCE_MAX_BYTES,
  EAGER_SOURCE_MAX_FILE_BYTES,
  eagerSourceIds,
  SOURCE_HYDRATION_MAX_IN_VIEW,
  SourceHydration,
} from "./source-hydration";
import { useDesignSourceHydration } from "./use-design-source-hydration";

describe("SourceHydration", () => {
  it("loads only requested files and distinguishes empty content from an error", async () => {
    const read = vi.fn(async (id: string) => {
      if (id === "bad") throw new Error("unavailable");
      return { content: "", updatedAt: "1" };
    });
    const loader = new SourceHydration(read, () => {});
    loader.sync(
      Array.from({ length: 500 }, (_, i) => ({
        id: String(i),
        updatedAt: "1",
      })).concat({ id: "bad", updatedAt: "1" }),
    );
    expect(loader.get("1")).toEqual({ status: "unloaded" });
    await Promise.all([loader.request("0"), loader.request("bad")]);
    expect(read).toHaveBeenCalledTimes(2);
    expect(loader.get("0")).toEqual({
      status: "ready",
      content: "",
      updatedAt: "1",
    });
    expect(loader.get("bad").status).toBe("error");
    expect(loader.get("1").status).toBe("unloaded");
  });

  it("refreshes pinned and in-view sources without reading off-screen sources", async () => {
    let reads = 0;
    const read = vi.fn(async (id: string) => {
      reads += 1;
      return { content: `${id}-${reads}`, updatedAt: String(reads) };
    });
    const loader = new SourceHydration(read, () => {});
    loader.sync([
      { id: "pinned", updatedAt: "1" },
      { id: "visible", updatedAt: "1" },
      { id: "offscreen", updatedAt: "1" },
    ]);
    loader.setDemand(new Set(["pinned"]), ["visible"], ["pinned", "visible"]);
    await loader.request("pinned");
    await loader.request("visible");
    await loader.refreshVisible();

    expect(loader.get("pinned")).toMatchObject({ status: "ready" });
    expect(loader.get("visible")).toMatchObject({ status: "ready" });
    expect(read.mock.calls.map(([id]) => id)).toEqual([
      "pinned",
      "visible",
      "pinned",
      "visible",
    ]);
    expect(loader.get("offscreen").status).toBe("unloaded");
  });

  it("refreshes a visible source again after its pending read settles", async () => {
    let finish!: (value: { content: string; updatedAt: string }) => void;
    const read = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<{ content: string; updatedAt: string }>((resolve) => {
            finish = resolve;
          }),
      )
      .mockResolvedValueOnce({ content: "fresh", updatedAt: "1" });
    const loader = new SourceHydration(read, () => {});
    loader.sync([{ id: "visible", updatedAt: "1" }]);
    loader.setDemand(new Set(["visible"]), [], []);

    const initialRead = loader.request("visible");
    await vi.waitFor(() => expect(read).toHaveBeenCalledOnce());
    const refresh = loader.refreshVisible();
    finish({ content: "stale", updatedAt: "1" });
    await Promise.all([initialRead, refresh]);

    expect(read).toHaveBeenCalledTimes(2);
    expect(loader.get("visible")).toMatchObject({
      status: "ready",
      content: "fresh",
    });
  });

  it("deduplicates concurrent demand and discards stale results", async () => {
    let finish!: (value: { content: string; updatedAt: string }) => void;
    const read = vi.fn(
      () =>
        new Promise<{ content: string; updatedAt: string }>((resolve) => {
          finish = resolve;
        }),
    );
    const loader = new SourceHydration(read, () => {});
    loader.sync([{ id: "a", updatedAt: "1" }]);
    const first = loader.request("a");
    const second = loader.request("a");
    await Promise.resolve();
    expect(read).toHaveBeenCalledTimes(1);
    loader.sync([{ id: "a", updatedAt: "2" }]);
    const settled = vi.fn();
    void first.then(settled);
    finish({ content: "old", updatedAt: "1" });
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    expect(settled).not.toHaveBeenCalled();
    finish({ content: "new", updatedAt: "2" });
    await Promise.all([first, second]);
    expect(loader.get("a")).toEqual({
      status: "ready",
      content: "new",
      updatedAt: "2",
    });
  });
  it("waits for the current version when queued metadata changes", async () => {
    const finishes = new Map<
      string,
      (file: { content: string; updatedAt: string }) => void
    >();
    const read = vi.fn(
      (id: string) =>
        new Promise<{ content: string; updatedAt: string }>((resolve) =>
          finishes.set(id, resolve),
        ),
    );
    const loader = new SourceHydration(read, () => {}, 1);
    loader.sync([
      { id: "a", updatedAt: "1" },
      { id: "b", updatedAt: "1" },
    ]);
    const a = loader.request("a");
    const b = loader.request("b");
    const settled = vi.fn();
    void b.then(settled);
    await vi.waitFor(() => expect(finishes.has("a")).toBe(true));
    loader.sync([
      { id: "a", updatedAt: "1" },
      { id: "b", updatedAt: "2" },
    ]);
    finishes.get("a")?.({ content: "a", updatedAt: "1" });
    await vi.waitFor(() => expect(finishes.has("b")).toBe(true));
    expect(settled).not.toHaveBeenCalled();
    finishes.get("b")?.({ content: "current", updatedAt: "2" });
    await Promise.all([a, b]);
    expect(loader.get("b")).toEqual({
      status: "ready",
      content: "current",
      updatedAt: "2",
    });
    expect(read.mock.calls.map(([id]) => id)).toEqual(["a", "b"]);
  });

  it("settles queued leases on disposal without restarting superseded reads", async () => {
    let finish:
      | ((file: { content: string; updatedAt: string }) => void)
      | undefined;
    const read = vi.fn(
      () =>
        new Promise<{ content: string; updatedAt: string }>((resolve) => {
          finish = resolve;
        }),
    );
    const loader = new SourceHydration(read, () => {}, 1);
    loader.sync([
      { id: "a", updatedAt: "1" },
      { id: "b", updatedAt: "1" },
    ]);
    const a = loader.request("a");
    const release = loader.lease("b");
    const b = loader.request("b");
    await vi.waitFor(() => expect(read).toHaveBeenCalledOnce());
    loader.sync([
      { id: "a", updatedAt: "1" },
      { id: "b", updatedAt: "2" },
    ]);
    loader.dispose();
    await b;
    expect(loader.get("b").status).not.toBe("ready");
    release();
    finish?.({ content: "late", updatedAt: "1" });
    await a;
    expect(read).toHaveBeenCalledOnce();
    await loader.request("b");
    expect(read).toHaveBeenCalledOnce();
  });
  it("drops cached bodies and aborts in-flight reads when the loader is disposed", async () => {
    let signal: AbortSignal | undefined;
    let finish: (() => void) | undefined;
    const read = vi.fn(
      (_id: string, readSignal?: AbortSignal) =>
        new Promise<{ content: string; updatedAt: string }>(
          (resolve, reject) => {
            signal = readSignal;
            readSignal?.addEventListener(
              "abort",
              () => reject(readSignal.reason),
              {
                once: true,
              },
            );
            finish = () => resolve({ content: "late", updatedAt: "1" });
          },
        ),
    );
    const loader = new SourceHydration(read, () => {}, 1);
    loader.sync([
      { id: "cached", updatedAt: "1" },
      { id: "pending", updatedAt: "1" },
    ]);
    loader.prime("cached", { content: "cached HTML", updatedAt: "1" });
    const pending = loader.request("pending");
    await vi.waitFor(() => expect(read).toHaveBeenCalledOnce());
    expect(loader.get("cached").status).toBe("ready");

    try {
      loader.dispose();
      expect(loader.get("cached")).toEqual({ status: "unloaded" });
      expect(signal?.aborted).toBe(true);
      await pending;
      expect(loader.get("pending")).toEqual({ status: "unloaded" });
    } finally {
      finish?.();
      await pending;
    }
  });

  it("bounds concurrent reads and releases queued demand", async () => {
    const releases: Array<() => void> = [];
    let active = 0;
    let peak = 0;
    const loader = new SourceHydration(
      async () => {
        active++;
        peak = Math.max(peak, active);
        await new Promise<void>((resolve) => releases.push(resolve));
        active--;
        return { content: "<p>ready</p>", updatedAt: "1" };
      },
      () => {},
      2,
    );
    loader.sync(
      Array.from({ length: 5 }, (_, i) => ({ id: String(i), updatedAt: "1" })),
    );
    const pending = Array.from({ length: 5 }, (_, i) =>
      loader.request(String(i)),
    );
    await Promise.resolve();
    expect(peak).toBe(2);
    while (releases.length) {
      releases.splice(0).forEach((release) => release());
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    await Promise.all(pending);
    expect(peak).toBe(2);
    expect(loader.get("4").status).toBe("ready");
  });
  it("does not read a removed source and loads the current queued version", async () => {
    let finish!: () => void;
    const read = vi.fn(async (id: string) => {
      if (id === "a")
        await new Promise<void>((resolve) => {
          finish = resolve;
        });
      return { content: id, updatedAt: id === "c" ? "2" : "1" };
    });
    const changed = vi.fn();
    const loader = new SourceHydration(read, changed, 1);
    loader.sync(["a", "b", "c"].map((id) => ({ id, updatedAt: "1" })));
    const first = loader.request("a");
    const removed = loader.request("b");
    const updated = loader.request("c");
    await Promise.resolve();
    loader.sync([
      { id: "a", updatedAt: "1" },
      { id: "c", updatedAt: "2" },
    ]);
    changed.mockClear();
    finish();
    await Promise.all([first, removed, updated]);
    expect(read.mock.calls.map(([id]) => id)).toEqual(["a", "c"]);
    expect(loader.get("b").status).toBe("unloaded");
    expect(loader.get("c")).toEqual({
      status: "ready",
      content: "c",
      updatedAt: "2",
    });
    expect(changed).toHaveBeenCalled();
  });
  it("evicts least-recent clean source while keeping pinned source", async () => {
    const loader = new SourceHydration(
      async (id) => ({ content: id.repeat(4), updatedAt: "1" }),
      () => {},
      2,
      8,
    );
    loader.sync(["a", "b", "c"].map((id) => ({ id, updatedAt: "1" })));
    loader.setPinned(new Set(["a"]));
    await loader.request("a");
    await loader.request("b");
    await loader.request("c");
    expect(loader.get("a").status).toBe("ready");
    expect(loader.get("b").status).toBe("unloaded");
    expect(loader.get("c").status).toBe("ready");
  });
  it("loads wanted previews after held sources, nearest first", async () => {
    const order: string[] = [];
    const finishes: Array<() => void> = [];
    const loader = new SourceHydration(
      (id) =>
        new Promise((resolve) => {
          finishes.push(() => {
            order.push(id);
            resolve({ content: "x", updatedAt: "1" });
          });
        }),
      () => {},
      1,
    );
    loader.sync(["far", "near", "held"].map((id) => ({ id, updatedAt: "1" })));
    loader.setWanted(["near", "far"]);
    const previews = [
      loader.request("far", "low"),
      loader.request("near", "low"),
    ];
    loader.setPinned(new Set(["held"]));
    const held = loader.request("held");
    for (let i = 0; i < 3; i++) {
      await vi.waitFor(() => expect(finishes).toHaveLength(i + 1));
      finishes[i]?.();
      await Promise.resolve();
    }
    await Promise.all([...previews, held]);
    // The first preview was already reading when the held request arrived.
    expect(order).toEqual(["far", "held", "near"]);
  });

  it("keeps wanted previews within the byte budget, nearest first, without reloading", async () => {
    const read = vi.fn(async (id: string) => ({
      content: "x".repeat(4),
      updatedAt: id,
    }));
    const loader = new SourceHydration(read, () => {}, 4, 12);
    const ids = ["held", "p0", "p1", "p2", "p3"];
    loader.sync(ids.map((id) => ({ id, updatedAt: id, contentBytes: 4 })));
    loader.setPinned(new Set(["held"]));
    await loader.request("held");
    const wanted = ["p0", "p1", "p2", "p3"];
    loader.setWanted(wanted);
    await Promise.all(wanted.map((id) => loader.request(id, "low")));
    // 4 held bytes, p0 and p1 fill the budget; p2 and p3 are past it.
    expect(wanted.map((id) => loader.get(id).status)).toEqual([
      "ready",
      "ready",
      "unloaded",
      "unloaded",
    ]);
    expect(loader.get("held").status).toBe("ready");
    const reads = read.mock.calls.length;
    await Promise.all(wanted.map((id) => loader.request(id, "low")));
    expect(read).toHaveBeenCalledTimes(reads);

    // Panning re-ranks: a preview no longer wanted is evicted before any wanted one.
    loader.setWanted(["p3", "p0"]);
    await loader.request("p3", "low");
    expect(loader.get("p3").status).toBe("ready");
    expect(loader.get("p0").status).toBe("ready");
    expect(loader.get("p1").status).toBe("unloaded");
  });

  it("keeps a source that moves from wanted to pinned over the budget", async () => {
    const read = vi.fn(async (id: string) => ({
      content: "x".repeat(id === "a" ? 2 : 4),
      updatedAt: id,
    }));
    const loader = new SourceHydration(read, () => {}, 4, 10);
    loader.sync(["a", "b", "c", "d"].map((id) => ({ id, updatedAt: id })));
    loader.setDemand(new Set(["a"]), ["b", "c"], []);
    await Promise.all([
      loader.request("a"),
      loader.request("b", "low"),
      loader.request("c", "low"),
    ]);
    expect(loader.get("c").status).toBe("ready");
    // A preview that paints becomes pinned; for a moment it is in neither set
    // unless both change together.
    loader.setDemand(new Set(["a", "c", "d"]), ["b"], []);
    await loader.request("d");
    expect(["a", "b", "c", "d"].map((id) => loader.get(id).status)).toEqual([
      "ready",
      "unloaded",
      "ready",
      "ready",
    ]);
    expect(read).toHaveBeenCalledTimes(4);
  });

  it("never loads a preview bigger than the budget", async () => {
    const read = vi.fn(async (_id: string) => ({
      content: "x".repeat(20),
      updatedAt: "1",
    }));
    const loader = new SourceHydration(read, () => {}, 4, 10);
    loader.sync([{ id: "big", updatedAt: "1", contentBytes: 20 }]);
    loader.setWanted(["big"]);
    expect(loader.canLoad("big")).toBe(false);
    await loader.request("big", "low");
    expect(loader.get("big").status).toBe("unloaded");
    expect(read).not.toHaveBeenCalled();
  });

  describe("in-view sources", () => {
    const bigLoader = (maxBytes: number, ids: string[]) => {
      const read = vi.fn(async (_id: string) => ({
        content: "x".repeat(10),
        updatedAt: "1",
      }));
      const loader = new SourceHydration(read, () => {}, 4, maxBytes);
      loader.sync(ids.map((id) => ({ id, updatedAt: "1", contentBytes: 10 })));
      return { loader, read };
    };
    const status = (loader: SourceHydration, ids: string[]) =>
      ids.map((id) => loader.get(id).status);

    it("load past the byte budget while off-screen ones stay deferred", async () => {
      const ids = ["a", "b", "c", "d"];
      const { loader } = bigLoader(5, ids);
      loader.setDemand(new Set(), ids, ["a", "b", "c"]);
      for (const id of ids) await loader.request(id, "low");
      expect(status(loader, ids)).toEqual([
        "ready",
        "ready",
        "ready",
        "unloaded",
      ]);
      expect(loader.canLoad("d")).toBe(false);
    });

    it("do not count against the budget of off-screen sources", async () => {
      const ids = ["a", "b", "c"];
      const { loader } = bigLoader(10, ids);
      loader.setDemand(new Set(), ids, ["a", "b"]);
      for (const id of ids) await loader.request(id, "low");
      expect(status(loader, ids)).toEqual(["ready", "ready", "ready"]);
    });

    it("are kept while off-screen sources are evicted to stay in budget", () => {
      const { loader } = bigLoader(5, ["a", "c"]);
      loader.setDemand(new Set(), ["a", "c"], ["a"]);
      loader.prime("a", { content: "x".repeat(10), updatedAt: "1" });
      loader.prime("c", { content: "x".repeat(10), updatedAt: "1" });
      expect(status(loader, ["a", "c"])).toEqual(["ready", "unloaded"]);
    });

    it("are capped by count", async () => {
      const ids = Array.from(
        { length: SOURCE_HYDRATION_MAX_IN_VIEW + 3 },
        (_, i) => `s${i}`,
      );
      const { loader } = bigLoader(5, ids);
      loader.setDemand(new Set(), ids, ids);
      for (const id of ids) await loader.request(id, "low");
      const loaded = ids.filter((id) => loader.get(id).status === "ready");
      expect(loaded).toEqual(ids.slice(0, SOURCE_HYDRATION_MAX_IN_VIEW));
    });

    it("stay capped once the loaded ones are painted and pinned", async () => {
      const ids = Array.from(
        { length: SOURCE_HYDRATION_MAX_IN_VIEW + 3 },
        (_, i) => `s${i}`,
      );
      const { loader } = bigLoader(5, ids);
      loader.setDemand(new Set(), ids, ids);
      for (const id of ids) await loader.request(id, "low");
      const painted = ids.slice(0, SOURCE_HYDRATION_MAX_IN_VIEW);
      const rest = ids.slice(SOURCE_HYDRATION_MAX_IN_VIEW);
      loader.setDemand(new Set(painted), rest, ids);
      for (const id of rest) await loader.request(id, "low");
      expect(status(loader, rest)).toEqual(rest.map(() => "unloaded"));
      expect(status(loader, painted)).toEqual(painted.map(() => "ready"));
    });

    it("bring the sources they depend on past the budget too", async () => {
      const ids = ["a", "a.css", "b"];
      const { loader } = bigLoader(5, ids);
      loader.setDemand(new Set(), ids, ["a"], new Map([["a", ["a.css"]]]));
      for (const id of ids) await loader.request(id, "low");
      expect(status(loader, ids)).toEqual(["ready", "ready", "unloaded"]);
    });

    it("count screens, not their dependencies, against the cap", async () => {
      const screens = Array.from(
        { length: SOURCE_HYDRATION_MAX_IN_VIEW },
        (_, i) => `s${i}`,
      );
      const ids = [...screens, "shared.css"];
      const { loader } = bigLoader(5, ids);
      loader.setDemand(
        new Set(),
        ids,
        screens,
        new Map(screens.map((id) => [id, ["shared.css"]])),
      );
      for (const id of ids) await loader.request(id, "low");
      expect(ids.every((id) => loader.get(id).status === "ready")).toBe(true);
    });

    it("let a deferred screen load once the in-view set changes", async () => {
      const ids = Array.from(
        { length: SOURCE_HYDRATION_MAX_IN_VIEW + 1 },
        (_, i) => `s${i}`,
      );
      const last = `s${SOURCE_HYDRATION_MAX_IN_VIEW}`;
      const { loader } = bigLoader(5, ids);
      loader.setDemand(new Set(), ids, ids);
      for (const id of ids) await loader.request(id, "low");
      expect(loader.get(last).status).toBe("unloaded");
      expect(loader.canLoad(last)).toBe(false);
      loader.setDemand(new Set(), ids.slice(1), ids.slice(1));
      expect(loader.canLoad(last)).toBe(true);
      await loader.request(last, "low");
      expect(loader.get(last).status).toBe("ready");
    });

    it("let a deferred off-screen source load once the sources ahead of it leave", async () => {
      const ids = ["a", "b"];
      const { loader } = bigLoader(10, ids);
      loader.setDemand(new Set(), ids, []);
      await loader.request("a", "low");
      await loader.request("b", "low");
      expect(status(loader, ids)).toEqual(["ready", "unloaded"]);
      loader.setDemand(new Set(), ["b"], []);
      await loader.request("b", "low");
      expect(status(loader, ids)).toEqual(["unloaded", "ready"]);
    });
  });

  it("forgets a measured size once the source has a new version", async () => {
    const loader = new SourceHydration(
      async () => ({ content: "x".repeat(20), updatedAt: "1" }),
      () => {},
      4,
      10,
    );
    loader.sync([{ id: "p", updatedAt: "1" }]);
    loader.setWanted(["p"]);
    await loader.request("p", "low");
    // 20 measured bytes are past the budget, so the read was dropped.
    expect(loader.get("p").status).toBe("unloaded");
    expect(loader.canLoad("p")).toBe(false);
    loader.sync([{ id: "p", updatedAt: "2" }]);
    expect(loader.canLoad("p")).toBe(true);
  });

  it("counts nearer previews still reading against the budget", async () => {
    const finishes: Array<() => void> = [];
    const read = vi.fn(
      (_id: string) =>
        new Promise<{ content: string; updatedAt: string }>((resolve) => {
          finishes.push(() =>
            resolve({ content: "x".repeat(6), updatedAt: "1" }),
          );
        }),
    );
    const loader = new SourceHydration(read, () => {}, 4, 10);
    loader.sync(
      ["p0", "p1"].map((id) => ({ id, updatedAt: "1", contentBytes: 6 })),
    );
    loader.setWanted(["p0", "p1"]);
    const p0 = loader.request("p0", "low");
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(1));
    await loader.request("p1", "low");
    expect(loader.get("p1").status).toBe("unloaded");
    finishes[0]?.();
    await p0;
    expect(loader.get("p0").status).toBe("ready");
    expect(read.mock.calls.map(([id]) => id)).toEqual(["p0"]);
  });

  it("cancels queued previews that stop being wanted", async () => {
    let finish!: () => void;
    const read = vi.fn(
      (_id: string) =>
        new Promise<{ content: string; updatedAt: string }>((resolve) => {
          finish = () => resolve({ content: "x", updatedAt: "1" });
        }),
    );
    const loader = new SourceHydration(read, () => {}, 1);
    loader.sync(["a", "b"].map((id) => ({ id, updatedAt: "1" })));
    loader.setWanted(["a", "b"]);
    const a = loader.request("a", "low");
    const b = loader.request("b", "low");
    expect(loader.get("b").status).toBe("loading");
    loader.setWanted(["a"]);
    await b;
    expect(loader.get("b").status).toBe("unloaded");
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(1));
    finish();
    await a;
    expect(read.mock.calls.map(([id]) => id)).toEqual(["a"]);
  });

  it("promotes a queued preview when it is demanded", async () => {
    const finishes = new Map<string, () => void>();
    const read = vi.fn(
      (id: string) =>
        new Promise<{ content: string; updatedAt: string }>((resolve) => {
          finishes.set(id, () => resolve({ content: id, updatedAt: "1" }));
        }),
    );
    const loader = new SourceHydration(read, () => {}, 1);
    loader.sync(["busy", "a", "b"].map((id) => ({ id, updatedAt: "1" })));
    const busy = loader.request("busy");
    loader.setWanted(["a", "b"]);
    void loader.request("a", "low");
    const b = loader.request("b", "low");
    loader.setPinned(new Set(["b"]));
    void loader.request("b");
    await vi.waitFor(() => expect(finishes.has("busy")).toBe(true));
    finishes.get("busy")?.();
    await busy;
    await vi.waitFor(() => expect(finishes.has("b")).toBe(true));
    expect(finishes.has("a")).toBe(false);
    finishes.get("b")?.();
    await b;
    expect(loader.get("b").status).toBe("ready");
  });

  it("retains dirty source while a newer saved version is loading", async () => {
    let finish!: (value: { content: string; updatedAt: string }) => void;
    const read = vi
      .fn()
      .mockResolvedValueOnce({ content: "", updatedAt: "1" })
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      );
    const loader = new SourceHydration(read, () => {});
    loader.sync([{ id: "a", updatedAt: "1" }]);
    await loader.request("a");
    loader.setDirty(new Set(["a"]));
    loader.sync([{ id: "a", updatedAt: "2" }]);
    const pending = loader.request("a");
    expect(loader.get("a")).toMatchObject({
      status: "ready",
      content: "",
      refreshing: true,
    });
    await Promise.resolve();
    finish({ content: "saved", updatedAt: "2" });
    await pending;
    expect(loader.get("a")).toEqual({
      status: "ready",
      content: "saved",
      updatedAt: "2",
    });
  });
  it("keeps a temporarily leased target available even when pinned sources exceed the cache budget", async () => {
    const changed = vi.fn();
    const loader = new SourceHydration(
      async (id) => ({ content: id.repeat(10), updatedAt: "1" }),
      changed,
      4,
      5,
    );
    loader.sync([
      { id: "a", updatedAt: "1" },
      { id: "b", updatedAt: "1" },
    ]);
    loader.setPinned(new Set(["a"]));
    await loader.request("a");
    const release = loader.lease("b");
    await loader.request("b");
    expect(loader.get("b")).toMatchObject({
      status: "ready",
      content: "bbbbbbbbbb",
    });
    changed.mockClear();
    release();
    expect(loader.get("b").status).toBe("unloaded");
    expect(changed).toHaveBeenCalledOnce();
    changed.mockClear();
    loader.setPinned(new Set(["a"]));
    expect(changed).not.toHaveBeenCalled();
  });

  it("notifies when a released lease frees room for a preview", async () => {
    const changed = vi.fn();
    const loader = new SourceHydration(
      async (id) => ({
        content: "x".repeat(id === "held" ? 8 : 4),
        updatedAt: "1",
      }),
      changed,
      4,
      10,
    );
    loader.sync([
      { id: "held", updatedAt: "1" },
      { id: "p", updatedAt: "1", contentBytes: 4 },
    ]);
    const release = loader.lease("held");
    await loader.request("held");
    loader.setWanted(["p"]);
    expect(loader.canLoad("p")).toBe(false);
    changed.mockClear();
    release();
    expect(loader.get("held").status).toBe("ready");
    expect(changed).toHaveBeenCalled();
    expect(loader.canLoad("p")).toBe(true);
  });

  it("notifies when removing a pin evicts a cached source", async () => {
    const changed = vi.fn();
    const loader = new SourceHydration(
      async () => ({ content: "oversized", updatedAt: "1" }),
      changed,
      1,
      1,
    );
    loader.sync([{ id: "a", updatedAt: "1" }]);
    loader.setPinned(new Set(["a"]));
    await loader.request("a");
    changed.mockClear();
    loader.setPinned(new Set());
    expect(loader.get("a").status).toBe("unloaded");
    expect(changed).toHaveBeenCalledOnce();
    loader.setPinned(new Set());
    expect(changed).toHaveBeenCalledOnce();
  });

  it("notifies when metadata invalidates or removes cached sources, but not for no-op syncs", async () => {
    const changed = vi.fn();
    const loader = new SourceHydration(
      async () => ({ content: "cached", updatedAt: "1" }),
      changed,
    );
    loader.sync(["a", "b"].map((id) => ({ id, updatedAt: "1" })));
    await Promise.all([loader.request("a"), loader.request("b")]);
    changed.mockClear();
    loader.sync([{ id: "a", updatedAt: "2" }]);
    expect(loader.get("a").status).toBe("unloaded");
    expect(loader.get("b").status).toBe("unloaded");
    expect(changed).toHaveBeenCalledOnce();
    loader.sync([{ id: "a", updatedAt: "2" }]);
    expect(changed).toHaveBeenCalledOnce();
  });

  it("keeps a held source visible while its new version loads", async () => {
    let finish!: (value: { content: string; updatedAt: string }) => void;
    const read = vi
      .fn()
      .mockResolvedValueOnce({ content: "old", updatedAt: "1" })
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      );
    const loader = new SourceHydration(read, () => {});
    loader.sync([{ id: "a", updatedAt: "1" }]);
    loader.setPinned(new Set(["a"]));
    await loader.request("a");
    loader.sync([{ id: "a", updatedAt: "2" }]);
    expect(loader.get("a")).toMatchObject({
      status: "ready",
      content: "old",
      refreshing: true,
    });
    const refreshed = loader.request("a");
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    expect(loader.get("a")).toMatchObject({ content: "old" });
    finish({ content: "new", updatedAt: "2" });
    await refreshed;
    expect(loader.get("a")).toEqual({
      status: "ready",
      content: "new",
      updatedAt: "2",
    });
  });

  it("accepts a read newer than its metadata as the current source", async () => {
    const loader = new SourceHydration(
      async () => ({ content: "saved again", updatedAt: "3" }),
      () => {},
    );
    loader.sync([{ id: "a", updatedAt: "2" }]);
    await loader.request("a");
    expect(loader.get("a")).toEqual({
      status: "ready",
      content: "saved again",
      updatedAt: "3",
    });
    loader.sync([{ id: "a", updatedAt: "3" }]);
    expect(loader.get("a").status).toBe("ready");
  });

  it("drops a stale source once nothing holds it", async () => {
    const loader = new SourceHydration(
      async () => ({ content: "old", updatedAt: "1" }),
      () => {},
    );
    loader.sync([{ id: "a", updatedAt: "1" }]);
    loader.setPinned(new Set(["a"]));
    await loader.request("a");
    loader.sync([{ id: "a", updatedAt: "2" }]);
    loader.setPinned(new Set());
    expect(loader.get("a").status).toBe("unloaded");
  });

  it("serves a primed source before metadata lists it, without reading", async () => {
    const read = vi.fn();
    const loader = new SourceHydration(read, () => {});
    loader.sync([{ id: "a", updatedAt: "1" }]);
    loader.prime("created", { content: "<main></main>", updatedAt: "5" });
    loader.sync([{ id: "a", updatedAt: "1" }]);
    expect(loader.get("created")).toEqual({
      status: "ready",
      content: "<main></main>",
      updatedAt: "5",
    });
    loader.sync([
      { id: "a", updatedAt: "1" },
      { id: "created", updatedAt: "5" },
    ]);
    await loader.request("created");
    expect(read).not.toHaveBeenCalled();
    loader.sync([{ id: "a", updatedAt: "1" }]);
    expect(loader.get("created").status).toBe("unloaded");
  });
});

describe("eagerSourceIds", () => {
  it("loads a small design whole and a large or unsized one on demand", () => {
    const small = [
      { id: "a", contentBytes: 1024 },
      { id: "b", contentBytes: 2048 },
    ];
    expect(eagerSourceIds(small)).toEqual(["a", "b"]);
    expect(
      eagerSourceIds([...small, { id: "c", contentBytes: 8 * 1024 * 1024 }]),
    ).toEqual([]);
    expect(eagerSourceIds([...small, { id: "c", contentBytes: null }])).toEqual(
      [],
    );
    expect(
      eagerSourceIds(
        Array.from({ length: 65 }, (_, i) => ({
          id: String(i),
          contentBytes: 1,
        })),
      ),
    ).toEqual([]);
  });

  it("defers dense boards to on-demand hydration when total or single-screen bytes exceed eager caps", () => {
    const dense10 = Array.from({ length: 10 }, (_, i) => ({
      id: `s-${i}`,
      contentBytes: Math.ceil(EAGER_SOURCE_MAX_BYTES / 10) + 1,
    }));
    expect(eagerSourceIds(dense10)).toEqual([]);

    const singleDenseScreen = [
      { id: "heavy", contentBytes: EAGER_SOURCE_MAX_FILE_BYTES + 1 },
      { id: "light", contentBytes: 1024 },
    ];
    expect(eagerSourceIds(singleDenseScreen)).toEqual([]);

    const withinCaps = Array.from({ length: 4 }, (_, i) => ({
      id: `ok-${i}`,
      contentBytes: EAGER_SOURCE_MAX_FILE_BYTES,
    }));
    expect(eagerSourceIds(withinCaps)).toEqual([
      "ok-0",
      "ok-1",
      "ok-2",
      "ok-3",
    ]);
  });
});

it("rejects a queued source lease when its editor unmounts", async () => {
  const files = ["a", "b", "c", "d", "target"].map((id) => ({
    id,
    filename: `${id}.html`,
    updatedAt: "1",
  }));
  const demands: string[] = [];
  const empty = new Set<string>();
  const releases: Array<() => void> = [];
  callAction.mockImplementation(
    (_name, args) =>
      new Promise((resolve) =>
        releases.push(() =>
          resolve({
            files: [
              { id: args.fileId, content: "<main></main>", updatedAt: "1" },
            ],
          }),
        ),
      ),
  );
  let current: ReturnType<typeof useDesignSourceHydration> | undefined;
  function Harness() {
    current = useDesignSourceHydration("design", files, demands, empty, empty);
    return null;
  }
  const container = document.createElement("div");
  const root = createRoot(container);
  await act(async () => {
    root.render(createElement(Harness));
  });
  const hydration = current;
  if (!hydration?.loader) throw new Error("Source loader did not mount");
  const active = files
    .slice(0, 4)
    .map((file) => hydration.loader?.request(file.id));
  let lease: Promise<() => void> | undefined;
  await act(async () => {
    lease = hydration.leaseHydratedSource("target");
  });
  const outcome = expect(lease).rejects.toThrow(
    "Screen source could not be loaded",
  );
  await act(async () => {
    root.unmount();
  });
  await outcome;
  expect(callAction).toHaveBeenCalledTimes(4);
  for (const [, , options] of callAction.mock.calls) {
    expect(options.signal?.aborted).toBe(true);
  }
  releases.forEach((release) => release());
  await Promise.all(active);
});

it("loads preview sources without pinning them", async () => {
  const files = ["a", "b"].map((id) => ({
    id,
    filename: `${id}.html`,
    updatedAt: "1",
  }));
  const large = "x".repeat(9 * 1024 * 1024);
  callAction.mockReset();
  callAction.mockImplementation(async (_name, args) => ({
    files: [{ id: args.fileId, content: large, updatedAt: "1" }],
  }));
  const empty = new Set<string>();
  const none: string[] = [];
  let current: ReturnType<typeof useDesignSourceHydration> | undefined;
  function Harness({ previews }: { previews: string[] }) {
    current = useDesignSourceHydration(
      "design",
      files,
      none,
      empty,
      empty,
      previews,
    );
    return null;
  }
  const container = document.createElement("div");
  const root = createRoot(container);
  await act(async () => {
    root.render(createElement(Harness, { previews: ["a"] }));
  });
  await vi.waitFor(() =>
    expect(current?.loader?.get("a").status).toBe("ready"),
  );
  expect(current?.dependencyStatusByRoot.get("a")).toBe("ready");
  await act(async () => {
    root.render(createElement(Harness, { previews: ["b"] }));
  });
  await vi.waitFor(() =>
    expect(current?.loader?.get("b").status).toBe("ready"),
  );
  // Two 9 MiB sources exceed the budget; the one no longer previewed goes.
  expect(current?.loader?.get("a").status).toBe("unloaded");
  await act(async () => root.unmount());
});

it("reports a preview the budget cannot reach as deferred, not loading", async () => {
  const files = [
    {
      id: "big",
      filename: "big.html",
      updatedAt: "1",
      contentBytes: 32 * 1024 * 1024,
    },
  ];
  callAction.mockReset();
  const empty = new Set<string>();
  const none: string[] = [];
  const previews = ["big"];
  let current: ReturnType<typeof useDesignSourceHydration> | undefined;
  function Harness() {
    current = useDesignSourceHydration(
      "design",
      files,
      none,
      empty,
      empty,
      previews,
    );
    return null;
  }
  const container = document.createElement("div");
  const root = createRoot(container);
  await act(async () => {
    root.render(createElement(Harness));
  });
  expect(current?.dependencyStatusByRoot.get("big")).toBe("deferred");
  expect(callAction).not.toHaveBeenCalled();
  await act(async () => root.unmount());
});

it("never reports a preview that fits the budget as deferred before it starts loading", async () => {
  const files = [
    { id: "small", filename: "small.html", updatedAt: "1", contentBytes: 4 },
  ];
  callAction.mockReset();
  callAction.mockReturnValue(new Promise(() => {}));
  const empty = new Set<string>();
  const none: string[] = [];
  const previews = ["small"];
  const statuses: (string | undefined)[] = [];
  function Harness() {
    const hydration = useDesignSourceHydration(
      "design",
      files,
      none,
      empty,
      empty,
      previews,
    );
    statuses.push(hydration.dependencyStatusByRoot.get("small"));
    return null;
  }
  const container = document.createElement("div");
  const root = createRoot(container);
  await act(async () => {
    root.render(createElement(Harness));
  });
  expect(statuses).toContain("loading");
  expect(statuses).not.toContain("deferred");
  await act(async () => root.unmount());
});

it("loads every preview and its dependencies, however many previews there are", async () => {
  const count = 96;
  const files = Array.from({ length: count }, (_, index) => [
    {
      id: `screen-${index}`,
      filename: `screen-${index}.html`,
      updatedAt: "1",
      contentBytes: 40,
    },
    {
      id: `style-${index}`,
      filename: `style-${index}.css`,
      updatedAt: "1",
      contentBytes: 4,
    },
  ]).flat();
  callAction.mockReset();
  callAction.mockImplementation(
    async (_action: string, { fileId }: { fileId: string }) => ({
      files: [
        {
          id: fileId,
          updatedAt: "1",
          content: fileId.startsWith("screen-")
            ? `<link href="${fileId.replace("screen", "style")}.css">`
            : "body{}",
        },
      ],
    }),
  );
  const empty = new Set<string>();
  const none: string[] = [];
  const previews = files
    .filter((file) => file.id.startsWith("screen-"))
    .map((file) => file.id);
  let current: ReturnType<typeof useDesignSourceHydration> | undefined;
  function Harness() {
    current = useDesignSourceHydration(
      "design",
      files,
      none,
      empty,
      empty,
      previews,
    );
    return null;
  }
  const container = document.createElement("div");
  const root = createRoot(container);
  await act(async () => {
    root.render(createElement(Harness));
  });
  await vi.waitFor(() => {
    expect(
      previews.filter(
        (id) => current?.dependencyStatusByRoot.get(id) !== "ready",
      ),
    ).toEqual([]);
  });
  await act(async () => root.unmount());
});

it("settles on the last demand after rapid changes while loads land", async () => {
  const files = ["a", "b", "c"].map((id) => ({
    id,
    filename: `${id}.html`,
    updatedAt: "1",
  }));
  callAction.mockReset();
  callAction.mockImplementation(
    (_name, args) =>
      new Promise((resolve) =>
        setTimeout(
          () =>
            resolve({
              files: [
                { id: args.fileId, content: "<main></main>", updatedAt: "1" },
              ],
            }),
          5,
        ),
      ),
  );
  const empty = new Set<string>();
  let current: ReturnType<typeof useDesignSourceHydration> | undefined;
  function Harness({ demanded }: { demanded: string[] }) {
    current = useDesignSourceHydration("design", files, demanded, empty, empty);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => {
    root.render(createElement(Harness, { demanded: ["a"] }));
  });
  for (const demanded of [["b"], ["a"], ["c"]]) {
    await act(async () => {
      root.render(createElement(Harness, { demanded }));
    });
  }
  await vi.waitFor(() => {
    expect(current?.loader?.get("c").status).toBe("ready");
    expect(current?.dependencyStatusByRoot.get("c")).toBe("ready");
  });
  await act(async () => {
    root.unmount();
  });
});
