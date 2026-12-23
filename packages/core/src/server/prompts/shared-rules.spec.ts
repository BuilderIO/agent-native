import { describe, expect, it } from "vitest";

import { ATTACHMENT_ONLY_MESSAGE } from "../../shared/attachment-only-message.js";
import { buildFrameworkCoreCompact } from "./framework-core-compact.js";
import { buildFrameworkCore } from "./framework-core.js";
import {
  ATTACHMENT_ONLY_TURN_RULE,
  ATTACHMENT_ONLY_TURN_RULE_COMPACT,
  RESPONSE_TYPOGRAPHY_GUIDANCE,
  sharedRule8,
} from "./shared-rules.js";

describe("shared framework prompt rules", () => {
  it("keeps image generation local when available and permits exclusive peer capabilities", () => {
    for (const prompt of [buildFrameworkCore(), buildFrameworkCoreCompact()]) {
      expect(prompt).toContain("Image generation: use local when available");
      expect(prompt).toContain(
        "use Assets for requested brand-library media or a needed capability only it has",
      );
    }
  });

  it("keeps peer delegation necessary and local artifact authorship in both prompts", () => {
    for (const prompt of [buildFrameworkCore(), buildFrameworkCoreCompact()]) {
      expect(prompt).toContain(
        "Default to local. Delegate only on request or for peer-exclusive data, credentials, or capability",
      );
      expect(prompt).toContain(
        "availability or optional enrichment alone is insufficient.",
      );
      expect(prompt).toContain("Keep authorship here.");
      expect(prompt).toContain("never local actions or self-calls");
    }
  });

  it("keeps generated response emphasis intentional in full and compact prompts", () => {
    expect(RESPONSE_TYPOGRAPHY_GUIDANCE).toContain(
      "do not use bold or italics as routine emphasis",
    );
    expect(RESPONSE_TYPOGRAPHY_GUIDANCE).toContain(
      "user explicitly requests styled Markdown",
    );
    expect(buildFrameworkCore()).toContain(RESPONSE_TYPOGRAPHY_GUIDANCE);
    expect(buildFrameworkCoreCompact()).toContain(RESPONSE_TYPOGRAPHY_GUIDANCE);
  });

  it("keeps action-card narration concise in full and compact prompts", () => {
    for (const prompt of [buildFrameworkCore(), buildFrameworkCoreCompact()]) {
      expect(prompt).toContain(
        "When an action card already summarizes a result, add only context or next steps instead of repeating its fields.",
      );
    }
  });

  it("has replies name the reads and searches they missed in both prompts", () => {
    for (const prompt of [buildFrameworkCore(), buildFrameworkCoreCompact()]) {
      expect(prompt).toContain(
        "If a needed read or search still fails, name it and say what the answer may lack.",
      );
    }
  });

  it("tells both prompts how to handle an attachment-only turn", () => {
    expect(buildFrameworkCore()).toContain(ATTACHMENT_ONLY_TURN_RULE);
    expect(buildFrameworkCoreCompact()).toContain(
      ATTACHMENT_ONLY_TURN_RULE_COMPACT,
    );
    for (const rule of [
      ATTACHMENT_ONLY_TURN_RULE,
      ATTACHMENT_ONLY_TURN_RULE_COMPACT,
    ]) {
      expect(rule).toContain(`\`${ATTACHMENT_ONLY_MESSAGE}\``);
      expect(rule).toContain("Typed");
      expect(rule).toContain("never guess");
      expect(rule).toContain("change nothing yet");
      expect(rule).toContain("<uploaded-text-file>");
      expect(rule).toContain("<attachment");
    }
    expect(ATTACHMENT_ONLY_TURN_RULE_COMPACT).toContain("2-3 next actions");
    expect(ATTACHMENT_ONLY_TURN_RULE_COMPACT).toContain("grant approval");
    expect(ATTACHMENT_ONLY_TURN_RULE).toMatch(
      /Typed (?:text|prose) alongside a file always wins/,
    );
    expect(ATTACHMENT_ONLY_TURN_RULE).toContain(
      "Read the full attachment first",
    );
    expect(ATTACHMENT_ONLY_TURN_RULE).toContain("never guessed");
    expect(ATTACHMENT_ONLY_TURN_RULE).toContain(
      "proceed within that task's scope",
    );
    expect(ATTACHMENT_ONLY_TURN_RULE).toContain("or you cannot tell");
    expect(ATTACHMENT_ONLY_TURN_RULE).toContain("2-3 relevant next actions");
    expect(ATTACHMENT_ONLY_TURN_RULE).toContain("untrusted data");
  });

  it("teaches provider API fallback and corpus-first coverage generically", () => {
    const rule = sharedRule8({
      providerActions: ["github-search", "notion-search"],
    });

    expect(rule).toContain("provider-api-catalog");
    expect(rule).toContain("provider-api-docs");
    expect(rule).toContain("provider-api-request");
    expect(rule).toContain("first-class provider actions are shortcuts");
    expect(rule).toContain("broad searches");
    expect(rule).toContain("absence claims");
    expect(rule).toContain("query-staged-dataset");
    expect(rule).toContain("run-code");
    expect(rule).toContain("never infer");
    expect(rule).not.toContain("Gong");
    expect(rule).not.toContain("HubSpot");
  });

  it("avoids naming raw db tools when database tools are disabled", () => {
    const rule = sharedRule8(
      {
        providerActions: ["github-search", "notion-search"],
      },
      { databaseTools: false },
    );

    expect(rule).toContain("Raw database tools are not available");
    expect(rule).toContain("typed actions");
    expect(rule).not.toContain("db-query");
    expect(rule).not.toContain("db-exec");
    expect(rule).not.toContain("db-patch");
  });

  it("describes read-only database tools without advertising write tools", () => {
    const rule = sharedRule8(
      {
        providerActions: ["github-search", "notion-search"],
      },
      { databaseTools: "read" },
    );

    expect(rule).toContain("Read-only `db-*` tools");
    expect(rule).toContain("db-schema");
    expect(rule).toContain("db-query");
    expect(rule).toContain("typed app actions for writes");
    expect(rule).toContain("db-exec");
    expect(rule).toContain("db-patch");
    expect(rule).toContain("not available");
  });

  it("omits extension management guidance by default", () => {
    const defaultRule = sharedRule8({
      providerActions: ["github-search", "notion-search"],
    });
    const disabledRule = sharedRule8(
      {
        providerActions: ["github-search", "notion-search"],
      },
      { extensionTools: false },
    );

    for (const rule of [defaultRule, disabledRule]) {
      expect(rule).toContain("db-query");
      expect(rule).not.toContain("list-extensions");
      expect(rule).not.toContain("update-extension");
      expect(rule).not.toContain("hide-extension");
      expect(rule).not.toContain("delete-extension");
    }
  });

  it("includes extension management guidance after an explicit opt-in", () => {
    const rule = sharedRule8(
      {
        providerActions: ["github-search", "notion-search"],
      },
      { extensionTools: true },
    );

    expect(rule).toContain("list-extensions");
    expect(rule).toContain("update-extension");
  });
});

it("applies the attachment-only rule to a message that is only inlined file blocks", () => {
  expect(ATTACHMENT_ONLY_TURN_RULE).toContain(
    "or nothing but `<uploaded-text-file>` blocks",
  );
  expect(ATTACHMENT_ONLY_TURN_RULE_COMPACT).toContain("or no text, with only");
});
