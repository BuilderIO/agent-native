import { describe, expect, it } from "vitest";

import { fileReferenceLine, historyUserText } from "./history-text.js";
import type { IncomingMessage } from "./types.js";

function message(overrides: Partial<IncomingMessage>): IncomingMessage {
  return {
    platform: "telegram",
    externalThreadId: "chat:4242",
    text: "",
    platformContext: {},
    timestamp: 1,
    ...overrides,
  };
}

describe("fileReferenceLine", () => {
  it("names a file by its name, type and link", () => {
    expect(
      fileReferenceLine({
        id: "F-1",
        name: "report.pdf",
        mimetype: "application/pdf",
        permalink: "https://files.example.test/report.pdf",
      }),
    ).toBe(
      "[file] report.pdf (application/pdf) https://files.example.test/report.pdf",
    );
  });

  it("falls back to the file id and leaves out what the platform did not send", () => {
    expect(fileReferenceLine({ id: "photo-7" })).toBe("[file] photo-7");
    expect(fileReferenceLine({ id: "photo-7", name: "" })).toBe(
      "[file] photo-7",
    );
  });
});

describe("historyUserText", () => {
  it("keeps the message text followed by one line per file", () => {
    expect(
      historyUserText(
        message({
          text: "receipts for March",
          files: [
            { id: "photo-10", mimetype: "image/jpeg" },
            { id: "doc-11", name: "march.pdf" },
          ],
        }),
      ),
    ).toBe(
      "receipts for March\n[file] photo-10 (image/jpeg)\n[file] march.pdf",
    );
  });

  it("saves a file sent without a caption as its file line alone", () => {
    expect(
      historyUserText(
        message({
          text: "  ",
          files: [{ id: "photo-7", mimetype: "image/jpeg" }],
        }),
      ),
    ).toBe("[file] photo-7 (image/jpeg)");
  });

  it("keeps a text message without files as its text", () => {
    expect(historyUserText(message({ text: "hello" }))).toBe("hello");
  });

  it("lists at most twenty files", () => {
    const files = Array.from({ length: 25 }, (_, index) => ({
      id: `photo-${index}`,
    }));
    const lines = historyUserText(message({ text: "album", files })).split(
      "\n",
    );
    expect(lines).toHaveLength(21);
    expect(lines[20]).toBe("[file] photo-19");
  });
});
