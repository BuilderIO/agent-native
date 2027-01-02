// @vitest-environment happy-dom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  useDocumentReconcileRecovery,
  type ReconcileSaveBase,
  type UnsentReconcileSave,
} from "./useDocumentReconcileRecovery";

let root: Root;
let container: HTMLDivElement;
let recovery: ReturnType<typeof useDocumentReconcileRecovery>;
let draft: string;
const base = {
  title: "Saved title",
  content: "saved remotely",
  updatedAt: "2026-09-10T12:00:00.000Z",
};

beforeEach(() => {
  (
    globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  draft = "my edits";
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
});

function mount(
  save: (
    draft: { localDraft: string; localTitle: string },
    snapshot?: ReconcileSaveBase,
  ) => Promise<boolean | UnsentReconcileSave>,
  getSaveIdentity?: () => string,
  retain?: (draft: { localDraft: string; localTitle: string }) => Promise<void>,
  report = true,
) {
  function Harness() {
    recovery = useDocumentReconcileRecovery({
      save,
      getDraft: () => draft,
      getSaveIdentity,
      retain,
    });
    return null;
  }
  act(() => root.render(<Harness />));
  if (report) act(() => recovery.report("conflict", draft));
}

function deferred() {
  let resolve!: (value: boolean) => void;
  const promise = new Promise<boolean>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("document reconcile recovery", () => {
  it("persists an automatic merge without publishing recovery UI", async () => {
    const savePending = deferred();
    const save = vi.fn(() => savePending.promise);
    draft = "peer and local edits merged";
    mount(save, undefined, undefined, false);

    let result!: Promise<boolean>;
    act(() => {
      result = recovery.resolveAutomatically(
        { localDraft: draft, localTitle: "Merged title" },
        base,
      );
    });
    expect(recovery.state).toBeNull();
    expect(save).toHaveBeenCalledWith(
      { localDraft: draft, localTitle: "Merged title" },
      base,
    );

    await act(async () => savePending.resolve(true));
    expect(await result).toBe(true);
    expect(recovery.state).toBeNull();
  });

  it("hands a newer page to the automatic save already running", async () => {
    const firstSave = deferred();
    const save = vi.fn(() => firstSave.promise);
    draft = "first merge";
    mount(save, undefined, undefined, false);
    const newerBase = {
      ...base,
      content: "saved remotely, then edited by a peer",
      updatedAt: "2026-09-10T12:00:01.000Z",
      revision: "peer-revision",
    };

    let first!: Promise<boolean>;
    let second!: Promise<boolean>;
    act(() => {
      first = recovery.resolveAutomatically(
        { localDraft: draft, localTitle: "" },
        base,
      );
    });
    save.mockImplementation(async () => true);
    act(() => {
      draft = "second merge";
      second = recovery.resolveAutomatically(
        { localDraft: draft, localTitle: "" },
        newerBase,
      );
    });
    expect(recovery.state).toBeNull();
    expect(save).toHaveBeenCalledTimes(1);

    await act(async () => firstSave.resolve(true));
    expect(await first).toBe(true);
    expect(await second).toBe(true);
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith(
      { localDraft: "second merge", localTitle: "" },
      newerBase,
    );
    expect(recovery.state).toBeNull();
  });

  it("retries a refused automatic save against the newer page handed to it", async () => {
    const firstSave = deferred();
    const save = vi.fn(() => firstSave.promise);
    draft = "first merge";
    mount(save, undefined, undefined, false);
    const newerBase = { ...base, content: "edited by a peer", revision: "r2" };

    let first!: Promise<boolean>;
    act(() => {
      first = recovery.resolveAutomatically(
        { localDraft: draft, localTitle: "" },
        base,
      );
    });
    save.mockImplementation(async () => true);
    act(() => {
      draft = "second merge";
      void recovery.resolveAutomatically(
        { localDraft: draft, localTitle: "" },
        newerBase,
      );
    });

    await act(async () => firstSave.resolve(false));
    expect(await first).toBe(true);
    expect(save).toHaveBeenLastCalledWith(
      { localDraft: "second merge", localTitle: "" },
      newerBase,
    );
    expect(recovery.state).toBeNull();
  });

  it("retries against a newer page handed over while a refused save is retained", async () => {
    const retention = deferred();
    const retain = vi.fn(() => retention.promise.then(() => undefined));
    const save = vi.fn(async () => false);
    draft = "first merge";
    mount(save, undefined, retain, false);
    const newerBase = { ...base, content: "edited by a peer", revision: "r2" };

    let first!: Promise<boolean>;
    await act(async () => {
      first = recovery.resolveAutomatically(
        { localDraft: draft, localTitle: "" },
        base,
      );
    });
    expect(retain).toHaveBeenCalledTimes(1);
    save.mockImplementation(async () => true);
    act(() => {
      draft = "second merge";
      void recovery.resolveAutomatically(
        { localDraft: draft, localTitle: "" },
        newerBase,
      );
    });

    await act(async () => retention.resolve(true));
    expect(await first).toBe(true);
    expect(save).toHaveBeenLastCalledWith(
      { localDraft: "second merge", localTitle: "" },
      newerBase,
    );
    expect(recovery.state).toBeNull();
  });

  it("publishes recovery only after an automatic merge cannot be saved", async () => {
    draft = "latest merged draft";
    mount(async () => false, undefined, undefined, false);

    let result!: Promise<boolean>;
    await act(async () => {
      result = recovery.resolveAutomatically(
        { localDraft: draft, localTitle: "Merged title" },
        base,
      );
    });
    expect(await result).toBe(false);
    expect(recovery.state).toEqual({
      reason: "conflict",
      localDraft: draft,
      localTitle: "",
      saving: false,
    });
  });

  it("updates visible recovery when another automatic merge arrives", async () => {
    const retain = vi.fn(async () => undefined);
    const save = vi.fn(async () => true);
    mount(save, undefined, retain);
    draft = "peer and local edits merged after recovery opened";

    let result!: boolean;
    await act(async () => {
      result = await recovery.resolveAutomatically(
        { localDraft: draft, localTitle: "Merged title" },
        base,
      );
    });

    expect(result).toBe(false);
    expect(save).not.toHaveBeenCalled();
    expect(retain).toHaveBeenCalledWith({
      localDraft: draft,
      localTitle: "Merged title",
    });
    expect(recovery.state).toEqual({
      reason: "conflict",
      localDraft: draft,
      localTitle: "Merged title",
      saving: false,
    });
  });

  it("does not replace newer typing while retaining a blocked automatic merge", async () => {
    const retention = deferred();
    const retain = vi.fn(() => retention.promise.then(() => undefined));
    mount(async () => true, undefined, retain);
    draft = "automatic merge";

    let result!: Promise<boolean>;
    act(() => {
      result = recovery.resolveAutomatically(
        { localDraft: draft, localTitle: "Merged title" },
        base,
      );
    });
    expect(recovery.state?.localDraft).toBe("automatic merge");

    act(() => {
      draft = "automatic merge plus newer typing";
      recovery.updateDraft(draft, "Newer title");
    });
    await act(async () => retention.resolve(true));

    expect(await result).toBe(false);
    expect(recovery.state).toEqual({
      reason: "conflict",
      localDraft: draft,
      localTitle: "Newer title",
      saving: false,
    });
  });

  it("keeps saving while typing overtakes each automatic save", async () => {
    vi.useFakeTimers();
    const save = vi.fn(async () => true);
    const retain = vi.fn(async () => undefined);
    let identity = 0;
    mount(save, () => String(identity), retain, false);
    save.mockImplementation(async () => {
      if (save.mock.calls.length <= 3) {
        identity += 1;
        draft = `typing generation ${identity}`;
      }
      return true;
    });

    let result!: boolean;
    await act(async () => {
      const resolved = recovery.resolveAutomatically(
        { localDraft: draft, localTitle: "Merged title" },
        base,
      );
      await vi.advanceTimersByTimeAsync(10_000);
      result = await resolved;
    });

    expect({ result, state: recovery.state }).toEqual({
      result: true,
      state: null,
    });
    expect(save).toHaveBeenCalledTimes(4);
    expect(save).toHaveBeenLastCalledWith(
      { localDraft: "typing generation 3", localTitle: "" },
      undefined,
    );
    expect(retain).not.toHaveBeenCalled();
  });

  async function overtakeFirstAutomaticSave() {
    vi.useFakeTimers();
    const save = vi.fn(async () => true);
    const typing = { identity: 0 };
    mount(save, () => String(typing.identity), undefined, false);
    save.mockImplementationOnce(async () => {
      typing.identity += 1;
      return true;
    });
    await act(async () => {
      void recovery.resolveAutomatically(
        { localDraft: draft, localTitle: "Merged title" },
        base,
      );
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(save).toHaveBeenCalledTimes(1);
    const after = async (ms: number, keystroke = false) => {
      await act(async () => vi.advanceTimersByTimeAsync(ms));
      if (keystroke) typing.identity += 1;
    };
    return { save, after };
  }

  it("saves again once typing that overtook a save pauses", async () => {
    const { save, after } = await overtakeFirstAutomaticSave();
    await after(500, true);
    await after(500, true);
    await after(1_000);
    expect(save).toHaveBeenCalledTimes(1);
    // A second without a keystroke.
    await after(1_000);
    expect(save).toHaveBeenCalledTimes(2);
  });

  it("saves again within 5 s while typing never pauses", async () => {
    const { save, after } = await overtakeFirstAutomaticSave();
    for (let elapsed = 500; elapsed < 5_000; elapsed += 500)
      await after(500, true);
    expect(save).toHaveBeenCalledTimes(1);
    await after(500, true);
    expect(save).toHaveBeenCalledTimes(2);
  });

  it("sends an automatic save again when its live edits had not reached the server", async () => {
    vi.useFakeTimers();
    const retain = vi.fn(async () => undefined);
    const save = vi.fn(async (): Promise<boolean | UnsentReconcileSave> => {
      if (save.mock.calls.length > 2) return true;
      draft = `typed while unsent ${save.mock.calls.length}`;
      return { unsent: true };
    });
    draft = "merged";
    mount(save, undefined, retain, false);

    let result!: boolean;
    await act(async () => {
      const resolved = recovery.resolveAutomatically(
        { localDraft: draft, localTitle: "" },
        base,
      );
      await vi.advanceTimersByTimeAsync(5_000);
      result = await resolved;
    });

    expect({ result, state: recovery.state }).toEqual({
      result: true,
      state: null,
    });
    expect(save.mock.calls).toEqual([
      [{ localDraft: "merged", localTitle: "" }, base],
      [{ localDraft: "typed while unsent 1", localTitle: "" }, base],
      [{ localDraft: "typed while unsent 2", localTitle: "" }, base],
    ]);
    expect(retain).not.toHaveBeenCalled();
  });

  it("sends an unsent automatic save again after a newer page replaced a refused one", async () => {
    vi.useFakeTimers();
    const firstSave = deferred();
    const save = vi.fn(
      async (): Promise<boolean | UnsentReconcileSave> => firstSave.promise,
    );
    draft = "first merge";
    mount(save, undefined, undefined, false);
    const newerBase = { ...base, content: "edited by a peer", revision: "r2" };

    let first!: Promise<boolean>;
    act(() => {
      first = recovery.resolveAutomatically(
        { localDraft: draft, localTitle: "" },
        base,
      );
    });
    save
      .mockResolvedValueOnce({ unsent: true })
      .mockImplementation(async () => true);
    act(() => {
      draft = "second merge";
      void recovery.resolveAutomatically(
        { localDraft: draft, localTitle: "" },
        newerBase,
      );
    });

    await act(async () => {
      firstSave.resolve(false);
      await vi.advanceTimersByTimeAsync(1_000);
    });
    expect(await first).toBe(true);
    expect(save.mock.calls).toEqual([
      [expect.anything(), base],
      [expect.anything(), newerBase],
      [expect.anything(), newerBase],
    ]);
    expect(recovery.state).toBeNull();
  });

  it("saves an automatic merge's title against the one an unsent save wrote", async () => {
    vi.useFakeTimers();
    const save = vi
      .fn(async (): Promise<boolean | UnsentReconcileSave> => true)
      .mockResolvedValueOnce({ unsent: true, writtenTitle: "Renamed here" });
    mount(save, undefined, undefined, false);

    let result!: Promise<boolean>;
    await act(async () => {
      result = recovery.resolveAutomatically(
        { localDraft: draft, localTitle: "Renamed here" },
        base,
      );
      await vi.advanceTimersByTimeAsync(1_000);
    });

    expect(await result).toBe(true);
    expect(save.mock.calls).toEqual([
      [expect.anything(), base],
      [expect.anything(), { ...base, title: "Renamed here" }],
    ]);
  });

  it("publishes a save failure, not a page change, once an automatic save stays unsent for 30 s", async () => {
    vi.useFakeTimers();
    const save = vi.fn(
      async (): Promise<boolean | UnsentReconcileSave> => ({ unsent: true }),
    );
    mount(save, undefined, undefined, false);

    let result!: Promise<boolean>;
    await act(async () => {
      result = recovery.resolveAutomatically(
        { localDraft: draft, localTitle: "" },
        base,
      );
      await vi.advanceTimersByTimeAsync(29_000);
    });
    expect(recovery.state).toBeNull();
    await act(async () => vi.advanceTimersByTimeAsync(2_000));

    expect(await result).toBe(false);
    expect(recovery.state).toEqual({
      reason: "save-failed",
      localDraft: draft,
      localTitle: "",
      saving: false,
    });
  });

  it("stops showing a notice as saving once the automatic save it interrupted ends", async () => {
    vi.useFakeTimers();
    const save = vi.fn(
      async (): Promise<boolean | UnsentReconcileSave> => ({ unsent: true }),
    );
    mount(save, undefined, undefined, false);

    let result!: Promise<boolean>;
    await act(async () => {
      result = recovery.resolveAutomatically(
        { localDraft: draft, localTitle: "" },
        base,
      );
      await vi.advanceTimersByTimeAsync(0);
    });
    act(() => recovery.report("conflict", draft));
    expect(recovery.state?.saving).toBe(true);
    await act(async () => vi.advanceTimersByTimeAsync(1_000));

    expect(await result).toBe(false);
    expect(save).toHaveBeenCalledTimes(1);
    expect(recovery.state).toEqual({
      reason: "conflict",
      localDraft: draft,
      localTitle: "",
      saving: false,
    });
  });

  it("keeps saving from the banner while its live edits had not reached the server", async () => {
    vi.useFakeTimers();
    const save = vi
      .fn(async (): Promise<boolean | UnsentReconcileSave> => true)
      .mockResolvedValueOnce({ unsent: true });
    mount(save);

    let result!: Promise<boolean>;
    await act(async () => {
      result = recovery.resolve(base);
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(recovery.state?.saving).toBe(true);
    await act(async () => vi.advanceTimersByTimeAsync(1_000));

    expect(await result).toBe(true);
    expect(save).toHaveBeenLastCalledWith(
      { localDraft: "my edits", localTitle: "" },
      // The person chose this text over the page they saw.
      { ...base, reviewed: true },
    );
    expect(recovery.state).toBeNull();
  });

  it("shows a save failure, not a page change, once the banner's save stays unsent for 30 s", async () => {
    vi.useFakeTimers();
    const save = vi.fn(
      async (): Promise<boolean | UnsentReconcileSave> => ({ unsent: true }),
    );
    mount(save);

    let result!: Promise<boolean>;
    await act(async () => {
      result = recovery.resolve(base);
      await vi.advanceTimersByTimeAsync(31_000);
    });

    expect(await result).toBe(false);
    expect(recovery.state).toEqual({
      reason: "save-failed",
      localDraft: draft,
      localTitle: "",
      saving: false,
    });
  });

  it("keeps a notice reported while the banner's unsent save gives up", async () => {
    vi.useFakeTimers();
    const retained = deferred();
    const retain = vi.fn(async () => {
      await retained.promise;
    });
    const save = vi.fn(
      async (): Promise<boolean | UnsentReconcileSave> => ({ unsent: true }),
    );
    mount(save, undefined, retain);

    let result!: Promise<boolean>;
    await act(async () => {
      result = recovery.resolve(base);
      await vi.advanceTimersByTimeAsync(31_000);
    });
    expect(retain).toHaveBeenCalledTimes(1);
    act(() => recovery.report("failed", "newer edits"));
    await act(async () => retained.resolve(true));

    expect(await result).toBe(false);
    expect(recovery.state).toEqual({
      reason: "failed",
      localDraft: "newer edits",
      localTitle: "",
      saving: false,
    });
  });

  it("saves the banner's title against the one an unsent save wrote", async () => {
    vi.useFakeTimers();
    const save = vi
      .fn(async (): Promise<boolean | UnsentReconcileSave> => true)
      .mockResolvedValueOnce({ unsent: true, writtenTitle: "Renamed here" });
    mount(save);

    let result!: Promise<boolean>;
    await act(async () => {
      result = recovery.resolve(base);
      await vi.advanceTimersByTimeAsync(1_000);
    });

    expect(await result).toBe(true);
    expect(save.mock.calls).toEqual([
      [expect.anything(), { ...base, reviewed: true }],
      [expect.anything(), { ...base, reviewed: true, title: "Renamed here" }],
    ]);
  });

  it("saves text typed during recovery before clearing the banner", async () => {
    const first = deferred();
    const second = deferred();
    const save = vi
      .fn()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    mount(save);
    let result!: Promise<boolean>;
    act(() => {
      result = recovery.resolve(base);
    });
    expect(recovery.state?.saving).toBe(true);
    act(() => {
      draft = "my edits plus more typing";
      recovery.updateDraft(draft);
    });
    await act(async () => first.resolve(true));
    expect(recovery.state?.localDraft).toBe(draft);
    expect(recovery.state?.saving).toBe(true);
    expect(save.mock.calls).toEqual([
      [
        { localDraft: "my edits", localTitle: "" },
        { ...base, reviewed: true },
      ],
      [{ localDraft: draft, localTitle: "" }, undefined],
    ]);
    await act(async () => second.resolve(true));
    expect(await result).toBe(true);
    expect(recovery.state).toBeNull();
  });

  it("saves a title edited during recovery even when the body is unchanged", async () => {
    const first = deferred();
    let title = "Original title";
    const savedTitles: string[] = [];
    mount(
      async () => {
        savedTitles.push(title);
        return savedTitles.length === 1 ? first.promise : true;
      },
      () => JSON.stringify([title, draft]),
    );
    let result!: Promise<boolean>;
    act(() => {
      result = recovery.resolve(base);
    });
    title = "Edited while saving";
    await act(async () => first.resolve(true));
    expect(await result).toBe(true);
    expect(savedTitles).toEqual(["Original title", "Edited while saving"]);
    expect(recovery.state).toBeNull();
  });

  it("retains the latest draft and distinguishes a rejected save from an overlap", async () => {
    const first = deferred();
    const save = vi
      .fn()
      .mockReturnValueOnce(first.promise)
      .mockRejectedValueOnce(new Error("offline"));
    mount(save);
    let result!: Promise<boolean>;
    act(() => {
      result = recovery.resolve(base);
    });
    act(() => {
      draft = "newer typing";
      recovery.updateDraft(draft);
    });
    await act(async () => first.resolve(true));
    expect(await result).toBe(false);
    expect(recovery.state).toEqual({
      reason: "save-failed",
      localDraft: draft,
      localTitle: "",
      saving: false,
    });
  });

  it("does not let an older successful save clear a newer remote conflict", async () => {
    const first = deferred();
    mount(() => first.promise);
    let result!: Promise<boolean>;
    act(() => {
      result = recovery.resolve(base);
    });
    act(() => {
      draft = "latest draft";
      recovery.report("conflict", draft);
    });
    await act(async () => first.resolve(true));
    expect(await result).toBe(false);
    expect(recovery.state).toEqual({
      reason: "conflict",
      localDraft: draft,
      localTitle: "",
      saving: false,
    });
  });

  it("does not let a secondary choice dismiss typing added while it resolves", async () => {
    const choice = deferred();
    mount(async () => true);
    let result!: Promise<boolean>;
    act(() => {
      result = recovery.resolveChoice(base, (snapshot) => {
        expect(snapshot).toEqual({
          localDraft: "my edits",
          localTitle: "",
        });
        return choice.promise;
      });
    });
    expect(recovery.state?.saving).toBe(true);
    act(() => {
      draft = "typing after the choice started";
      recovery.updateDraft(draft);
    });
    await act(async () => choice.resolve(true));
    expect(await result).toBe(false);
    expect(recovery.state).toEqual({
      reason: "conflict",
      localDraft: draft,
      localTitle: "",
      saving: false,
    });
  });

  it("does not let a secondary choice dismiss a newer recovery generation", async () => {
    const choice = deferred();
    mount(async () => true);
    let result!: Promise<boolean>;
    act(() => {
      result = recovery.resolveChoice(base, () => choice.promise);
    });
    act(() => {
      draft = "new conflict draft";
      recovery.report("conflict", draft);
    });
    await act(async () => choice.resolve(true));
    expect(await result).toBe(false);
    expect(recovery.state).toEqual({
      reason: "conflict",
      localDraft: draft,
      localTitle: "",
      saving: false,
    });
  });

  it("preserves newer typing when a secondary choice is rejected", async () => {
    const choice = deferred();
    mount(async () => true);
    let result!: Promise<boolean>;
    act(() => {
      result = recovery.resolveChoice(base, async () => {
        await choice.promise;
        throw new Error("offline");
      });
    });
    act(() => {
      draft = "typing before the request failed";
      recovery.updateDraft(draft);
    });
    await act(async () => choice.resolve(true));
    expect(await result).toBe(false);
    expect(recovery.state).toEqual({
      reason: "save-failed",
      localDraft: draft,
      localTitle: "",
      saving: false,
    });
  });

  it("durably retains typing added while a secondary choice resolves", async () => {
    const choice = deferred();
    const retain = vi.fn(async () => undefined);
    mount(async () => true, undefined, retain);
    let result!: Promise<boolean>;
    act(() => {
      result = recovery.resolveChoice(base, () => choice.promise);
    });
    act(() => {
      draft = "typing after the request started";
      recovery.updateDraft(draft);
    });
    await act(async () => choice.resolve(true));
    expect(await result).toBe(false);
    expect(retain).toHaveBeenCalledWith({
      localDraft: draft,
      localTitle: "",
    });
  });

  it("surfaces a failed background retention as retryable", () => {
    mount(async () => true);
    act(() => {
      recovery.reportRetentionFailure();
    });
    expect(recovery.state).toEqual({
      reason: "save-failed",
      localDraft: "my edits",
      localTitle: "",
      saving: false,
    });
  });

  it("blocks duplicate submissions and supports retry after a lost CAS", async () => {
    const first = deferred();
    const save = vi
      .fn()
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce(true);
    mount(save);
    let result!: Promise<boolean>;
    act(() => {
      result = recovery.resolve(base);
    });
    expect(await recovery.resolve(base)).toBe(false);
    expect(save).toHaveBeenCalledTimes(1);
    await act(async () => first.resolve(false));
    expect(await result).toBe(false);
    expect(recovery.state?.reason).toBe("conflict");
    await act(async () => {
      expect(await recovery.resolve(base)).toBe(true);
    });
    expect(recovery.state).toBeNull();
  });

  it("records a failed reconciliation separately and synchronously pauses edits", () => {
    mount(async () => true);
    act(() => {
      recovery.report("failed", draft);
      expect(recovery.updateDraft("newer draft")).toBe(true);
    });
    expect(recovery.state).toEqual({
      reason: "failed",
      localDraft: "newer draft",
      localTitle: "",
      saving: false,
    });
  });
});
