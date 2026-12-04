import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  findDrift,
  formatReport,
  formatSlack,
  hasDrift,
  parseGatewayModels,
  parseOpenRouterModels,
  shouldPost,
  type ModelLists,
} from "./model-drift.js";

const NOW = new Date("2026-12-02T12:00:00Z");
const DAY = 24 * 60 * 60;
const recent = NOW.getTime() / 1000 - 5 * DAY;
const old = NOW.getTime() / 1000 - 400 * DAY;

const lists: ModelLists = {
  gateway: ["auto", "gpt-6-2-sol", "gemini-4-neon"],
  builder: ["auto", "gpt-6-2-sol", "gemini-3-1-pro"],
  byok: {
    openai: ["gpt-6.2-sol"],
    anthropic: ["claude-opus-5-5"],
    google: ["gemini-4-neon"],
  },
  openrouter: ["openai/gpt-6.2-sol", "google/gemini-4-neon"],
};

describe("model drift", () => {
  it("compares the Builder engine with the gateway in both directions", () => {
    const report = findDrift(lists, [], {}, NOW);
    assert.deepEqual(report.builderMissing, ["gemini-4-neon"]);
    assert.deepEqual(report.builderExtra, ["gemini-3-1-pro"]);
  });

  it("lists recent frontier models each list lacks, by canonical id", () => {
    const report = findDrift(
      lists,
      [
        { id: "openai/gpt-6.2-sol", createdSeconds: recent },
        { id: "openai/gpt-6.2-astra", createdSeconds: recent },
        { id: "anthropic/claude-fable-5.2", createdSeconds: recent },
        { id: "google/gemini-4-neon", createdSeconds: recent },
      ],
      {},
      NOW,
    );
    assert.deepEqual(
      report.newProviderModels.map((m) => [m.id, m.missingFrom]),
      [
        [
          "anthropic/claude-fable-5.2",
          ["Builder gateway", "Anthropic key", "OpenRouter key"],
        ],
        [
          "openai/gpt-6.2-astra",
          ["Builder gateway", "OpenAI key", "OpenRouter key"],
        ],
      ],
    );
  });

  it("skips old, batch, non-chat, other-vendor and ignored models", () => {
    const report = findDrift(
      { ...lists, builder: lists.gateway },
      [
        { id: "openai/gpt-5.9-sol", createdSeconds: old },
        { id: "openai/gpt-6.2-astra:batch", createdSeconds: recent },
        { id: "google/gemini-4-live", createdSeconds: recent },
        { id: "x-ai/grok-5", createdSeconds: recent },
        { id: "openai/gpt-6.2-astra-pro", createdSeconds: recent },
      ],
      { "gpt-6-2-astra-pro": "not offered" },
      NOW,
    );
    assert.equal(hasDrift(report), false);
    assert.match(formatReport(report), /Every picker offers/);
  });

  it("applies the ignore list to the Builder comparison too", () => {
    const report = findDrift(
      lists,
      [],
      { "gemini-4-neon": "kept off on purpose", "gemini-3-1-pro": "legacy" },
      NOW,
    );
    assert.equal(hasDrift(report), false);
  });

  it("fails loudly on a response shape it does not understand", () => {
    assert.throws(() => parseGatewayModels({}), /no models/);
    assert.throws(
      () => parseOpenRouterModels({ data: [{ id: "openai/gpt-6.2-sol" }] }),
      /without id or created/,
    );
    assert.deepEqual(
      parseGatewayModels({ models: [{ publicId: "gpt-6-2-sol" }] }),
      ["gpt-6-2-sol"],
    );
  });

  it("posts on Mondays while drift lasts, and otherwise only for a new release", () => {
    const withGap = findDrift(lists, [], {}, NOW);
    const monday = new Date("2026-11-30T14:00:00Z");
    assert.equal(shouldPost(withGap, monday), true);
    assert.equal(shouldPost(withGap, NOW), false);

    const released = findDrift(
      { ...lists, builder: lists.gateway },
      [
        {
          id: "openai/gpt-6.3-sol",
          createdSeconds: NOW.getTime() / 1000 - 3600,
        },
      ],
      {},
      NOW,
    );
    assert.equal(shouldPost(released, NOW), true);
    const lastNight = findDrift(
      { ...lists, builder: lists.gateway },
      [
        {
          id: "openai/gpt-6.3-sol",
          createdSeconds: NOW.getTime() / 1000 - 25 * 3600,
        },
      ],
      {},
      NOW,
    );
    assert.equal(lastNight.newProviderModels[0]?.createdOn, "2026-12-01");
    assert.equal(shouldPost(lastNight, NOW), false);
    assert.equal(
      shouldPost(
        findDrift({ ...lists, builder: lists.gateway }, [], {}, NOW),
        monday,
      ),
      false,
    );
    assert.match(
      formatSlack(released, "https://example.test/run"),
      /openai\/gpt-6\.3-sol \(released 2026-12-02\) is missing from: Builder gateway, OpenAI key, OpenRouter key/,
    );
  });
});
