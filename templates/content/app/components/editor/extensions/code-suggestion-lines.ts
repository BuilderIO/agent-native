import { lineDiff, type BuilderBodyDiffLine } from "@shared/builder-body-diff";

export interface CodeSuggestionPiece {
  from: number;
  to: number;
  text: string;
}

export interface CodeSuggestionRemovedLine {
  from: number;
  to: number;
  changed?: { from: number; to: number };
}

export interface CodeSuggestionAddedLines {
  at: number;
  lines: BuilderBodyDiffLine[];
}

export interface CodeSuggestionLines {
  from: number;
  to: number;
  removed: CodeSuggestionRemovedLine[];
  added: CodeSuggestionAddedLines[];
}

function lineStart(text: string, offset: number) {
  return offset === 0 ? 0 : text.lastIndexOf("\n", offset - 1) + 1;
}

function lineEnd(text: string, offset: number) {
  const end = text.indexOf("\n", offset);
  return end < 0 ? text.length : end;
}

function swapsOneNamePerLine(
  text: string,
  pieces: readonly CodeSuggestionPiece[],
) {
  const lines = new Set(pieces.map((piece) => lineStart(text, piece.from)));
  return (
    lines.size === pieces.length &&
    pieces.every(
      (piece) =>
        !/\s/.test(text.slice(piece.from, piece.to)) && !/\s/.test(piece.text),
    )
  );
}

type SpannedLine = BuilderBodyDiffLine & {
  changedFrom: number;
  changedTo: number;
};

const hasSpan = (line: BuilderBodyDiffLine): line is SpannedLine =>
  line.changedFrom !== undefined && line.changedTo !== undefined;

export function codeSuggestionLines(
  text: string,
  pieces: readonly CodeSuggestionPiece[],
): CodeSuggestionLines | null {
  if (pieces.length === 0) return null;
  let reach = 0;
  for (const piece of pieces) {
    if (piece.from < reach || piece.to < piece.from || piece.to > text.length)
      return null;
    reach = piece.to;
  }
  if (swapsOneNamePerLine(text, pieces)) return null;

  const start = lineStart(text, Math.min(...pieces.map(({ from }) => from)));
  const end = lineEnd(text, reach);
  const before = text.slice(start, end);
  const after = pieces.reduceRight(
    (changed, piece) =>
      changed.slice(0, piece.from - start) +
      piece.text +
      changed.slice(piece.to - start),
    before,
  );
  if (after === before) return null;

  const removed: CodeSuggestionRemovedLine[] = [];
  const added: CodeSuggestionAddedLines[] = [];
  let offset = start;
  let run: BuilderBodyDiffLine[] = [];
  const endRun = () => {
    const removedLines = run.filter((line) => line.kind === "removed");
    const addedLines = run.filter((line) => line.kind === "added");
    const partners = new Map<BuilderBodyDiffLine, BuilderBodyDiffLine>();
    const pairs = addedLines.filter(hasSpan).values();
    for (const line of removedLines.filter(hasSpan)) {
      const partner = pairs.next();
      if (partner.done) break;
      partners.set(line, partner.value);
      partners.set(partner.value, line);
    }
    const keepsMost = (line: BuilderBodyDiffLine): line is SpannedLine => {
      const partner = partners.get(line);
      return (
        hasSpan(line) &&
        partner !== undefined &&
        (line.text.length - (line.changedTo - line.changedFrom)) * 3 >=
          Math.max(line.text.length, partner.text.length)
      );
    };
    for (const line of removedLines) {
      const to = offset + line.text.length;
      removed.push(
        keepsMost(line)
          ? {
              from: offset,
              to,
              changed: {
                from: offset + line.changedFrom,
                to: offset + line.changedTo,
              },
            }
          : { from: offset, to },
      );
      offset = to + 1;
    }
    if (addedLines.length > 0)
      added.push({
        at: Math.min(offset, text.length),
        lines: addedLines.map((line) =>
          keepsMost(line) ? line : { kind: line.kind, text: line.text },
        ),
      });
    run = [];
  };
  for (const line of lineDiff(before, after)) {
    if (line.kind !== "same") {
      run.push(line);
      continue;
    }
    endRun();
    offset += line.text.length + 1;
  }
  endRun();
  return { from: start, to: end, removed, added };
}
