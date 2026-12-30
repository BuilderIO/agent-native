import assert from "node:assert/strict";
import { test } from "node:test";

import {
  applyChange,
  FORMAT,
  MAX_HANDY_JSON_BYTES,
  previewChange,
  readHandyExport,
  SNIPPETS,
} from "../desktop/handyTranscript.ts";

const exported = {
  model: "small",
  audio_secs: 5,
  load_ms: 20,
  transcribe_ms: [500],
  text: "One.\r\nTwo.",
};

test("Handy reads a bounded single-file transcript with textarea line endings", () => {
  assert.equal(readHandyExport(JSON.stringify(exported)), "One.\nTwo.");
  for (const raw of [
    "{",
    JSON.stringify({ ...exported, audio_secs: "5" }),
    JSON.stringify({ ...exported, load_ms: null }),
    JSON.stringify([exported]),
    JSON.stringify({ text: "Unrelated JSON" }),
    JSON.stringify({ ...exported, transcribe_ms: [] }),
    JSON.stringify({
      ...exported,
      text: "文".repeat(MAX_HANDY_JSON_BYTES / 2),
    }),
  ])
    assert.equal(readHandyExport(raw), null);
});

test("a selection cannot turn part of a Handy sentence into a command", () => {
  const text = "We discussed a new paragraph.";
  assert.equal(
    previewChange(text, text.indexOf("new"), text.length, FORMAT, []),
    null,
  );
  const clipped = "One. New line. Two.";
  assert.equal(previewChange(clipped, 5, 14, "unknown", []), null);
  assert.equal(previewChange(clipped, 5, 13, FORMAT, []), null);
  const change = previewChange(clipped, 5, 14, FORMAT, []);
  assert.ok(change);
  assert.equal(applyChange(clipped, change), "One. \n Two.");
});

test("Handy applies consecutive breaks without touching adjacent words", () => {
  const text = "Intro. One. New line. New paragraph. Two. Outro.";
  const change = previewChange(
    text,
    text.indexOf("One"),
    text.indexOf(" Outro"),
    FORMAT,
    [],
  );
  assert.ok(change);
  assert.equal(applyChange(text, change), "Intro. One.\n\n\nTwo. Outro.");
  assert.equal(applyChange("Other " + text, change), null);
});

test("Handy expands one unambiguous phrase literally within the selection", () => {
  const text = "✉️ Sign off.";
  const start = text.indexOf("Sign");
  const snippet = { phrase: "sign off", value: "Thanks,\nMaya" };
  const change = previewChange(text, start, text.length, SNIPPETS, [snippet]);
  assert.ok(change);
  assert.equal(applyChange(text, change), "✉️ Thanks,\nMaya");
  assert.equal(
    previewChange(text, start, text.length, SNIPPETS, [snippet, snippet]),
    null,
  );
});
