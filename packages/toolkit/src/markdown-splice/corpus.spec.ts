import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkParse from "remark-parse";
import remarkStringify from "remark-stringify";
import { unified } from "unified";
import { describe, expect, it } from "vitest";

import { collectDefinitions, canonicalKey } from "./canonical.js";
import { spliceMarkdownFile, splitMarkdownFile } from "./index.js";
import { isLockedNode } from "./locked.js";
import { endOf, type MdNode, parseMarkdown, startOf } from "./parse.js";

const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const MAX_BYTES = 30_000;
const REPLACEMENT = "Quokka";

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkMath)
  .use(remarkStringify);

function listFiles(directory: string, extension: string): string[] {
  const absolute = join(REPO_ROOT, directory);
  return readdirSync(absolute)
    .filter((name) => name.endsWith(extension))
    .map((name) => join(absolute, name))
    .filter((path) => statSync(path).size <= MAX_BYTES)
    .sort();
}

function everyNth(paths: string[], count: number): string[] {
  const step = Math.max(1, Math.floor(paths.length / count));
  return paths.filter((_, index) => index % step === 0).slice(0, count);
}

function templateDocs(): string[] {
  return readdirSync(join(REPO_ROOT, "templates"))
    .map((name) => join("templates", name, "docs"))
    .filter((directory) => {
      try {
        return statSync(join(REPO_ROOT, directory)).isDirectory();
      } catch {
        return false;
      }
    })
    .flatMap((directory) => listFiles(directory, ".md"));
}

const CORPUS = [
  ...everyNth(listFiles("templates/content/changelog", ".md"), 30),
  ...everyNth(listFiles("packages/core/docs/content", ".mdx"), 30),
  ...everyNth(templateDocs(), 25),
].map((path) => ({
  name: relative(REPO_ROOT, path).replaceAll("\\", "/"),
  text: readFileSync(path, "utf8"),
  mdx: path.endsWith(".mdx"),
}));

function sameDocument(a: string, b: string): boolean {
  const left = parseMarkdown(a);
  const right = parseMarkdown(b);
  return (
    canonicalKey(left, collectDefinitions(left)) ===
    canonicalKey(right, collectDefinitions(right))
  );
}

function write(original: string, body: string, mdx: boolean): string {
  const result = spliceMarkdownFile(original, { body }, { mdx });
  return result.ok
    ? result.text
    : `refused (${result.reason}): ${result.message}`;
}

interface WordSpot {
  node: MdNode;
  index: number;
  word: string;
}

function wordSpots(root: MdNode, body: string, mdx: boolean): WordSpot[] {
  const spots: WordSpot[] = [];
  const visit = (node: MdNode, inParagraph: boolean) => {
    if (isLockedNode(node, body, mdx)) return;
    if (node.type === "link" || node.type === "linkReference") return;
    const paragraph = inParagraph || node.type === "paragraph";
    const value = typeof node.value === "string" ? node.value : null;
    if (
      paragraph &&
      node.type === "text" &&
      value !== null &&
      body.slice(startOf(node), endOf(node)) === value
    ) {
      const match = /\b[A-Za-z]{5,}\b/.exec(value);
      if (match) spots.push({ node, index: match.index, word: match[0] });
    }
    node.children?.forEach((child) => visit(child, paragraph));
  };
  visit(root, false);
  return spots;
}

function pickSpots<T>(spots: T[]): T[] {
  if (spots.length < 3) return spots.slice(0, 1);
  return [
    spots[Math.floor(spots.length / 3)],
    spots[Math.floor((spots.length * 2) / 3)],
  ];
}

function lineAt(
  text: string,
  offset: number,
): { line: string; column: number } {
  const start = Math.max(
    text.lastIndexOf("\n", offset - 1) + 1,
    text.lastIndexOf("\r", offset - 1) + 1,
  );
  const ends = [text.indexOf("\n", offset), text.indexOf("\r", offset)].filter(
    (index) => index >= 0,
  );
  const end = ends.length > 0 ? Math.min(...ends) : text.length;
  return { line: text.slice(start, end), column: offset - start };
}

function changedLines(before: string, after: string) {
  const a = before.split(/\r\n|\r|\n/);
  const b = after.split(/\r\n|\r|\n/);
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (
    end < a.length - start &&
    end < b.length - start &&
    a[a.length - 1 - end] === b[b.length - 1 - end]
  ) {
    end++;
  }
  return {
    removed: a.slice(start, a.length - end),
    added: b.slice(start, b.length - end),
  };
}

function expectedChange(text: string, bodyStart: number, spot: WordSpot) {
  const { line, column } = lineAt(
    text,
    bodyStart + startOf(spot.node) + spot.index,
  );
  return {
    removed: [line],
    added: [
      line.slice(0, column) +
        REPLACEMENT +
        line.slice(column + spot.word.length),
    ],
  };
}

describe("the repo's own Markdown and MDX files", () => {
  it("samples enough files to mean something", () => {
    expect(CORPUS.length).toBeGreaterThan(60);
  });

  it("writes every file back byte for byte when nothing changed", () => {
    const failures = CORPUS.filter(
      ({ text, mdx }) =>
        write(text, splitMarkdownFile(text).body, mdx) !== text,
    ).map(({ name }) => name);
    expect(failures).toEqual([]);
  });

  it("writes every file back byte for byte from remark-stringify's formatting", () => {
    const failures = CORPUS.filter(({ text }) => {
      const body = splitMarkdownFile(text).body;
      return sameDocument(body, String(processor.processSync(body)));
    })
      .filter(
        ({ text, mdx }) =>
          write(
            text,
            String(processor.processSync(splitMarkdownFile(text).body)),
            mdx,
          ) !== text,
      )
      .map(({ name }) => name);
    expect(failures).toEqual([]);
  });

  it("changes one line when one word changes in the source", () => {
    const failures: string[] = [];
    for (const { name, text, mdx } of CORPUS) {
      const body = splitMarkdownFile(text).body;
      const bodyStart = text.length - body.length;
      for (const spot of pickSpots(wordSpots(parseMarkdown(body), body, mdx))) {
        const at = startOf(spot.node) + spot.index;
        const edited =
          body.slice(0, at) + REPLACEMENT + body.slice(at + spot.word.length);
        const actual = changedLines(text, write(text, edited, mdx));
        const expected = expectedChange(text, bodyStart, spot);
        if (JSON.stringify(actual) !== JSON.stringify(expected)) {
          failures.push(`${name} (${spot.word}): ${JSON.stringify(actual)}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it("changes one line when one word changes in a reformatted document", () => {
    const failures: string[] = [];
    for (const { name, text, mdx } of CORPUS) {
      const body = splitMarkdownFile(text).body;
      if (!sameDocument(body, String(processor.processSync(body)))) continue;
      const bodyStart = text.length - body.length;
      const tree = processor.parse(body);
      const root = tree as unknown as MdNode;
      for (const spot of pickSpots(wordSpots(root, body, mdx))) {
        const value = String(spot.node.value);
        spot.node.value =
          value.slice(0, spot.index) +
          REPLACEMENT +
          value.slice(spot.index + spot.word.length);
        const actual = changedLines(
          text,
          write(text, processor.stringify(tree), mdx),
        );
        spot.node.value = value;
        const expected = expectedChange(text, bodyStart, spot);
        if (JSON.stringify(actual) !== JSON.stringify(expected)) {
          failures.push(`${name} (${spot.word}): ${JSON.stringify(actual)}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });
});
