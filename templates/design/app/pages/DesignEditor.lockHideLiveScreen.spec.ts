import { describe, expect, it } from "vitest";

import { buildCodeLayerProjection } from "../../shared/code-layer";
import { setCodeLayerAttributeInHtml } from "./design-editor/html-layer-positioning";

const ROUTE_URL = "https://design.example.com/builder-preview/d1/about";
const RUNTIME_HTML = `<main><section data-agent-native-node-id="hero">Hero</section></main>`;

function runtimeHeroNode() {
  const node = buildCodeLayerProjection(RUNTIME_HTML).nodes.find(
    (candidate) =>
      candidate.dataAttributes["data-agent-native-node-id"] === "hero",
  );
  expect(node).toBeDefined();
  return node!;
}

describe("lock/hide attribute writes against a route URL", () => {
  // oracle-change: the writer now refuses content that does not hold the node instead of corrupting it
  it("refuses to write a runtime node into the stored route URL", () => {
    expect(
      setCodeLayerAttributeInHtml(
        ROUTE_URL,
        runtimeHeroNode(),
        "data-agent-native-locked",
        "true",
      ),
    ).toBeNull();
  });

  it("writes cleanly when given the live snapshot instead", () => {
    const next = setCodeLayerAttributeInHtml(
      RUNTIME_HTML,
      runtimeHeroNode(),
      "data-agent-native-hidden",
      "true",
    );
    expect(next).toContain('data-agent-native-hidden="true"');
    expect(next).toContain("<section");
    expect(next).not.toContain("https://");
  });

  it("writes each layer of a multi-selection into its own tag", () => {
    const html = `<div><h1 data-agent-native-node-id="a">A</h1><p data-agent-native-node-id="b">B</p></div>`;
    const nodes = buildCodeLayerProjection(html).nodes;
    const [a, b] = ["a", "b"].map((id) =>
      nodes.find(
        (node) => node.dataAttributes["data-agent-native-node-id"] === id,
      ),
    );
    if (!a || !b) throw new Error("projection lost a node");
    const first = setCodeLayerAttributeInHtml(
      html,
      a,
      "data-agent-native-hidden",
      "true",
    );
    if (first === null) throw new Error("first write refused");
    const both = setCodeLayerAttributeInHtml(
      first,
      b,
      "data-agent-native-hidden",
      "true",
    );
    expect(both).toBe(
      `<div><h1 data-agent-native-node-id="a" data-agent-native-hidden="true">A</h1><p data-agent-native-node-id="b" data-agent-native-hidden="true">B</p></div>`,
    );
  });
});
