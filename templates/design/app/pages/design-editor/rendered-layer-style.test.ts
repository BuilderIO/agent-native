import { afterEach, describe, expect, it, vi } from "vitest";

import enUS from "../../i18n/en-US";
import { renderedLayerStyleAction } from "./rendered-layer-style";

const runtime = {
  origin: "http://localhost",
  context: {},
  session: { id: "session", connectedAt: "2026-01-01T00:00:00Z" },
  event: new MessageEvent("message"),
  refresh: vi.fn(),
  command: vi.fn(),
};
const args = {
  designId: "design",
  fileId: "screen",
  nodeId: "label",
  properties: ["color"],
};
const action = renderedLayerStyleAction(
  enUS.renderedLayerStyle,
  (designId, fileId) => designId === args.designId && fileId === args.fileId,
);
function mount({
  width = 390,
  count = 1,
  value = "rgb(1, 2, 3)",
  url = "about:srcdoc",
} = {}) {
  const getComputedStyle = vi.fn(() => ({ getPropertyValue: () => value }));
  const lookup = vi.fn(() => ({
    length: count,
    item: () => ({ matches: (pseudo: string) => pseudo === ":focus" }),
  }));
  const contentDocument = {
    URL: url,
    readyState: "complete",
    querySelectorAll: lookup,
    defaultView: { innerWidth: width, innerHeight: 800, getComputedStyle },
  };
  const frames = vi.fn(() => ({
    length: 1,
    item: () => ({ contentDocument }),
  }));
  vi.stubGlobal("document", { querySelectorAll: frames });
  vi.stubGlobal("CSS", { escape: (s: string) => s, supports: () => true });
  return { frames, lookup, getComputedStyle };
}
afterEach(() => vi.unstubAllGlobals());
describe("read-rendered-layer-style", () => {
  it("reads the requested breakpoint using its own viewport, CSSOM and focus state", () => {
    const { frames, lookup } = mount();
    expect(action.annotations).toMatchObject({ readOnlyHint: true });
    expect(action.run({ ...args, breakpointWidth: 390 }, runtime)).toEqual({
      designId: "design",
      fileId: "screen",
      nodeId: "label",
      viewport: { width: 390, height: 800 },
      focused: true,
      hovered: false,
      values: { color: "rgb(1, 2, 3)" },
    });
    expect(frames).toHaveBeenCalledWith(
      expect.stringContaining('data-screen-iframe-id="screen::bp-390"'),
    );
    expect(lookup).toHaveBeenCalledWith('[data-agent-native-node-id="label"]');
  });
  it("rejects a different design or file before inspecting the DOM", () => {
    const { frames } = mount();
    expect(() => action.run({ ...args, designId: "other" }, runtime)).toThrow(
      /outside the current design/,
    );
    expect(() => action.run({ ...args, fileId: "other" }, runtime)).toThrow(
      /outside the current design/,
    );
    expect(frames).not.toHaveBeenCalled();
  });
  it.each([0, 2])("rejects %i matching nodes", (count) => {
    const { getComputedStyle } = mount({ count });
    expect(() => action.run(args, runtime)).toThrow(/unique rendered layer/);
    expect(getComputedStyle).not.toHaveBeenCalled();
  });
  it("rejects a navigated preview and a size that has not applied", () => {
    mount({ url: "https://example.test/" });
    expect(() => action.run(args, runtime)).toThrow(/unavailable/);
    mount({ width: 1440 });
    expect(() =>
      action.run({ ...args, breakpointWidth: 390 }, runtime),
    ).toThrow(/requested breakpoint width/);
  });
  it("bounds CSS properties and values", () => {
    const { frames } = mount({ value: "x".repeat(4097) });
    expect(() =>
      action.run({ ...args, properties: Array(17).fill("color") }, runtime),
    ).toThrow();
    expect(frames).not.toHaveBeenCalled();
    expect(() =>
      action.run({ ...args, properties: ["color;"] }, runtime),
    ).toThrow(/Unsupported CSS property/);
    expect(() => action.run(args, runtime)).toThrow(/read size/);
  });
});
