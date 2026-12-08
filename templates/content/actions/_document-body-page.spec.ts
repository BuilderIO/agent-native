import { describe, expect, it } from "vitest";

import {
  documentBodyHeadings,
  type DocumentBodyRead,
  fitHeadings,
  pageDocumentBody,
  resultChars,
} from "./_document-body-page.js";

const CAP = 50_000;

function longBody(sections: number): string {
  const lines: string[] = ["# Guide"];
  for (let section = 1; section <= sections; section++) {
    lines.push(`## Section ${section}`);
    for (let paragraph = 1; paragraph <= 4; paragraph++) {
      lines.push(
        `Paragraph ${paragraph} of section ${section}. ${"Words that fill the line. ".repeat(40)}`,
      );
    }
  }
  return lines.join("\n");
}

function readAll(
  body: string,
  options: { maxChars?: number; baseChars?: number } = {},
) {
  const maxChars = options.maxChars ?? CAP;
  const base = { id: "doc-1", padding: "x".repeat(options.baseChars ?? 0) };
  const measure = (read: DocumentBodyRead) => resultChars({ ...base, ...read });
  const reads: DocumentBodyRead[] = [];
  let offset = 0;
  for (;;) {
    const read = pageDocumentBody({
      documentId: "doc-1",
      body,
      offset,
      maxChars,
      measure,
    });
    reads.push(read);
    const next = read.contentPage?.nextOffset;
    if (next === undefined) break;
    expect(next).toBeGreaterThan(offset);
    offset = next;
  }
  return { reads, measure };
}

describe("documentBodyHeadings", () => {
  it("lists each heading with its level and the offset its line starts at", () => {
    const body = "# Title\nIntro\n## Part one\nText\n### Detail\n";
    expect(documentBodyHeadings(body)).toEqual([
      { level: 1, text: "Title", offset: 0 },
      { level: 2, text: "Part one", offset: body.indexOf("## Part one") },
      { level: 3, text: "Detail", offset: body.indexOf("### Detail") },
    ]);
  });

  it("skips lines inside fenced code and lines that only look like headings", () => {
    const body = [
      "# Real",
      "```bash",
      "# a shell comment",
      "```",
      "~~~~",
      "## inside tildes",
      "~~~",
      "## still inside",
      "~~~~",
      "#hashtag",
      "####### seven",
      "## After",
    ].join("\n");
    expect(documentBodyHeadings(body).map(({ text }) => text)).toEqual([
      "Real",
      "After",
    ]);
  });
});

describe("fitHeadings", () => {
  it("drops the deepest levels first, then keeps the first top-level headings that fit", () => {
    const headings = Array.from({ length: 300 }, (_, index) => ({
      level: (index % 3) + 1,
      text: `Heading number ${index}`,
      offset: index * 100,
    }));
    const all = resultChars({ headings });
    const twoLevels = headings.filter(({ level }) => level <= 2);

    const dropped = fitHeadings(headings, resultChars({ headings: twoLevels }));
    expect(dropped.headings).toEqual(twoLevels);
    expect(dropped.omitted).toBe(100);

    const tight = fitHeadings(headings, Math.floor(all / 10));
    expect(tight.headings.every(({ level }) => level === 1)).toBe(true);
    expect(tight.headings[0]).toEqual(headings[0]);
    expect(resultChars({ headings: tight.headings })).toBeLessThanOrEqual(
      Math.floor(all / 10),
    );
    expect(tight.omitted).toBe(300 - tight.headings.length);
  });
});

