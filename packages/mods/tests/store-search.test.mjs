import assert from "node:assert/strict";
import { test } from "node:test";

import { createStoreSearch } from "../desktop/store/storeSearch.ts";

const search = createStoreSearch(
  [
    { id: "hex", name: "Hex", text: "Dictate offline" },
    { modFor: "hex", name: "Batch transcription", text: "Save text" },
    { modFor: "figcraft", name: "Pinned Swatches", text: "Pin colors" },
    { modFor: "figcraft", name: "Merge shades", text: "Combine colors" },
    { id: "reader", name: "Reader", text: "Text to speech" },
  ],
  (item) => item,
);

test("color requests can use hex without requiring the dictation app", () => {
  for (const query of [
    "favorite hex colors",
    "pin hex color swatches across projects",
  ]) {
    assert.equal(search(query)[0]?.name, "Pinned Swatches", query);
  }
  for (const query of [
    "combine similar hex colors",
    "a handy tool to combine similar colors",
  ]) {
    assert.equal(search(query)[0]?.name, "Merge shades", query);
  }
  assert.equal(search("Hex")[0]?.id, "hex");
});

test("dictation and reading text aloud are opposite directions", () => {
  assert.equal(search("speech to text")[0]?.id, "hex");
  for (const query of ["text to speech", "text-to-speech"]) {
    assert.deepEqual(
      search(query).map((item) => item.name),
      ["Reader"],
    );
  }
});

test("Meetily's copy tools match the requested meeting task", () => {
  const match = createStoreSearch(
    [
      { id: "meetily", name: "Meetily Community", text: "Audio" },
      { modFor: "meetily", name: "Correct transcript", text: "Fix names" },
      { modFor: "meetily", name: "Label speakers", text: "Select words" },
      { id: "hex", name: "Hex", text: "Offline dictation" },
    ],
    (item) => item,
  );
  assert.equal(match("meeting transcription")[0]?.id, "meetily");
  assert.equal(match("manual speaker labels")[0]?.name, "Label speakers");
  assert.equal(
    match("replace misspelled names")[0]?.name,
    "Correct transcript",
  );
  assert.equal(match("offline dictation")[0]?.id, "hex");
});

test("OpenWhispr and its file tools match distinct searches", () => {
  const match = createStoreSearch(
    [
      { id: "openwhispr", name: "OpenWhispr", text: "Audio" },
      { modFor: "openwhispr", name: "Fix transcript terms", text: "Names" },
      { modFor: "openwhispr", name: "Check captions", text: "Subtitles" },
      { id: "meetily", name: "Meetily Community", text: "Audio" },
    ],
    (item) => item,
  );
  assert.equal(match("open whispr")[0]?.id, "openwhispr");
  assert.equal(
    match("replace repeated names")[0]?.name,
    "Fix transcript terms",
  );
  assert.equal(match("caption reading speed")[0]?.name, "Check captions");
  assert.equal(match("meeting transcription")[0]?.id, "meetily");
});

test("Handy matches dictation tools without claiming unrelated tasks", () => {
  const match = createStoreSearch(
    [
      { id: "handy", name: "Handy", text: "Dictate offline" },
      { modFor: "handy", name: "Spoken formatting", text: "Edit text" },
      { modFor: "handy", name: "Voice snippets", text: "Save phrases" },
      { modFor: "figcraft", name: "Merge shades", text: "Combine colors" },
    ],
    (item) => item,
  );
  assert.equal(match("Handy")[0]?.id, "handy");
  assert.equal(match("new paragraph")[0]?.name, "Spoken formatting");
  assert.equal(match("expand phrases")[0]?.name, "Voice snippets");
  assert.equal(
    match("a handy tool to combine similar colors")[0]?.name,
    "Merge shades",
  );
});

test("an exact app search does not treat Handy as a typo for hand drawn", () => {
  const apps = [
    { id: "excalidraw", name: "Excalidraw", text: "Whiteboard" },
    { id: "handy", name: "Handy", text: "Dictation" },
  ];
  const mods = [
    { modFor: "excalidraw", name: "Draw shapes", text: "Excalidraw" },
    { modFor: "handy", name: "Voice snippets", text: "Handy" },
  ];
  const findApps = createStoreSearch(apps, (item) => item);
  const findMods = createStoreSearch(mods, (item) => item);
  assert.deepEqual(findApps("Handy"), [apps[1]]);
  assert.deepEqual(findMods("HANDY"), [mods[1]]);
  assert.equal(findApps("hand drawn")[0], apps[0]);
  assert.equal(findApps("Hnady")[0], apps[1]);
});
