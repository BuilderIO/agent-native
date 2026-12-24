// @vitest-environment happy-dom
import { ensureCodeLayerNodeIdsInHtml } from "@shared/code-layer";
import { describe, expect, it } from "vitest";

import { mergeLocalEditOverNewerFrame } from "./out-of-date-merge";

const page = (a: string, b: string) =>
  `<!DOCTYPE html>\n<html><head></head><body><p data-agent-native-node-id="a">${a}</p><p data-agent-native-node-id="b">${b}</p></body></html>`;

describe("mergeLocalEditOverNewerFrame", () => {
  it("keeps the doctype identifiers and comments outside <html>", () => {
    const doctype =
      '<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Strict//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-strict.dtd">';
    const html = `${doctype}\n<!--a-->\n<html><head></head><body></body></html><!--b-->`;
    const merged = mergeLocalEditOverNewerFrame({
      fileId: "f",
      base: html,
      local: html,
      newer: html,
    });
    // happy-dom misplaces the comments, so only their survival is checked.
    for (const part of [doctype, "<!--a-->", "<!--b-->"]) {
      expect("content" in merged && merged.content).toContain(part);
    }
  });

  it("keeps the local value where both sides changed a node and the agent's change elsewhere", () => {
    const merged = mergeLocalEditOverNewerFrame({
      fileId: "f",
      base: page("one", "two"),
      local: page("mine", "two"),
      newer: page("agent", "three"),
    });
    expect(merged).toEqual({
      content: page("mine", "three"),
      replaced: [{ id: "a", label: "p" }],
    });
  });

  it("counts only the edited element, keeping the agent's change beside it", () => {
    const section = (heading: string, copy: string) =>
      `<!DOCTYPE html>\n<html><head></head><body><section data-agent-native-node-id="s"><h1 data-agent-native-node-id="h">${heading}</h1><p data-agent-native-node-id="p">${copy}</p></section></body></html>`;
    expect(
      mergeLocalEditOverNewerFrame({
        fileId: "f",
        base: section("Title", "copy"),
        local: section("Mine", "copy"),
        newer: section("Agent", "agent copy"),
      }),
    ).toEqual({
      content: section("Mine", "agent copy"),
      replaced: [{ id: "h", label: "h1" }],
    });
  });

  it("keeps what only the newer frame has through a rename, and refuses to drop its new child", () => {
    const frame = (inner: string) =>
      `<!DOCTYPE html>\n<html><head></head><body>${inner}</body></html>`;
    const node = (tag: string, attrs: string, text: string) =>
      frame(`<${tag} data-agent-native-node-id="a"${attrs}>${text}</${tag}>`);
    expect(
      mergeLocalEditOverNewerFrame({
        fileId: "f",
        base: node("p", "", "hi"),
        local: node("h2", "", "hi"),
        newer: node("p", ' title="agent"', "hi"),
      }),
    ).toEqual({ content: node("h2", ' title="agent"', "hi"), replaced: [] });
    expect(
      mergeLocalEditOverNewerFrame({
        fileId: "f",
        base: node("div", "", "hi"),
        local: node("div", "", "mine"),
        newer: node("div", "", 'hi<b data-agent-native-node-id="n">new</b>'),
      }),
    ).toEqual({ blocked: "newer-change" });
  });

  it("refuses to move back a child the newer frame reparented, and keeps authored ref-like elements", () => {
    const frame = (inner: string) =>
      `<!DOCTYPE html>\n<html><head></head><body>${inner}</body></html>`;
    const div = (id: string, inner: string) =>
      `<div data-agent-native-node-id="${id}">${inner}</div>`;
    const child = '<b data-agent-native-node-id="c">c</b>';
    expect(
      mergeLocalEditOverNewerFrame({
        fileId: "f",
        base: frame(div("x", `one${child}`) + div("y", "")),
        local: frame(div("x", `two${child}`) + div("y", "")),
        newer: frame(div("x", "one") + div("y", child)),
      }),
    ).toEqual({ blocked: "newer-change" });
    const authored = '<child-ref data-id="z">kept</child-ref>';
    expect(
      mergeLocalEditOverNewerFrame({
        fileId: "f",
        base: frame(div("x", `one${authored}`)),
        local: frame(div("x", `two${authored}`)),
        newer: frame(div("x", `one${authored}`)),
      }),
    ).toEqual({ content: frame(div("x", `two${authored}`)), replaced: [] });
  });

  it.each([false, true])(
    "matches legacy HTML by the local ids even after a remote insertion (newer has ids: %s)",
    (newerHasIds) => {
      const legacy = (before: string, text: string) =>
        `<!DOCTYPE html><html><head></head><body>${before}<p>${text}</p></body></html>`;
      const base = legacy("", "one");
      const local = ensureCodeLayerNodeIdsInHtml(base, {
        source: { kind: "design-file", fileId: "f" },
      }).content.replace("one", "mine");
      const merged = mergeLocalEditOverNewerFrame({
        fileId: "f",
        base,
        local,
        newer: newerHasIds
          ? ensureCodeLayerNodeIdsInHtml(legacy("<h1>agent</h1>", "one"), {
              source: { kind: "design-file", fileId: "f" },
            }).content
          : legacy("<h1>agent</h1>", "one"),
      });
      expect(merged).toMatchObject({ replaced: [] });
      expect("content" in merged && merged.content).toMatch(/agent.*mine/);
    },
  );

  it("blocks when the newer HTML adds an identical twin of the edited element", () => {
    const page = (body: string) =>
      `<!DOCTYPE html><html><head></head><body>${body}</body></html>`;
    const base = page("<p>one</p>");
    const local = ensureCodeLayerNodeIdsInHtml(base, {
      source: { kind: "design-file", fileId: "f" },
    }).content.replace("one", "mine");
    expect(
      mergeLocalEditOverNewerFrame({
        fileId: "f",
        base,
        local,
        newer: page("<p>one</p><p>one</p>"),
      }),
    ).toEqual({ blocked: "newer-change" });
  });
});
