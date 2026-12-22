import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  takeContextDirectivesAtTurnStart: vi.fn(),
  loadContextDirectives: vi.fn(),
  applyContextDirectives: vi.fn(),
  buildManifest: vi.fn(),
  writeContextManifest: vi.fn(),
}));

vi.mock("../run-context.js", () => ({
  takeContextDirectivesAtTurnStart: mocks.takeContextDirectivesAtTurnStart,
}));
vi.mock("../context-xray/directives-store.js", () => ({
  loadContextDirectives: mocks.loadContextDirectives,
}));
vi.mock("../context-xray/apply-directives.js", () => ({
  applyContextDirectives: mocks.applyContextDirectives,
}));
vi.mock("../context-xray/manifest.js", () => ({
  buildManifest: mocks.buildManifest,
  writeContextManifest: mocks.writeContextManifest,
}));
vi.mock("../context-xray/segments.js", () => ({
  computeProtectedSegmentIds: () => new Set<string>(),
}));

import { applyContextXrayTransformForIteration } from "./context-directives-transform.js";
import type { EngineMessage } from "./types.js";

const messages = [
  { role: "user", content: [{ type: "text", text: "hi" }] },
] as unknown as EngineMessage[];
const transformed = [
  { role: "user", content: [{ type: "text", text: "trimmed" }] },
] as unknown as EngineMessage[];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.takeContextDirectivesAtTurnStart.mockReturnValue(undefined);
  mocks.loadContextDirectives.mockResolvedValue(new Map());
  mocks.applyContextDirectives.mockReturnValue({
    messages: transformed,
    appliedStatus: {},
  });
  mocks.buildManifest.mockResolvedValue({});
  mocks.writeContextManifest.mockResolvedValue(undefined);
});

describe("applyContextXrayTransformForIteration", () => {
  it("applies the directives the turn already read instead of reading them again", async () => {
    const atTurnStart = new Map([["d1", { id: "d1" }]]);
    mocks.takeContextDirectivesAtTurnStart.mockReturnValue(
      Promise.resolve(atTurnStart),
    );

    const result = await applyContextXrayTransformForIteration({
      threadId: "t1",
      ownerEmail: "a@example.com",
      model: "m",
      messages,
    });

    expect(result).toBe(transformed);
    expect(mocks.takeContextDirectivesAtTurnStart).toHaveBeenCalledWith(
      "t1",
      "a@example.com",
    );
    expect(mocks.loadContextDirectives).not.toHaveBeenCalled();
    expect(mocks.applyContextDirectives).toHaveBeenCalledWith(
      messages,
      atTurnStart,
      expect.anything(),
    );
  });

  it("reads the directives when the turn has none to hand over", async () => {
    const fresh = new Map([["d2", { id: "d2" }]]);
    mocks.loadContextDirectives.mockResolvedValue(fresh);

    await applyContextXrayTransformForIteration({
      threadId: "t1",
      ownerEmail: "a@example.com",
      model: "m",
      messages,
    });

    expect(mocks.loadContextDirectives).toHaveBeenCalledWith("t1", {
      ownerEmail: "a@example.com",
    });
    expect(mocks.applyContextDirectives).toHaveBeenCalledWith(
      messages,
      fresh,
      expect.anything(),
    );
  });

  it("reads the directives without an owner and never takes turn-start ones", async () => {
    await applyContextXrayTransformForIteration({
      threadId: "t1",
      ownerEmail: null,
      model: "m",
      messages,
    });

    expect(mocks.takeContextDirectivesAtTurnStart).not.toHaveBeenCalled();
    expect(mocks.loadContextDirectives).toHaveBeenCalledWith("t1", {
      ownerEmail: null,
    });
  });

  it("sends the original messages when the directives cannot be read", async () => {
    mocks.loadContextDirectives.mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const result = await applyContextXrayTransformForIteration({
      threadId: "t1",
      ownerEmail: "a@example.com",
      model: "m",
      messages,
    });

    expect(result).toBe(messages);
    expect(mocks.applyContextDirectives).not.toHaveBeenCalled();
  });
});
