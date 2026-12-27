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
