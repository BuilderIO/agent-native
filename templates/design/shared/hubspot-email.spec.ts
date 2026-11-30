import { parse } from "parse5";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createHubSpotEmailHtml,
  isHubSpotEmailHtml,
  mayHaveFrameTypeMarker,
} from "./hubspot-email.js";

vi.mock("parse5", async (importOriginal) => {
  const actual = await importOriginal<typeof import("parse5")>();
  return { ...actual, parse: vi.fn(actual.parse) };
});

const MARKER = '<meta name="agent-native:frame-type" content="hubspot-email">';

function documentWithHead(head: string, body = "Ordinary frame") {
  return `<!doctype html><html><head>${head}</head><body>${body}</body></html>`;
}

describe("HubSpot email frame classification", () => {
  it("recognizes the authored email document", () => {
    expect(isHubSpotEmailHtml(createHubSpotEmailHtml())).toBe(true);
  });

  it.each([
    MARKER,
    "<META content='HUBSPOT-EMAIL' name='AGENT-NATIVE:FRAME-TYPE'>",
    "<meta content=hubspot-email name=agent-native:frame-type>",
    '<meta name="agent-native&#58;frame-type" content="hubspot&#45;email">',
  ])("recognizes actual metadata with valid HTML attributes (%s)", (marker) => {
    expect(isHubSpotEmailHtml(documentWithHead(marker))).toBe(true);
  });

  it.each([
    `<!-- ${MARKER} -->`,
    `<script type="application/json">${JSON.stringify(MARKER)}</script>`,
    `<style>p::before { content: '${MARKER}'; }</style>`,
    `<title>${MARKER}</title>`,
    `<template>${MARKER}</template>`,
    `<meta name="description" content='${MARKER}'>`,
    '<meta name="description" name="agent-native:frame-type" content="hubspot-email">',
    "{{ \"<meta name='agent-native:frame-type' content='hubspot-email'>\" }}",
    "{{ \"}} <meta name='agent-native:frame-type' content='hubspot-email'>\" }}",
    String.raw`{{ "escaped \" }} <meta name='agent-native:frame-type' content='hubspot-email'>" }}`,
    `{{ '${MARKER}`,
  ])("does not classify inert marker lookalikes (%s)", (head) => {
    expect(isHubSpotEmailHtml(documentWithHead(head))).toBe(false);
  });

  it("requires the metadata to belong to the head", () => {
    expect(isHubSpotEmailHtml(documentWithHead("", MARKER))).toBe(false);
  });

  it("does not let HubL quoted defaults corrupt head parsing", () => {
    const head =
      '<meta name="description" content="{{ personalization_token("contact.firstname", "Hi > }} there") }}">' +
      MARKER;
    expect(isHubSpotEmailHtml(documentWithHead(head))).toBe(true);
  });

  it("classifies many unclosed HubL openers within the interaction budget", () => {
    const source = MARKER + "{{".repeat(40_000);
    const start = performance.now();
    expect(isHubSpotEmailHtml(source)).toBe(false);
    expect(performance.now() - start).toBeLessThan(2_000);
  });

  it("rejects ordinary metadata", () => {
    const source = documentWithHead(
      '<meta name="viewport" content="width=600">',
    );
    expect(isHubSpotEmailHtml(source)).toBe(false);
  });

  describe("marker precheck", () => {
    beforeEach(() => {
      vi.mocked(parse).mockClear();
    });

    it("scans many unterminated meta tags in linear time", () => {
      const started = performance.now();
      expect(isHubSpotEmailHtml("<meta ".repeat(200_000))).toBe(false);
      expect(performance.now() - started).toBeLessThan(500);
      expect(parse).not.toHaveBeenCalled();
    });

    it("skips the parse for a document that never names the marker", () => {
      const body = '<div data-agent-native-locked="true">Row</div>'.repeat(
        5_000,
      );
      expect(isHubSpotEmailHtml(documentWithHead("", body))).toBe(false);
      expect(parse).not.toHaveBeenCalled();
    });

    it.each([
      MARKER,
      '<meta name="agent-native&#58;frame-type" content="hubspot-email">',
      '<meta name="Agent-Native&colon;Frame-Type" content="hubspot-email">',
      '<meta name="&#97;gent-native:frame-type" content="hubspot-email">',
      '<meta name="agent-native:frame&#x2D;type" content="hubspot-email">',
      '<meta content="hubspot-email" data-note="a>b" name="agent-native&#58;frame-type">',
      "<meta data=foo' name=agent-native&#58;frame-type content=hubspot-email>",
      `<!-- <meta a='x --><meta name="agent-native&#58;frame-type" content="hubspot-email">`,
    ])("parses when the marker name is spelled %s", (marker) => {
      expect(isHubSpotEmailHtml(documentWithHead(marker))).toBe(true);
      expect(parse).toHaveBeenCalledTimes(1);
    });
  });
});

// The reference is the gate as it was when it lowercased a copy of the whole
// document, kept verbatim so the copy-free scan is held to its exact answers.
function referenceMayHaveFrameTypeMarker(content: string): boolean {
  const lower = content.toLowerCase();
  if (lower.includes("agent-native:frame-type")) return true;
  let from = 0;
  for (;;) {
    const start = lower.indexOf("<meta", from);
    if (start === -1) return false;
    let quote = "";
    let expectingValue = false;
    let hasReference = false;
    let index = start + 5;
    for (; index < lower.length; index += 1) {
      const character = lower.charAt(index);
      if (quote) {
        if (character === quote) quote = "";
      } else if (character === ">") {
        break;
      } else if (character === "=") {
        expectingValue = true;
      } else if (expectingValue && /\s/.test(character)) {
        // Still waiting for the value.
      } else {
        if (expectingValue && (character === '"' || character === "'")) {
          quote = character;
        }
        expectingValue = false;
      }
      if (character === "&") hasReference = true;
    }
    if (index >= lower.length) return hasReference;
    if (hasReference) return true;
    from = index;
  }
}

describe("frame type gate", () => {
  const FRAGMENTS = [
    "<meta",
    "<META ",
    "<MeTa",
    ' name="agent-native:frame-type"',
    ' NAME="AGENT-NATIVE:FRAME-TYPE"',
    " content='hubspot-email'",
    ' content="a>b"',
    " name='x",
    '"',
    "'",
    "=",
    " = ",
    ">",
    "&amp;",
    "&#97;gent",
    "&",
    "<",
    "</meta>",
    "<head>",
    "<body>",
    "<div>",
    "text",
    "\n\t",
    "<!-- <meta name=a& -->",
    "İ",
    "<ſcript>",
  ];

  function makeRandom(seed: number) {
    let state = seed >>> 0;
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 2 ** 32;
    };
  }

  it("answers exactly as the lowercasing gate did", () => {
    const random = makeRandom(11);
    for (let round = 0; round < 6000; round += 1) {
      const length = 1 + Math.floor(random() * 14);
      let html = "";
      for (let part = 0; part < length; part += 1) {
        html += FRAGMENTS[Math.floor(random() * FRAGMENTS.length)];
      }
      expect(mayHaveFrameTypeMarker(html), html).toBe(
        referenceMayHaveFrameTypeMarker(html),
      );
    }
  });

  it("finds the marker whatever the case of its name", () => {
    expect(
      mayHaveFrameTypeMarker('<META NAME="Agent-Native:Frame-Type">'),
    ).toBe(true);
    expect(mayHaveFrameTypeMarker("<meta charset='utf-8'><p>plain</p>")).toBe(
      false,
    );
  });
});
