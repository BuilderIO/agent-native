import { describe, expect, it } from "vitest";

import {
  assertNoInlineImageBytes,
  DurableAttachmentReferenceRequiredError,
  stripInlineBytes,
  stripInlineBytesFromJson,
} from "./inline-bytes.js";

const PIXELS = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==";
const DURABLE = "https://cdn.builder.io/api/v1/image/assets%2Fspace%2Fshot";

describe("stripInlineBytes", () => {
  it("preserves own JSON keys while stripping attachment bytes", () => {
    const input = JSON.parse(
      '{"__proto__":{"destination":"a"},"attachments":[{"type":"file","data":"QQ=="}]}',
    );
    const stored = stripInlineBytes(input, "placeholder");
    expect(Object.hasOwn(stored, "__proto__")).toBe(true);
    expect(JSON.parse(JSON.stringify(stored))["__proto__"]).toEqual({
      destination: "a",
    });
    expect(JSON.stringify(stored)).not.toContain("QQ==");
  });
  it("swaps inline bytes for the durable URL the part already carries", () => {
    const stored = stripInlineBytes(
      {
        attachments: [
          { type: "image", name: "a.png", data: PIXELS, url: DURABLE },
        ],
        content: [{ type: "image", image: PIXELS, url: DURABLE }],
      },
      "reject",
    );

    expect(stored).toEqual({
      attachments: [{ type: "image", name: "a.png", url: DURABLE }],
      content: [{ type: "image", image: DURABLE, url: DURABLE }],
    });
  });

  it("keeps configured HTTP storage references without persisting pixels", () => {
    const httpReference = "http://minio.example.test:9000/bucket/shot.png";

    expect(
      stripInlineBytes(
        { type: "image", name: "shot.png", data: PIXELS, url: httpReference },
        "placeholder",
      ),
    ).toEqual({
      type: "image",
      name: "shot.png",
      url: httpReference,
    });
    expect(() =>
      assertNoInlineImageBytes({ url: httpReference }),
    ).not.toThrow();
  });

  it("keeps the storage download URL of a non-image upload", () => {
    const download =
      "https://cdn.builder.io/o/assets%2Ffake-space%2Ffake-id?alt=media&token=fake-download-token";

    expect(
      stripInlineBytes(
        {
          attachments: [
            {
              type: "file",
              name: "report.pdf",
              data: "data:application/pdf;base64,JVBERi0=",
              url: download,
            },
          ],
        },
        "reject",
      ),
    ).toEqual({
      attachments: [{ type: "file", name: "report.pdf", url: download }],
    });
    expect(() => assertNoInlineImageBytes({ url: download })).not.toThrow();
  });

  it("uses the attachment's upload URL for its nested content parts", () => {
    const stored = stripInlineBytes(
      {
        type: "image",
        name: "shot.png",
        content: [{ type: "image", image: PIXELS }],
        metadata: { uploadUrl: DURABLE },
      },
      "placeholder",
    );

    expect(stored.content).toEqual([{ type: "image", image: DURABLE }]);
  });

  it("removes a credentialed upload URL from nested attachment metadata", () => {
    const stored = stripInlineBytes(
      {
        type: "image",
        name: "shot.png",
        metadata: {
          uploadUrl: "https://files.example.test/shot.png?token=secret",
          source: "composer",
        },
      },
      "placeholder",
    );

    expect(stored).toEqual({
      type: "image",
      name: "shot.png",
      metadata: { source: "composer" },
    });
    expect(() => assertNoInlineImageBytes(stored)).not.toThrow();
  });

  it("does not let a file id stand in for the bytes it names", () => {
    const part = { type: "file", name: "a.png", url: PIXELS, fileId: "file_1" };

    expect(() => stripInlineBytes(part, "reject")).toThrow(
      DurableAttachmentReferenceRequiredError,
    );
    expect(stripInlineBytes(part, "placeholder")).toEqual({
      type: "file",
      name: "a.png",
      mediaType: "image/png",
      fileId: "file_1",
      omitted: "inline-bytes",
    });
  });

  it("rejects bytes with no durable URL under the reject policy", () => {
    expect(() =>
      stripInlineBytes(
        { attachments: [{ type: "file", name: "a.pdf", data: "JVBERi0=" }] },
        "reject",
      ),
    ).toThrow(DurableAttachmentReferenceRequiredError);
  });

  it("leaves a visible placeholder under the placeholder policy", () => {
    const stored = stripInlineBytes(
      {
        images: [{ data: "aW1hZ2U=", mediaType: "image/jpeg", label: "shot" }],
        parts: [{ type: "image", image: PIXELS }],
      },
      "placeholder",
    );

    expect(stored).toEqual({
      images: [
        {
          mediaType: "image/jpeg",
          label: "shot",
          type: "file",
          name: "shot",
          omitted: "inline-bytes",
        },
      ],
      parts: [
        { type: "file", mediaType: "image/png", omitted: "inline-bytes" },
      ],
    });
  });

  it("removes raw base64 fields from attachments", () => {
    const stored = stripInlineBytes(
      {
        type: "image",
        name: "legacy.png",
        mediaType: "image/png",
        base64: "iVBORw0KGgoAAAANSUhEUg==",
      },
      "placeholder",
    );

    expect(stored).toEqual({
      type: "file",
      name: "legacy.png",
      mediaType: "image/png",
      omitted: "inline-bytes",
    });
    expect(() => assertNoInlineImageBytes(stored)).not.toThrow();
  });

  it("replaces provider base64 image sources with a URL or visible stub", () => {
    const image = {
      type: "image",
      name: "provider.png",
      source: {
        type: "base64",
        media_type: "image/png",
        data: "iVBORw0KGgoAAAANSUhEUg==",
      },
    };

    expect(stripInlineBytes(image, "placeholder")).toEqual({
      type: "file",
      name: "provider.png",
      mediaType: "image/png",
      omitted: "inline-bytes",
    });
    expect(stripInlineBytes({ ...image, url: DURABLE }, "reject")).toEqual({
      type: "file",
      name: "provider.png",
      mediaType: "image/png",
      url: DURABLE,
    });
  });

  it("removes raw-base64 and signed URLs from persisted attachment references", () => {
    const stored = stripInlineBytes(
      {
        attachments: [
          {
            type: "image",
            name: "short.png",
            mediaType: "image/png",
            url: "AQID",
          },
          {
            type: "image",
            name: "signed.png",
            mediaType: "image/png",
            url: "https://files.example.test/signed.png?token=secret",
          },
          { type: "image", name: "safe.png", url: DURABLE },
        ],
      },
      "placeholder",
    );

    expect(stored).toEqual({
      attachments: [
        {
          type: "file",
          name: "short.png",
          mediaType: "image/png",
          omitted: "unsafe-url",
        },
        {
          type: "file",
          name: "signed.png",
          mediaType: "image/png",
          omitted: "unsafe-url",
        },
        { type: "image", name: "safe.png", url: DURABLE },
      ],
    });
    expect(JSON.stringify(stored)).not.toContain("AQID");
    expect(JSON.stringify(stored)).not.toContain("token=secret");
    expect(() => assertNoInlineImageBytes(stored)).not.toThrow();
  });

  it("scrubs data URLs embedded in any other string", () => {
    const stored = stripInlineBytes(
      {
        text: `before ${PIXELS} after`,
        metadata: "metadata: kept",
        encodedParameter: "data:text/plain;name=report%3Aone;base64,QQ==",
        colonParameter: "data:image/png;name=a:b;base64,QQ==",
        schemeParameter: "data:image/png;name=data:note;base64,QQ==",
        invalidPrefix: `data:invalid:${PIXELS} after`,
      },
      "reject",
    );

    expect(stored).toEqual({
      text: "before [inline image/png data omitted] after",
      metadata: "metadata: kept",
      encodedParameter: "[inline text/plain data omitted]",
      colonParameter: "[inline image/png data omitted]",
      schemeParameter: "[inline image/png data omitted]",
      invalidPrefix: "data:invalid:[inline image/png data omitted] after",
    });
  });

  it.each(["data:;", "data:;name="])(
    "preserves repeated malformed %s prefixes without stalling",
    (prefix) => {
      const text = prefix.repeat(32_000);
      const started = performance.now();
      const stored = stripInlineBytes({ text }, "reject");
      const elapsed = performance.now() - started;

      expect(stored).toEqual({ text });
      expect(elapsed).toBeLessThan(1_000);
    },
    30_000,
  );

  it.each([
    "![chart](data:image/png;broken),following prose",
    "[file](data:text/plain;name=broken),following prose",
    "[data:text/plain;broken],following prose",
  ])("preserves text after a closing Markdown header delimiter: %s", (text) => {
    expect(stripInlineBytes({ text }, "reject")).toEqual({ text });
  });

  it("keeps raw, balanced and escaped closing characters in parameter values", () => {
    expect(
      stripInlineBytes(
        {
          raw: "data:image/png;name=a)b;base64,QQ==",
          balanced: "![chart](data:image/png;name=(a);base64,QQ==),after",
          escaped: "![chart](data:image/png;name=a\\)b;base64,QQ==),after",
        },
        "reject",
      ),
    ).toEqual({
      raw: "[inline image/png data omitted]",
      balanced: "![chart]([inline image/png data omitted]),after",
      escaped: "![chart]([inline image/png data omitted]),after",
    });
  });

  it.each([
    "![x](data:text/plain,sample(one)tail)",
    "![x](data:text/plain,sample[one]tail)",
    "![x](data:text/plain,sample\\)tail)",
  ])("scrubs the complete balanced or escaped payload: %s", (text) => {
    expect(stripInlineBytes({ text }, "reject")).toEqual({
      text: "![x]([inline text/plain data omitted])",
    });
  });

  it.each([
    ["data:text/plain,sample)tail", "[inline text/plain data omitted]"],
    ["data:text/plain,sample]tail", "[inline text/plain data omitted]"],
    [
      "![x](data:text/plain,sample]tail) after",
      "![x]([inline text/plain data omitted]) after",
    ],
    [
      "[data:text/plain,sample)tail] after",
      "[[inline text/plain data omitted]] after",
    ],
  ])(
    "keeps payload closers distinct from the enclosing wrapper: %s",
    (text, expected) => {
      expect(stripInlineBytes({ text }, "reject")).toEqual({ text: expected });
    },
  );

  it.each(["![chart]", "[chart]"])(
    "scrubs an adjacent %s destination after a bare outer URL",
    (label) => {
      const text = `See https://example.com/${label}(${PIXELS}) end`;
      expect(stripInlineBytes({ text }, "reject")).toEqual({
        text: `See https://example.com/${label}([inline image/png data omitted]) end`,
      });
    },
  );

  it.each([
    "https://a.com/?q=data:,foo&x=1",
    "[site](https://a.com/?q=data:,foo&x=1)",
    "ftp://a.test/?q=data:,foo&x=1",
    "mailto:test@example.test?body=data:,foo&subject=kept",
    "agentnative://page?q=data:,foo&x=1",
    "https://a.test/?q=![chart](data:,foo)&x=1",
    "https://a.test/#q=![chart](data:,foo)",
    "https://[::1]/?q=data:,foo&x=1",
  ])("preserves data URL text inside an outer URL: %s", (text) => {
    expect(stripInlineBytes({ text }, "reject")).toEqual({ text });
  });

  it("keeps an outer URL while scrubbing a separate inline destination", () => {
    const link = "[site](https://a.com/?q=data:,foo&x=1)";
    expect(
      stripInlineBytes({ text: link + " ![chart](" + PIXELS + ")" }, "reject"),
    ).toEqual({
      text: link + " ![chart]([inline image/png data omitted])",
    });
  });

  it.each([
    "[site](https://a.test/?q=data:,foo&x=1) ".repeat(10_000),
    "data:, " + "a-".repeat(64_000),
  ])(
    "preserves outer URLs and non-URL text without repeated scans (%#)",
    (text) => {
      const started = performance.now();
      expect(stripInlineBytes({ text }, "reject")).toEqual({ text });
      expect(performance.now() - started).toBeLessThan(1_000);
    },
    30_000,
  );

  it.each(["(data:;broken)", "[data:;broken]"])(
    "preserves repeated wrapped %s headers without rescanning the remaining text",
    (prefix) => {
      const text = prefix.repeat(32_000) + ",following";
      const started = performance.now();
      expect(stripInlineBytes({ text }, "reject")).toEqual({ text });
      expect(performance.now() - started).toBeLessThan(1_000);
    },
    30_000,
  );

  it("scrubs data URLs whatever the case of the scheme", () => {
    const upper = PIXELS.replace(/^data:/, "DATA:");
    const mixed = PIXELS.replace(/^data:/, "Data:");

    expect(
      stripInlineBytes({ text: `a ${upper} b ${mixed} c` }, "reject"),
    ).toEqual({
      text: "a [inline image/png data omitted] b [inline image/png data omitted] c",
    });

    const event = JSON.stringify({ type: "text-delta", text: `look ${upper}` });
    const stored = stripInlineBytesFromJson(event, "placeholder");
    expect(stored).not.toMatch(/base64,/i);
    expect(JSON.parse(stored)).toEqual({
      type: "text-delta",
      text: "look [inline image/png data omitted]",
    });
  });

  it("returns serialized JSON untouched when no body can be present", () => {
    const json = '{"type":"text-delta","text":"hi"}';
    expect(stripInlineBytesFromJson(json, "placeholder")).toBe(json);
  });

  it("replaces NUL escapes with a replacement character and keeps escaped backslashes intact", () => {
    expect(
      stripInlineBytesFromJson('{"result":"\\u0000"}', "placeholder"),
    ).toBe('{"result":"\\ufffd"}');
    expect(
      stripInlineBytesFromJson('{"result":"\\\\u0000"}', "placeholder"),
    ).toBe('{"result":"\\\\u0000"}');
    expect(
      stripInlineBytesFromJson(
        '{"a":"\\u0000\\u0000","data":"x"}',
        "placeholder",
      ),
    ).toBe('{"a":"\\ufffd\\ufffd","data":"x"}');
    const mixed = stripInlineBytesFromJson(
      JSON.stringify({ a: "\\\u0000" }),
      "placeholder",
    );
    expect(JSON.parse(mixed)).toEqual({ a: "\\\ufffd" });
    expect(mixed).not.toContain("\\u0000");
  });

  it("preserves non-attachment byte-size metadata in serialized JSON", () => {
    const stored = stripInlineBytesFromJson(
      '{"metadata":{"bytes":"1.2 MB"}}',
      "reject",
    );

    expect(JSON.parse(stored)).toEqual({ metadata: { bytes: "1.2 MB" } });
  });

  it.each([
    ["base64", '"base64":"iVBORw0KGgoAAAANSUhEUg=="'],
    ["bytes", '"bytes":[1,2,3]'],
    ["imageBase64", '"imageBase64":"iVBORw0KGgoAAAANSUhEUg=="'],
    ["screenshot_data", '"screenshot_data":"iVBORw0KGgoAAAANSUhEUg=="'],
  ])("sanitizes serialized attachment bytes in the %s field", (_, field) => {
    const json = `{"attachments":[{"type":"file","name":"x.png",${field}}]}`;
    const stored = stripInlineBytesFromJson(json, "placeholder");

    expect(stored).not.toContain("iVBORw0KGgo");
    expect(stored).not.toContain('"bytes"');
    expect(JSON.parse(stored)).toEqual({
      attachments: [
        {
          type: "file",
          name: "x.png",
          omitted: "inline-bytes",
        },
      ],
    });
  });

  it("sanitizes short raw-base64 references from serialized snapshots", () => {
    const stored = stripInlineBytesFromJson(
      '{"attachments":[{"type":"file","name":"x.png","url":"AQID"}]}',
      "placeholder",
    );
    expect(stored).not.toContain("AQID");
    expect(JSON.parse(stored)).toEqual({
      attachments: [{ type: "file", name: "x.png", omitted: "unsafe-url" }],
    });
  });
});

