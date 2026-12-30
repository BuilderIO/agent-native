// @vitest-environment happy-dom
import { expect, it } from "vitest";

import { chapterTimestamps } from "./chapter-list";
import { selectedPassage } from "./transcript-loop";

it("uses edited whole seconds and keeps the first title at a timestamp", () => {
  const row = (editedMs: number, title: string) => ({
    editedMs,
    chapter: { startMs: editedMs + 60000, title },
  });
  expect(chapterTimestamps([row(14500, "Demo")], "Intro")).toBe(
    "0:00 Intro\n0:14 Demo",
  );
  expect(
    chapterTimestamps(
      [
        row(300, "Intro"),
        row(850, "Duplicate"),
        row(61999, "Live\ndemo"),
        row(3600000, "Q&A"),
      ],
      "Introduction",
    ),
  ).toBe("0:00 Intro\n1:01 Live demo\n1:00:00 Q&A");
});

it("recovers source timings inside merged rows and across paragraph breaks", () => {
  const root = document.createElement("div");
  root.innerHTML =
    '<span data-passage-start="0">One two</span><span data-passage-start="4000">three four</span>';
  document.body.append(root);
  try {
    const range = document.createRange();
    const first = root.firstElementChild?.firstChild;
    const last = root.lastElementChild?.firstChild;
    if (!first || !last) throw new Error("Missing transcript text");
    range.setStart(first, 4);
    range.setEnd(last, 5);
    const segments = ["One", "two", "three", "four"].map((text, i) => ({
      text,
      startMs: i * 2000,
      endMs: i * 2000 + 900,
    }));
    expect(selectedPassage(root, segments, range)).toEqual({
      startMs: 2000,
      endMs: 4900,
    });
    range.collapse(true);
    expect(selectedPassage(root, segments, range)).toBeNull();
  } finally {
    root.remove();
  }
});