describe("pageDocumentBody", () => {
  it("returns a body that fits as it is, with no paging fields", () => {
    const body = longBody(3);
    const { reads } = readAll(body);
    expect(reads).toEqual([{ content: body }]);
  });

  it("pages a long body at line breaks, each read within the limit, until the whole body is read", () => {
    const body = longBody(100);
    expect(body.length).toBeGreaterThan(3 * CAP);
    const { reads, measure } = readAll(body);

    expect(reads.length).toBeGreaterThan(3);
    expect(reads.map(({ content }) => content).join("")).toBe(body);
    for (const read of reads) {
      expect(measure(read)).toBeLessThanOrEqual(CAP);
      expect(read.contentPage?.totalChars).toBe(body.length);
    }
    for (const read of reads.slice(0, -1)) {
      const nextOffset = read.contentPage?.nextOffset;
      expect(nextOffset).toBeGreaterThan(0);
      expect(read.content.endsWith("\n")).toBe(true);
      expect(read.contentPage?.note).toContain(`offset ${nextOffset}`);
      expect(read.contentPage?.note).toContain("at a line break");
    }

    const [first, ...rest] = reads;
    expect(first.contentPage?.offset).toBe(0);
    expect(first.headings?.[0]).toEqual({ level: 1, text: "Guide", offset: 0 });
    expect(first.headings).toHaveLength(101);
    for (const heading of first.headings ?? []) {
      expect(body.startsWith("#", heading.offset)).toBe(true);
    }
    expect(Object.keys(first).slice(0, 2)).toEqual(["headings", "contentPage"]);
    for (const read of rest) expect(read).not.toHaveProperty("headings");
    const last = reads[reads.length - 1];
    expect(last.contentPage).not.toHaveProperty("nextOffset");
    expect(last.contentPage?.note).toContain("through its end");
  });

  it("starts at a heading's offset", () => {
    const body = longBody(100);
    const [first] = readAll(body).reads;
    const heading = first.headings?.find(({ text }) => text === "Section 80");
    if (!heading) throw new Error("No Section 80 heading.");
    const read = pageDocumentBody({
      documentId: "doc-1",
      body,
      offset: heading.offset,
      maxChars: CAP,
      measure: resultChars,
    });
    expect(read.content.startsWith("## Section 80\n")).toBe(true);
    expect(read.contentPage?.offset).toBe(heading.offset);
  });

  it("cuts a line longer than the limit without splitting a character", () => {
    const body = "😀".repeat(40_000);
    const { reads } = readAll(body);
    expect(reads.length).toBeGreaterThan(1);
    expect(reads.map(({ content }) => content).join("")).toBe(body);
    for (const read of reads) {
      expect(read.content.length % 2).toBe(0);
    }
    expect(reads[0].contentPage?.note).toContain("partway through a line");
    expect(reads[0]).not.toHaveProperty("headings");
    expect(reads[0].contentPage?.note).not.toContain("heading");
  });

  it("still makes progress when the rest of the result leaves no room", () => {
    const body = longBody(10);
    const { reads, measure } = readAll(body, { baseChars: 60_000 });
    expect(reads.map(({ content }) => content).join("")).toBe(body);
    for (const read of reads) {
      expect(read.content.length).toBeGreaterThan(0);
      expect(measure(read)).toBeGreaterThan(CAP);
    }
  });

  it("shrinks a page in proportion when part of the result grows with its text", () => {
    const body = longBody(100);
    const measure = (read: DocumentBodyRead) =>
      resultChars({
        ...read,
        links: "x".repeat(read.content.length * 4),
      });
    const read = pageDocumentBody({
      documentId: "doc-1",
      body,
      offset: 0,
      maxChars: CAP,
      measure,
    });
    expect(measure(read)).toBeLessThanOrEqual(CAP);
    expect(read.content.length).toBeGreaterThan(5_000);
  });

  it("follows a smaller limit", () => {
    const body = longBody(100);
    const { reads, measure } = readAll(body, { maxChars: 10_000 });
    expect(reads.length).toBeGreaterThan(4);
    for (const read of reads) {
      expect(measure(read)).toBeLessThanOrEqual(10_000);
    }
    expect(reads[0].contentPage?.note).toContain("within 10000 characters");
  });
});