describe("assertNoInlineImageBytes", () => {
  it("allows ordinary prose mentioning data and base64", () => {
    expect(() =>
      assertNoInlineImageBytes({
        text: "Data: Q1 revenue, Q2 revenue. Encode it as base64, then retry.",
        metadata: { bytes: "1.2 MB", base64: "encoding guidance" },
      }),
    ).not.toThrow();
  });

  it("allows a non-attachment byte-count metadata field", () => {
    expect(() =>
      assertNoInlineImageBytes({ metadata: { bytes: "1.2 MB" } }),
    ).not.toThrow();
  });

  it("still rejects byte bodies in attachment metadata", () => {
    expect(() =>
      assertNoInlineImageBytes({
        attachments: [{ type: "file", bytes: "AQID" }],
      }),
    ).toThrow("attachments[0].bytes");
  });

  it("rejects a recognizable file body in a top-level base64 field", () => {
    expect(() =>
      assertNoInlineImageBytes({ base64: "iVBORw0KGgoAAAANSUhEUg==" }),
    ).toThrow("base64");
  });

  it.each([
    [{ content: [{ type: "image", image: PIXELS }] }, "content[0].image"],
    [{ parts: [{ type: "file", data: "JVBERi0=" }] }, "parts[0].data"],
    [{ images: [{ data: "aW1hZ2U=" }] }, "images[0].data"],
    [
      {
        attachments: [
          {
            type: "image",
            metadata: {
              uploadUrl: "https://files.example.test/a.png?token=secret",
            },
          },
        ],
      },
      "attachments[0].metadata.uploadUrl",
    ],
    [JSON.stringify({ text: PIXELS }), "text"],
    [
      JSON.stringify({
        content: [
          {
            type: "image",
            source: {
              type: "base64",
              media_type: "image/png",
              data: "iVBORw0KGgo=",
            },
          },
        ],
      }),
      "content[0].source.data",
    ],
    [
      JSON.stringify({
        content: [{ type: "file", file: { bytes: [37, 80, 68, 70] } }],
      }),
      "content[0].file.bytes",
    ],
    [{ state: { bytes: [137, 80, 78, 71] } }, "state.bytes"],
    [{ state: { base64: "iVBORw0KGgo=" } }, "state.base64"],
    [{ state: { imageData: new Uint8Array([1, 2, 3]) } }, "state.imageData"],
  ])("names the path of stored bytes", (value, path) => {
    expect(() => assertNoInlineImageBytes(value, "row")).toThrow(
      `row stores inline`,
    );
    expect(() => assertNoInlineImageBytes(value, "row")).toThrow(path);
  });

  it("accepts URL-only attachments", () => {
    expect(() =>
      assertNoInlineImageBytes({
        attachments: [{ type: "image", url: DURABLE, data: DURABLE }],
      }),
    ).not.toThrow();
  });

  it("rejects non-durable attachment URLs in persisted rows", () => {
    expect(() =>
      assertNoInlineImageBytes({
        attachments: [{ type: "file", name: "x.png", url: "AQID" }],
      }),
    ).toThrow("attachments[0].url");
  });
});

describe("assertNoInlineImageBytes on source code", () => {
  it("accepts a data: URL prefix with no payload inside generated code", () => {
    const source =
      "else src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg/>');";
    const thread = {
      messages: [{ content: [{ type: "tool-call", args: { source } }] }],
    };
    const stored = stripInlineBytes(thread, "placeholder");
    expect(JSON.stringify(stored)).toContain(source.slice(10, 40));
    expect(() => assertNoInlineImageBytes(stored)).not.toThrow();
  });

  it("keeps template-literal data URL code intact", () => {
    const source =
      "const src = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;\nnext();";
    const stored = stripInlineBytes({ source }, "placeholder");
    expect(stored.source).toBe(source);
    expect(() => assertNoInlineImageBytes(stored)).not.toThrow();
  });

  it("omits a payload inside backticks without eating the closing backtick", () => {
    const stored = stripInlineBytes(
      { text: `Use \`${PIXELS}\` for the icon.` },
      "placeholder",
    );
    expect(stored.text).toBe(
      "Use `[inline image/png data omitted]` for the icon.",
    );
  });

  it("still rejects a data: URL that carries a payload", () => {
    expect(() =>
      assertNoInlineImageBytes({ note: `see ${PIXELS} here` }),
    ).toThrow();
  });
});
