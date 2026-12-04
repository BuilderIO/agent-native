import { describe, expect, it } from "vitest";

import {
  CAPTURE_DATA_MAX_BYTES,
  looksLikeMarkup,
  sanitizeCaptureData,
  sanitizeMarkup,
} from "./capture-sanitize.js";

describe("CAPTURE_DATA_MAX_BYTES", () => {
  it("is 256 KB", () => {
    expect(CAPTURE_DATA_MAX_BYTES).toBe(256 * 1024);
  });
});

describe("sanitizeMarkup", () => {
  it("strips <script> tags", () => {
    const input = "<div><script>alert(1)</script><p>hello</p></div>";
    expect(sanitizeMarkup(input)).not.toContain("<script");
    expect(sanitizeMarkup(input)).toContain("<p>hello</p>");
  });

  it("strips self-closing <script> tags", () => {
    expect(sanitizeMarkup('<script src="evil.js"/>')).not.toContain("<script");
  });

  it("strips <iframe> tags", () => {
    expect(sanitizeMarkup('<iframe src="x"></iframe>')).not.toContain(
      "<iframe",
    );
  });

  it("strips inline on* event handlers", () => {
    const input = '<button onclick="alert(1)">click</button>';
    expect(sanitizeMarkup(input)).not.toContain("onclick");
    expect(sanitizeMarkup(input)).toContain("<button");
  });

  it("strips javascript: href", () => {
    const input = '<a href="javascript:alert(1)">link</a>';
    expect(sanitizeMarkup(input)).not.toContain("javascript:");
  });

  it("strips entity-encoded executable URL schemes", () => {
    const input =
      '<a href="javascript&colon;alert(1)">link</a>' +
      '<img src="&#x6a;avascript&colon;alert(2)">' +
      '<button formaction="java&#x09;script:alert(3)">submit</button>';
    const result = sanitizeMarkup(input);

    expect(result).toBe("<a>link</a><img><button>submit</button>");
  });

  it("keeps URL attributes whose decoded schemes are allow-listed", () => {
    const input =
      '<a href="https://example.test/docs?a=1&amp;b=2">docs</a>' +
      '<img src="/assets/logo.png">' +
      '<form action="mailto:hello@example.test"><button>mail</button></form>';

    expect(sanitizeMarkup(input)).toBe(input);
  });

  it("strips data: src", () => {
    const input = '<img src="data:text/html,<script>alert(1)</script>">';
    expect(sanitizeMarkup(input)).not.toContain('src="data:');
  });

  it("preserves safe content", () => {
    const input = '<div class="hero"><p>Hello world</p></div>';
    expect(sanitizeMarkup(input)).toBe(input);
  });

  it("strips data: image sources by default", () => {
    const input =
      '<img src="data:image/png;base64,AAAA">' +
      '<svg><image href="data:image/png;base64,BBBB"></image></svg>';
    expect(sanitizeMarkup(input)).toBe("<img><svg><image></image></svg>");
  });
});

describe("sanitizeMarkup with allowDataImages", () => {
  const allow = { allowDataImages: true, keepStyleElements: true };

  it("keeps inlined images on image elements", () => {
    const input =
      '<img src="data:image/png;base64,AAAA" alt="logo">' +
      '<img srcset="data:image/webp;base64,BB,BB 1x, data:image/avif;base64,CC 2x">' +
      '<picture><source srcset="data:image/jpeg;base64,DD"><img src="data:image/gif;base64,EE"></picture>' +
      '<svg><image href="data:image/svg+xml,%3Csvg%2F%3E"></image><image xlink:href="data:image/png;base64,FF"></image></svg>';
    expect(sanitizeMarkup(input, allow)).toBe(input);
  });

  it("keeps data: images in style elements and style attributes", () => {
    const input =
      '<style>.hero{background:url("data:image/png;base64,AAAA")}</style>' +
      '<div style="background:url(data:image/png;base64,BBBB)">hero</div>';
    expect(sanitizeMarkup(input, allow)).toBe(input);
  });

  it("strips data: URLs that are not images", () => {
    const input =
      '<img src="data:text/html,<script>alert(1)</script>">' +
      '<img srcset="data:image/png;base64,AA 1x, data:text/html,x 2x">' +
      '<svg><image href="data:text/html;base64,BB"></image></svg>';
    expect(sanitizeMarkup(input, allow)).toBe(
      "<img><img><svg><image></image></svg>",
    );
  });

  it("strips data: images outside image elements", () => {
    const input =
      '<a href="data:image/svg+xml,%3Csvg%2F%3E">open</a>' +
      '<form action="data:image/png;base64,AA"><button formaction="data:image/png;base64,BB">go</button></form>' +
      '<video poster="data:image/png;base64,CC"></video>' +
      '<video><source src="data:image/png;base64,DD"></video>' +
      '<svg><use href="data:image/svg+xml,%3Csvg%2F%3E"></use></svg>' +
      '<noscript><a href="data:image/png;base64,EE">x</a></noscript>';
    expect(sanitizeMarkup(input, allow)).toBe(
      "<a>open</a><form><button>go</button></form><video></video>" +
        "<video><source></video><svg><use></use></svg>" +
        "<noscript><a>x</a></noscript>",
    );
  });

  it("still strips script URLs on image elements", () => {
    const input =
      '<img src="javascript:alert(1)"><img srcset="vbscript:x 1x">' +
      '<svg><image href="javascript:alert(2)"></image></svg>';
    expect(sanitizeMarkup(input, allow)).toBe(
      "<img><img><svg><image></image></svg>",
    );
  });
});

describe("looksLikeMarkup", () => {
  it("returns true for HTML strings", () => {
    expect(looksLikeMarkup("<div>hello</div>")).toBe(true);
    expect(looksLikeMarkup("</p>")).toBe(true);
    expect(looksLikeMarkup("<!DOCTYPE html>")).toBe(true);
  });

  it("returns false for plain strings", () => {
    expect(looksLikeMarkup("/dashboard")).toBe(false);
    expect(looksLikeMarkup("Loading")).toBe(false);
    expect(looksLikeMarkup("route_id_123")).toBe(false);
  });
});

describe("sanitizeCaptureData", () => {
  it("sanitizes HTML strings nested in objects", () => {
    const input = {
      domHtml: '<div onmouseover="evil()">hi</div>',
      route: "/dashboard",
    };
    const result = sanitizeCaptureData(input) as Record<string, unknown>;
    expect(result.domHtml).not.toContain("onmouseover");
    expect(result.domHtml).toContain("<div");
    expect(result.route).toBe("/dashboard");
  });

  it("recurses into arrays", () => {
    const input = ["<script>x</script>", "safe"];
    const result = sanitizeCaptureData(input) as string[];
    expect(result[0]).not.toContain("<script");
    expect(result[1]).toBe("safe");
  });

  it("recurses into nested objects", () => {
    const input = { nested: { html: '<iframe src="x"></iframe>' } };
    const result = sanitizeCaptureData(input) as {
      nested: { html: string };
    };
    expect(result.nested.html).not.toContain("<iframe");
  });

  it("leaves non-string, non-object primitives unchanged", () => {
    expect(sanitizeCaptureData(42)).toBe(42);
    expect(sanitizeCaptureData(true)).toBe(true);
    expect(sanitizeCaptureData(null)).toBeNull();
  });
});
