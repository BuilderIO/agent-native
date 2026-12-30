import * as NodeAssert from "node:assert/strict";
import * as NodeTest from "node:test";

import { MAX_NATIVE_TEXT_CHARS } from "../src/shared/identity.ts";
import {
  buildOrganizeTabsClipboardPrompt,
  buildOrganizeTabsNativePayload,
  buildSelectionQuestionPayload,
  buildWorkspaceSummaryPayload,
  normalizeHttpUrl,
  parseAndValidateTabOrganizationReply,
  validateNativeTextPayload,
} from "../src/shared/privacy.ts";

void NodeTest.describe("privacy and payload validation", () => {
  void NodeTest.it(
    "normalizes http/https URLs and rejects unsafe schemes",
    () => {
      NodeAssert.equal(
        normalizeHttpUrl("https://example.com/docs#section"),
        "https://example.com/docs",
      );
      NodeAssert.equal(
        normalizeHttpUrl("http://localhost:3000/a?x=1#top"),
        "http://localhost:3000/a?x=1",
      );
      NodeAssert.equal(normalizeHttpUrl("javascript:alert(1)"), null);
      NodeAssert.equal(normalizeHttpUrl("chrome://extensions"), null);
      NodeAssert.equal(normalizeHttpUrl("about:debugging"), null);
      NodeAssert.equal(normalizeHttpUrl("file:///etc/passwd"), null);
    },
  );

  void NodeTest.it(
    "omits page title, URL, and prior replies unless explicitly opted in",
    () => {
      const payload = buildSelectionQuestionPayload({
        question: "Summarize this argument",
        quote: "Minimal permissions reduce blast radius.",
        includePageContext: false,
        pageTitle: "Secret Internal Doc",
        pageUrl: "https://internal.example.com/secret",
        threadContext: [{ role: "note", text: "Private prior thread note" }],
      });
      NodeAssert.match(payload, /^@Claude Summarize this argument/m);
      NodeAssert.ok(
        payload.includes("Minimal permissions reduce blast radius."),
      );
      NodeAssert.ok(!payload.includes("Secret Internal Doc"));
      NodeAssert.ok(!payload.includes("internal.example.com"));
      NodeAssert.ok(!payload.includes("Private prior thread note"));

      const withThread = buildSelectionQuestionPayload({
        question: "Summarize this argument",
        quote: "Minimal permissions reduce blast radius.",
        includePageContext: false,
        includeThreadContext: true,
        threadContext: [
          { role: "note", text: "Explicitly included thread note" },
        ],
      });
      NodeAssert.ok(withThread.includes("Explicitly included thread note"));
    },
  );

  void NodeTest.it(
    "returns empty payload when both quote and question are empty",
    () => {
      const empty = buildSelectionQuestionPayload({
        question: "   ",
        quote: "\n\t",
        includePageContext: true,
        includeThreadContext: true,
        pageTitle: "Ignored Title",
        pageUrl: "https://example.com/ignored",
        workspaceName: "General Research",
        threadContext: [{ role: "note", text: "Ignored note" }],
      });
      NodeAssert.equal(empty, "");
    },
  );

  void NodeTest.it(
    "enforces exact 8,000-character limit and empty status text",
    () => {
      NodeAssert.deepEqual(validateNativeTextPayload("", "status"), {
        ok: true,
      });
      NodeAssert.equal(
        validateNativeTextPayload("leaked page", "status").ok,
        false,
      );

      NodeAssert.equal(validateNativeTextPayload("", "selection").ok, false);
      NodeAssert.equal(
        validateNativeTextPayload(
          "a".repeat(MAX_NATIVE_TEXT_CHARS),
          "selection",
        ).ok,
        true,
      );
      NodeAssert.equal(
        validateNativeTextPayload(
          "a".repeat(MAX_NATIVE_TEXT_CHARS + 1),
          "selection",
        ).ok,
        false,
      );
      NodeAssert.equal(
        validateNativeTextPayload(
          "a".repeat(MAX_NATIVE_TEXT_CHARS + 1),
          "summary",
        ).ok,
        false,
      );
    },
  );

  void NodeTest.it(
    "serializes ONLY [{key, title}] for organize requests without leaking URLs or tabIds",
    () => {
      const noisyInput = [
        {
          key: "t1",
          title: "MDN WebExtensions",
          url: "https://developer.mozilla.org",
          tabId: 42,
        },
        {
          key: "t2",
          title: "Brave Side Panel Docs",
          url: "https://brave.com/secret",
          tabId: 99,
        },
      ] as unknown as { key: string; title: string }[];

      const built = buildOrganizeTabsNativePayload(noisyInput);
      NodeAssert.equal(built.ok, true);

      const parsed = JSON.parse(built.text) as Record<string, unknown>[];
      NodeAssert.deepEqual(parsed, [
        { key: "t1", title: "MDN WebExtensions" },
        { key: "t2", title: "Brave Side Panel Docs" },
      ]);
      NodeAssert.ok(!built.text.includes("mozilla.org"));
      NodeAssert.ok(!built.text.includes("brave.com"));
      NodeAssert.ok(!built.text.includes("tabId"));
    },
  );

  void NodeTest.it(
    "builds clipboard prompt embedding the exact [{key, title}] JSON",
    () => {
      const res = buildOrganizeTabsClipboardPrompt([
        { key: "t1", title: "Alpha" },
        { key: "t2", title: "Beta" },
      ]);
      NodeAssert.equal(res.ok, true);
      NodeAssert.ok(
        res.prompt.includes(
          '[{"key":"t1","title":"Alpha"},{"key":"t2","title":"Beta"}]',
        ),
      );
    },
  );

  void NodeTest.it(
    "validates subset allowlist and rejects unknown or duplicate keys in organize replies",
    () => {
      const allowed = ["t1", "t2", "t3"];

      const okRes = parseAndValidateTabOrganizationReply(
        JSON.stringify([{ name: "Specs", keys: ["t1", "t3"] }]),
        allowed,
      );
      NodeAssert.equal(okRes.ok, true);
      NodeAssert.equal(okRes.plan.groups.length, 1);
      NodeAssert.deepEqual(okRes.plan.groups[0]?.keys, ["t1", "t3"]);
      NodeAssert.deepEqual(okRes.plan.ungroupedKeys, ["t2"]);

      const unknownRes = parseAndValidateTabOrganizationReply(
        JSON.stringify([{ name: "Specs", keys: ["t1", "t999"] }]),
        allowed,
      );
      NodeAssert.equal(unknownRes.ok, false);

      const dupRes = parseAndValidateTabOrganizationReply(
        JSON.stringify([
          { name: "Group A", keys: ["t1", "t2"] },
          { name: "Group B", keys: ["t2", "t3"] },
        ]),
        allowed,
      );
      NodeAssert.equal(dupRes.ok, false);

      const proseRes = parseAndValidateTabOrganizationReply(
        'Here are your groups:\n```json\n[{"name":"A","keys":["t1"]}]\n```',
        allowed,
      );
      NodeAssert.equal(proseRes.ok, false);
    },
  );

  void NodeTest.it("assembles opt-in workspace summary payload cleanly", () => {
    const payload = buildWorkspaceSummaryPayload({
      workspaceName: "Browser Architecture",
      focusPrompt: "Compare MV3 sidebar support",
      items: [
        {
          id: "i1",
          kind: "annotation",
          title: "Zen Sidebar Notes",
          quote: "sidebar_action uses default_panel",
          text: "Works alongside popup fallback",
          url: "https://example.com/zen",
        },
      ],
    });
    NodeAssert.ok(payload.includes('workspace "Browser Architecture"'));
    NodeAssert.ok(payload.includes("Compare MV3 sidebar support"));
    NodeAssert.ok(payload.includes("sidebar_action uses default_panel"));
  });
});
