import {
  initProseMirrorDoc,
  updateYFragment,
  yXmlFragmentToProseMirrorRootNode,
} from "@tiptap/y-tiptap";
import { describe, expect, it, vi } from "vitest";
import * as Y from "yjs";

import { commentAnchorTextOf } from "../../shared/comment-reanchor.js";
import { createContentEditorStructuralSchema } from "../../shared/content-editor-structural-schema.js";
import { LIVE_BODY_FIELD } from "../../shared/live-body.js";
import { canonicalizeNfm, nfmToDoc } from "../../shared/nfm.js";
import { APPLY_SUGGESTION_EDIT } from "./apply-suggestion-edit.js";
import {
  compareConcurrentProse,
  compareInlineEdits,
  compareRewriteDeletions,
  compareSplitDestinations,
  comparePatchVsMain,
  docMarkdown,
  hasLoneSurrogate,
  leafTextNodes,
  must,
  paragraphText,
  runComparativePatchVsMain,
  runGeneratedLiveCopyChains,
  runTask,
  spliceParagraph,
} from "./patch-y-fragment.generated-chains.js";
import {
  patchYFragment,
  patchScratchFragment,
  applyLiveEditPlan,
} from "./patch-y-fragment.js";

const schema = createContentEditorStructuralSchema();

describe("patchYFragment and live-copy granular edits", () => {
  it.each(["paragraph", "code"] as const)(
    "bounds comparison across 18 long %s blocks, including the work before the last block",
    (kind) => {
      const doc = new Y.Doc();
      try {
        const body = (word: string) =>
          Array.from({ length: 18 }, (_, i) => {
            const text = i + " " + word.repeat(4890);
            return kind === "code" ? "```\n" + text + "\n```" : text;
          }).join("\n\n");
        const frag = doc.getXmlFragment(LIVE_BODY_FIELD);
        const initial = schema.nodeFromJSON(nfmToDoc(body("a")));
        const target = schema.nodeFromJSON(nfmToDoc(body("b")));
        expect(initial.childCount).toBe(18);
        expect(initial.firstChild?.type.name).toBe(
          kind === "code" ? "codeBlock" : "paragraph",
        );
        updateYFragment(
          doc,
          frag,
          initial,
          initProseMirrorDoc(frag, schema).meta,
        );
        const result = patchYFragment(doc, target);
        expect(result.standard).toBe(true);
        expect(
          yXmlFragmentToProseMirrorRootNode(frag, schema).toJSON(),
        ).toEqual(target.toJSON());
      } finally {
        doc.destroy();
      }
    },
  );

  it.each([
    ["en", false],
    ["zh", false],
    ["en", true],
    ["zh", true],
  ] as const)(
    "checks every insertion, deletion and retype in %s prose (split %s)",
    (language, split) => {
      const result = compareConcurrentProse(language, split);
      expect(result.cases).toBeGreaterThan(100);
      expect(result.quietMismatch).toBe(0);
      expect(result.patch.damaged).toBe(0);
      expect(result.patch.lost).toBe(0);
      expect(result.worse).toEqual({
        damaged: 0,
        lost: 0,
        doubled: 0,
        wrongBlock: 0,
        ignoredDelete: 0,
      });
    },
  );

  it("does not transfer deletion of a character into an unrelated Chinese word", () => {
    const result = comparePatchVsMain({
      initial: "小猫和小狗一起回家了。",
      target: "明天大家去公园散步。",
      peerEdit: (doc) => spliceParagraph(doc, 0, 8, 9, ""),
    });
    expect(result.patchMd).toBe("明天大家去公园散步。");
  });

  const originalSentence = "We should ship the new editor next week.";
  const newSentence = "The team plans to release a faster editor in January.";

  it("never reuses letters of a deleted old word inside new words", () => {
    const { patchMd } = comparePatchVsMain({
      initial: originalSentence,
      target: newSentence,
      peerEdit: (doc) => spliceParagraph(doc, 0, 3, 9, ""),
    });
    expect(patchMd).toBe(newSentence);
  });

  it("keeps typing inside an old word out of the replacement word", () => {
    const { patchMd } = comparePatchVsMain({
      initial: originalSentence,
      target: newSentence,
      peerEdit: (doc) => spliceParagraph(doc, 0, 12, 12, " TYPED"),
    });
    expect(patchMd.split(" TYPED")).toHaveLength(2);
    expect(patchMd.replace(" TYPED", "")).toBe(newSentence);
    expect(patchMd).not.toMatch(/\p{L} TYPED\p{L}/u);
  });

  it.each([
    ["the cat and the dog ran home", "the cat", "and the dog ran home", 7],
    ["# Alpha beta gamma delta", "# Alpha", "# beta gamma delta", 5],
    ["# Alpha beta gamma delta", "# Alpha", "beta gamma delta", 5],
    [
      "> the cat and the dog ran home",
      "> the cat",
      "> and the dog ran home",
      7,
    ],
    [
      "- the cat and the dog ran home",
      "- the cat",
      "- and the dog ran home",
      7,
    ],
    [
      "Hello, world! 你好世界，今天天气很好。",
      "Hello, world!",
      "你好世界，今天天气很好。",
      13,
    ],
    [
      "- Hello, world! 你好世界，今天天气很好。",
      "- Hello, world!",
      "- 你好世界，今天天气很好。",
      13,
    ],
    ["Hello, world! 東京へ行こう。", "Hello, world!", "東京へ行こう。", 13],
    ["猫和猫一起回家", "猫", "和猫一起回家", 1],
  ] as const)(
    "keeps a split at the typed boundary in %s",
    (initial, left, right, offset) => {
      const { patchMd } = comparePatchVsMain({
        initial,
        target: left + "\n" + right,
        peerEdit: (doc) => {
          const vector = Y.encodeStateVector(doc);
          must(leafTextNodes(doc)[0], "first text").insert(offset, " TYPED");
          return Y.encodeStateAsUpdate(doc, vector);
        },
      });
      expect(patchMd).toBe(left + " TYPED\n" + right);
    },
  );

  it.each([
    [
      "Hello, world! 你好世界，今天天气很好。",
      "Hello, world!<br>你好世界，今天天气很好。",
      7,
      13,
      "",
      "Hello, <br>你好世界，今天天气很好。",
    ],
    [
      "ship house stone river blue small",
      "ship house<br>stone river blue small",
      5,
      10,
      "house",
      "ship house<br>stone river blue small",
    ],
    [
      "Ask Dana about the next release today.",
      'Ask <mention-user url="user://dana@example.com">Dana</mention-user> about the next release today.',
      0,
      0,
      "Please ",
      'Please Ask <mention-user url="user://dana@example.com">Dana</mention-user> about the next release today.',
    ],
  ] as const)(
    "leaves inline content to the standard writer in %s",
    (initial, target, start, end, insert, expected) => {
      const { mainMd, patchMd } = comparePatchVsMain({
        initial,
        target,
        peerEdit: (doc) => spliceParagraph(doc, 0, start, end, insert),
      });
      expect(mainMd).toBe(expected);
      expect(patchMd).toBe(expected);
    },
  );

  it("matches standard edits around line breaks, mentions and inline equations", () => {
    expect(compareInlineEdits(9_401_001, 20)).toEqual({
      runs: 240,
      different: 0,
    });
  });

  it("keeps the requested rewrite intact through a multiword delete, including spaces", () => {
    const { patch } = comparePatchVsMain({
      initial: originalSentence,
      target: newSentence,
      peerEdit: (doc) => spliceParagraph(doc, 0, 3, 22, ""),
    });
    expect(patch).toEqual([newSentence]);
    const chinese = comparePatchVsMain({
      initial: "今天的会议要讨论明天的计划。",
      target: "明天的发布会需要大家参加。",
      peerEdit: (doc) => spliceParagraph(doc, 0, 0, 2, ""),
    });
    expect(chinese.patch).toEqual(["明天的发布会需要大家参加。"]);
  });

  it("checks the exact destination of each split edit, including individual list items", () => {
    const result = compareSplitDestinations(84_007_101, 12);
    for (const sample of Object.values(result)) {
      expect(sample.runs).toBe(36);
      expect(sample.wrong).toBe(0);
    }
  });

  it("does not damage reused phrases when one to four words are deleted", () => {
    for (const group of Object.values(compareRewriteDeletions(82_026_001, 2))) {
      expect(group.cases).toBeGreaterThan(0);
      expect(group.patch).toBe(0);
      expect(group.worse).toBe(0);
    }
  });

  it.each(["", "world!"])(
    "keeps a delete or retype in the English half of a mixed split (%s)",
    (replacement) => {
      const { patch } = comparePatchVsMain({
        initial: "Hello, world! 你好世界，今天天气很好。",
        target: "Hello, world!\n你好世界，今天天气很好。",
        peerEdit: (doc) => spliceParagraph(doc, 0, 7, 13, replacement),
      });
      expect(patch).toEqual([
        "Hello, " + replacement,
        "你好世界，今天天气很好。",
      ]);
    },
  );

  it("uses the standard split when an intervening paragraph also shares words", () => {
    const { patch, main } = comparePatchVsMain({
      initial: "ship house stone river blue small",
      target: "ship house\nship cloud stone\nstone river blue small",
      peerEdit: (doc) => spliceParagraph(doc, 0, 4, 4, " TYPED"),
    });
    expect(patch).toEqual([
      "ship TYPED house",
      "ship cloud stone",
      "stone river blue small",
    ]);
    expect(patch).toEqual(main);
  });

  it.each([
    [18_000, 68, false],
    [1, 3_500_000, true],
    [199, 19_000, false],
  ] as const)(
    "checks the input size before aligning %i blocks of %i characters",
    (count, size, code) => {
      const make = (changed: boolean) =>
        schema.node(
          "doc",
          null,
          Array.from({ length: count }, (_, i) =>
            schema.node(
              code ? "codeBlock" : "paragraph",
              null,
              schema.text(
                (count === 199 || !changed ? "x" : "y").repeat(size) +
                  (code ? "汉" : "") +
                  i +
                  (changed ? "Z" : "A"),
              ),
            ),
          ),
        );
      const doc = new Y.Doc();
      try {
        const fragment = doc.getXmlFragment(LIVE_BODY_FIELD);
        const before = make(false);
        const after = make(true);
        updateYFragment(
          doc,
          fragment,
          before,
          initProseMirrorDoc(fragment, schema).meta,
        );
        // A late fallback also reports standard. Check that the matcher never
        // materialized the target Yjs tree before deciding to skip the work.
        const fragments = vi.spyOn(Y.Doc.prototype, "getXmlFragment");
        try {
          expect(patchYFragment(doc, after).standard).toBe(true);
          expect(fragments).not.toHaveBeenCalledWith("target");
        } finally {
          fragments.mockRestore();
        }

        expect(
          yXmlFragmentToProseMirrorRootNode(fragment, schema).eq(after),
        ).toBe(true);
      } finally {
        doc.destroy();
      }
    },
  );

  it("compares structural edits and the trade-off when both neighbours disappear", () => {
    const typeAtEndOfBlock1 = (peer: Y.Doc) => {
      const p1 = paragraphText(peer, 1);
      return spliceParagraph(peer, 1, p1.length, p1.length, " PERSON");
    };

    // 1. Edits paragraph 2 and adds one after it.
    const r1 = comparePatchVsMain({
      initial:
        "First paragraph.\n\nSecond paragraph old text.\n\nThird paragraph.",
      target:
        "First paragraph.\n\nSecond paragraph new text.\n\nBrand new fourth paragraph.\n\nThird paragraph.",
      peerEdit: typeAtEndOfBlock1,
    });
    expect(r1.main[1]).toContain("PERSON");
    expect(r1.patch[1]).toBe("Second paragraph new text. PERSON");

    // 2. Edits paragraph 2 and removes the next one.
    const r2 = comparePatchVsMain({
      initial:
        "First paragraph.\n\nSecond paragraph old text.\n\nThird paragraph to remove.",
      target: "First paragraph.\n\nSecond paragraph new text.",
      peerEdit: typeAtEndOfBlock1,
    });
    expect(r2.main[1]).toContain("PERSON");
    expect(r2.patch[1]).toBe("Second paragraph new text. PERSON");

    // 3. Splits a paragraph in two.
    const r3 = comparePatchVsMain({
      initial: "First paragraph.\n\nAlpha beta gamma delta.",
      target: "First paragraph.\n\nAlpha beta.\n\nGamma delta.",
      peerEdit: typeAtEndOfBlock1,
    });
    expect(r3.mainMd).toContain("PERSON");
    expect(r3.patchMd).toContain("PERSON");

    // 4. Edits two paragraphs and adds one.
    const r4 = comparePatchVsMain({
      initial: "First old line.\n\nSecond old line.",
      target: "First new line.\n\nSecond new line.\n\nThird added line.",
      peerEdit: typeAtEndOfBlock1,
    });
    expect(r4.main[1]).toContain("PERSON");
    expect(r4.patch[1]).toBe("Second new line. PERSON");

    // 5. Adds one before paragraph 2 and edits paragraph 2:
    // main drops PERSON into the newly added paragraph; patch keeps PERSON in
    // the edited paragraph 2 where the person actually typed it!
    const r5 = comparePatchVsMain({
      initial: "First paragraph.\n\nSecond paragraph old text.",
      target:
        "First paragraph.\n\nInserted before paragraph.\n\nSecond paragraph new text.",
      peerEdit: typeAtEndOfBlock1,
    });
    expect(r5.main[1]).toContain("PERSON");
    expect(r5.patch[1]).toBe("Inserted before paragraph.");
    expect(r5.patch[2]).toBe("Second paragraph new text. PERSON");

    // 6. Removes blocks on BOTH sides of a kept block ([A, B, C] -> [B]):
    const removeBothSides = {
      initial: "Block A.\n\nBlock B text.\n\nBlock C.",
      target: "Block B text.",
      peerEdit: typeAtEndOfBlock1,
    };
    const r6 = comparePatchVsMain({ ...removeBothSides, matcherOnly: true });
    expect(r6.patch).toEqual(["Block B text. PERSON"]);

    // The standard plan preserves A instead of B. Choosing the whole plan
    // sacrifices this gain when the peer update has not arrived yet.
    const selected = comparePatchVsMain(removeBothSides);
    expect(selected.main).toEqual(["Block B text."]);
    expect(selected.patch).toEqual(selected.main);

    // 7. Adds blocks on BOTH sides of an edited block ([A, B, C] -> [New1, B', New2]):
    const r7 = comparePatchVsMain({
      initial: "Block A.\n\nBlock B old text.\n\nBlock C.",
      target: "New before.\n\nBlock B new text.\n\nNew after.",
      peerEdit: typeAtEndOfBlock1,
    });
    expect(r7.patch).toEqual([
      "New before.",
      "Block B new text. PERSON",
      "New after.",
    ]);

    // 8. Fully rewritten paragraph between anchors ([A, "cat", C] -> [A, "dog", C]):
    const r8 = comparePatchVsMain({
      initial: "Alpha.\n\ncat\n\nGamma.",
      target: "Alpha.\n\ndog\n\nGamma.",
      peerEdit: typeAtEndOfBlock1,
    });
    expect(["dog PERSON", " PERSONdog"]).toContain(r8.patch[1]);
  });

  it("keeps concurrent typing in a paragraph that an agent edit just emptied (y-prosemirror#108)", () => {
    const res = comparePatchVsMain({
      initial: "Alpha.\n\nOld text to clear.\n\nGamma.",
      target: "Alpha.\n\n<empty-block/>\n\nGamma.",
      peerEdit: (peer) => {
        const p1 = paragraphText(peer, 1);
        return spliceParagraph(peer, 1, p1.length, p1.length, " TYPED");
      },
    });
    expect(res.main[1]).toBe(" TYPED");
    expect(res.patch[1]).toBe(" TYPED");

    const single = comparePatchVsMain({
      initial: "Only paragraph",
      target: "",
      peerEdit: (peer) => {
        const p0 = paragraphText(peer, 0);
        return spliceParagraph(peer, 0, p0.length, p0.length, " KEEP");
      },
    });
    expect(single.main[0]).toBe(" KEEP");
    expect(single.patch[0]).toBe(" KEEP");
  });

  it("matches both standard replacement boundaries across client IDs", () => {
    const runWithClientIds = (
      serverClientId: number,
      peerClientId: number,
      position: "after" | "before",
      standard: boolean,
    ): string => {
      const server = new Y.Doc();
      server.clientID = serverClientId;
      const frag = server.getXmlFragment(LIVE_BODY_FIELD);
      const initNode = schema.nodeFromJSON(nfmToDoc("Alpha.\n\ncat\n\nGamma."));
      const { meta } = initProseMirrorDoc(frag, schema);
      updateYFragment(server, frag, initNode, meta);

      const peer = new Y.Doc();
      peer.clientID = peerClientId;
      Y.applyUpdate(peer, Y.encodeStateAsUpdate(server));

      const peerUpdate =
        position === "after"
          ? spliceParagraph(peer, 1, 3, 3, " PERSON")
          : spliceParagraph(peer, 1, 0, 0, "PRE ");

      const sv = Y.encodeStateVector(server);
      const targetNode = schema.nodeFromJSON(
        nfmToDoc("Alpha.\n\ndog\n\nGamma."),
      );
      // Control the client ID of the document doing the insertion.
      if (standard)
        updateYFragment(
          server,
          frag,
          targetNode,
          initProseMirrorDoc(frag, schema).meta,
        );
      else patchScratchFragment(server, frag, targetNode);
      const serverUpdate = Y.encodeStateAsUpdate(server, sv);

      Y.applyUpdate(server, peerUpdate);
      Y.applyUpdate(peer, serverUpdate);
      const result = paragraphText(server, 1);
      expect(paragraphText(peer, 1)).toBe(result);
      server.destroy();
      peer.destroy();
      return result;
    };

    for (const side of ["before", "after"] as const) {
      let wrong = 0;
      for (let i = 1; i <= 40; i++) {
        const ids = [
          i % 2 ? 100 + i : 1000 + i,
          i % 2 ? 1000 + i : 100 + i,
        ] as const;
        const actual = runWithClientIds(...ids, side, false);
        expect(actual).toBe(runWithClientIds(...ids, side, true));
        if (actual !== (side === "before" ? "PRE dog" : "dog PERSON")) wrong++;
      }
      expect(wrong).toBe(side === "before" ? 0 : 20);
    }
  });

  it("preserves boundary formatting when the standard writer replaces formatted and plain words", () => {
    const cases = [
      { initial: "**bold** tail", target: "plain tail" },
      { initial: "plain tail", target: "**bold** tail" },
      { initial: "**prefix bold** tail", target: "**prefix **plain tail" },
      { initial: "prefix plain tail", target: "prefix **bold** tail" },
      { initial: "**a old b**", target: "**a **new** b**" },
      { initial: "a **old** b", target: "a new b" },
      { initial: "*italic* **bold**", target: "*italic* plain" },
      { initial: "**bold** *italic*", target: "plain *italic*" },
    ];
    for (const c of cases) {
      const plainDoc = new Y.Doc();
      const plainFrag = plainDoc.getXmlFragment(LIVE_BODY_FIELD);
      const initNode = schema.nodeFromJSON(nfmToDoc(c.initial));
      const targetNode = schema.nodeFromJSON(nfmToDoc(c.target));
      const { meta: m1 } = initProseMirrorDoc(plainFrag, schema);
      updateYFragment(plainDoc, plainFrag, initNode, m1);
      const { meta: m2 } = initProseMirrorDoc(plainFrag, schema);
      updateYFragment(plainDoc, plainFrag, targetNode, m2);
      const expectedMd = docMarkdown(plainDoc);

      const patchDoc = new Y.Doc();
      const patchFrag = patchDoc.getXmlFragment(LIVE_BODY_FIELD);
      const { meta: pm1 } = initProseMirrorDoc(patchFrag, schema);
      updateYFragment(patchDoc, patchFrag, initNode, pm1);
      patchYFragment(patchDoc, targetNode);
      const actualMd = docMarkdown(patchDoc);

      expect(actualMd).toBe(expectedMd);
      plainDoc.destroy();
      patchDoc.destroy();
    }
  });

  it("keeps concurrent typing in the right block across headings, bullet lists, and tables", () => {
    const res = comparePatchVsMain({
      initial: [
        "## Old Heading",
        "",
        "- First item alpha",
        "- Second item beta",
        "",
        "| Name | Status |",
        "| --- | --- |",
        "| Row1 | oldA keep oldB |",
        "| Row2 | steady |",
      ].join("\n"),
      target: [
        "Inserted intro.",
        "",
        "## New Heading",
        "",
        "- Added bullet first",
        "- First item alpha",
        "- Second item gamma",
        "",
        "| Name | Status |",
        "| --- | --- |",
        "| Row1 | newA keep newB |",
        "| Row2 | steady |",
      ].join("\n"),
      peerEdit: (peer) => {
        const leaves = leafTextNodes(peer);
        const cellLeaf = must(
          leaves.find((lt) => lt.toString().includes("oldA keep oldB")),
          "cellLeaf",
        );
        const sv = Y.encodeStateVector(peer);
        const at = cellLeaf.toString().indexOf("keep");
        peer.transact(() => {
          cellLeaf.delete(at, 4);
          cellLeaf.insert(at, "LIVE");
        });
        return Y.encodeStateAsUpdate(peer, sv);
      },
    });
    // Without authored ranges the writer cannot know the middle word was kept.
    expect(res.patchMd).toEqual(res.mainMd);
    expect(res.patchMd).toContain("LIVEnewA keep newB");
    expect(res.patchMd).not.toContain("oldA");
    expect(res.patchMd).not.toContain("oldB");
  });

  it.each([
    {
      seed: 1000010,
      before: "BLK2 alpha2 beta2 gamma2 delta2",
      after: ["BLK2 alpha2", "beta2 gamma2 delta2"],
    },
    {
      seed: 4001326,
      before: "BLK0 alpha0 beta0 gamma0 delta0",
      after: [
        "BLK0 alpha0",
        "BLK2 ED1_2 beta2 gamma2 ED2_2",
        "beta0 gamma0 delta0",
      ],
    },
  ])(
    "preserves deletion in the first split paragraph, seed $seed",
    ({ before, after }) => {
      const { patch } = comparePatchVsMain({
        initial: before,
        target: after.join("\n\n"),
        peerEdit: (doc) => spliceParagraph(doc, 0, 5, 11, ""),
      });
      expect(patch).toEqual([before.slice(0, 5), ...after.slice(1)]);
    },
  );

  it("keeps the first of three pieces live between other matches", () => {
    const { patch } = comparePatchVsMain({
      initial: "Intro\nOne two three four five six\nOutro",
      target: "Intro\nOne\ntwo three\nfour five six\nOutro",
      peerEdit: (doc) => spliceParagraph(doc, 1, 0, 0, "New "),
    });
    expect(patch).toEqual([
      "Intro",
      "New One",
      "two three",
      "four five six",
      "Outro",
    ]);
  });

  it("uses the standard plan when replacement paragraphs overlap", () => {
    const { patch } = comparePatchVsMain({
      initial: "blue river flows north",
      target: "blue river\nriver flows north",
      peerEdit: (doc) => spliceParagraph(doc, 0, 22, 22, " today"),
    });
    // Both pieces claim "river", so the standard plan resolves the ambiguity.
    expect(patch).toEqual(["blue river today", "river flows north"]);
  });

  it("documents that a concurrent deletion in the copied tail can return after a split", () => {
    const { main, patch } = comparePatchVsMain({
      initial: "## Heading\nBLK1 alpha1 beta1 gamma1 delta1",
      target: "BLK1 alpha1\nbeta1 gamma1 delta1",
      peerEdit: (doc) => {
        const end = paragraphText(doc, 1).length;
        return spliceParagraph(doc, 1, end - 6, end, "");
      },
    });
    expect(main).toEqual(["BLK1 alpha1", "beta1 gamma1 "]);
    expect(patch).toEqual(["BLK1 alpha1", "beta1 gamma1 delta1"]);
  });

  it("matches standard deletion behaviour inside a rewrite alongside neighbouring block edits", () => {
    const deleteKeepWord = (peer: Y.Doc) => {
      const p1 = paragraphText(peer, 1);
      const at = p1.indexOf("removeMe ");
      return spliceParagraph(peer, 1, at, at + "removeMe ".length, "");
    };

    const cases = [
      {
        name: "edit + add after",
        initial: "Intro.\n\nstart oldA removeMe oldB end.\n\nTail.",
        target:
          "Intro.\n\nstart newA removeMe newB end.\n\nInserted after.\n\nTail.",
      },
      {
        name: "edit + remove next",
        initial: "Intro.\n\nstart oldA removeMe oldB end.\n\nRemoved next.",
        target: "Intro.\n\nstart newA removeMe newB end.",
      },
      {
        name: "add before + edit",
        initial: "Intro.\n\nstart oldA removeMe oldB end.",
        target: "Intro.\n\nInserted before.\n\nstart newA removeMe newB end.",
      },
    ];

    for (const c of cases) {
      const res = comparePatchVsMain({
        initial: c.initial,
        target: c.target,
        peerEdit: deleteKeepWord,
      });
      // Without authored ranges the writer cannot know removeMe was kept.
      expect(res.patchMd).toEqual(res.mainMd);
      expect(res.patchMd).toContain("newA removeMe newB");
      expect(res.patchMd).toContain("newA");
      expect(res.patchMd).toContain("newB");
    }
  });

  it("rebase-body uses the standard rewrite until authored ranges reach the writer", async () => {
    const source = "aone ctwo btwo done dtwo";
    const seed = await runTask("liveCopy.seed", { state: null, source });
    expect(seed.kind).toBe("changed");

    const seedState = must(seed.state, "seed.state");
    const tab = new Y.Doc();
    Y.applyUpdate(tab, seedState);
    const delAt = source.indexOf("btwo");
    const uDel = spliceParagraph(tab, 0, delAt, delAt + 4, "");
    const uRetype = spliceParagraph(tab, 0, delAt, delAt, "btwo");

    const candidate = source
      .replace("ctwo", "AGENTx")
      .replace("done", "AGENTy");
    const agent = await runTask("liveCopy.edit", {
      state: seedState,
      edit: "rebase-body",
      input: {
        base: source,
        candidate,
        authored: [
          { start: source.indexOf("ctwo"), end: source.indexOf("ctwo") + 4 },
          { start: source.indexOf("done"), end: source.indexOf("done") + 4 },
        ],
      },
    });
    expect(agent.kind).toBe("changed");

    const mergedServer = await runTask("liveCopy.apply", {
      state: must(agent.state, "agent.state"),
      update: Y.mergeUpdates([uDel, uRetype]),
    });
    expect(mergedServer.kind).not.toBe("failed");
    Y.applyUpdate(tab, must(agent.update, "agent.update"));

    // Without authored ranges the writer cannot know the middle word was kept.
    const expected = "aone btwoAGENTx btwo AGENTy dtwo";
    expect(docMarkdown(tab)).toBe(expected);
    expect(mergedServer.text ?? agent.text).toBe(expected);
    tab.destroy();
  });

  it("replace-body uses standard rewrite behaviour for a history restore", async () => {
    const current = "start oldA middle oldB end";
    const restored = "start newA middle newB end";
    const seed = await runTask("liveCopy.seed", {
      state: null,
      source: current,
    });

    const seedState = must(seed.state, "seed.state");
    const tab = new Y.Doc();
    Y.applyUpdate(tab, seedState);
    const midAt = current.indexOf("middle");
    const uTab = spliceParagraph(tab, 0, midAt, midAt + 6, "edited");

    const res = await runTask("liveCopy.edit", {
      state: seedState,
      edit: "replace-body",
      input: { content: restored, expected: current },
    });
    expect(res.kind).toBe("changed");

    const applied = await runTask("liveCopy.apply", {
      state: must(res.state, "res.state"),
      update: uTab,
    });
    Y.applyUpdate(tab, must(res.update, "res.update"));

    // Without authored ranges the writer cannot know the middle word was kept.
    const expected = "start editednewA middle newB end";
    expect(docMarkdown(tab)).toBe(expected);
    expect(applied.text).toBe(expected);
    tab.destroy();
  });

  it("append-body leaves earlier paragraphs untouched so concurrent edits there merge cleanly", async () => {
    const source = "First alpha beta.\n\nSecond paragraph.";
    const seed = await runTask("liveCopy.seed", { state: null, source });

    const seedState = must(seed.state, "seed.state");
    const tab = new Y.Doc();
    Y.applyUpdate(tab, seedState);
    const uTab = spliceParagraph(tab, 0, 6, 11, "gamma");

    const res = await runTask("liveCopy.edit", {
      state: seedState,
      edit: "append-body",
      input: { blocks: "Third appended." },
    });
    expect(res.kind).toBe("changed");

    const applied = await runTask("liveCopy.apply", {
      state: must(res.state, "res.state"),
      update: uTab,
    });
    Y.applyUpdate(tab, must(res.update, "res.update"));

    const expected = "First gamma beta.\nSecond paragraph.\nThird appended.";
    expect(docMarkdown(tab)).toBe(expected);
    expect(applied.text).toBe(expected);
    tab.destroy();
  });

  it("applySuggestionEdit matches the standard two-place rewrite", async () => {
    const source = "alpha first mid second omega";
    const after = "alpha ONE mid TWO omega";
    const seed = await runTask("liveCopy.seed", { state: null, source });

    const seedState = must(seed.state, "seed.state");
    const tab = new Y.Doc();
    Y.applyUpdate(tab, seedState);
    const midAt = source.indexOf("mid");
    const uTab = spliceParagraph(tab, 0, midAt, midAt + 3, "LIVE");

    const res = await runTask("liveCopy.edit", {
      state: seedState,
      edit: APPLY_SUGGESTION_EDIT,
      input: {
        steps: [
          {
            operation: {
              before: { markdown: source },
              after: { markdown: after },
            },
            acceptedSiblingRanges: [],
          },
        ],
      },
    });
    expect(res.kind).toBe("changed");

    const applied = await runTask("liveCopy.apply", {
      state: must(res.state, "res.state"),
      update: uTab,
    });
    Y.applyUpdate(tab, must(res.update, "res.update"));

    // Without authored ranges the writer cannot know the middle word was kept.
    const expected = "alpha LIVEONE mid TWO omega";
    expect(docMarkdown(tab)).toBe(expected);
    expect(applied.text).toBe(expected);
    tab.destroy();
  });

  it("swapping a similar emoji (shared surrogate) keeps surrogate pairs whole alone and with another change", () => {
    const alone = comparePatchVsMain({
      initial: "Status 😀 ready",
      target: "Status 😄 ready",
      peerEdit: (peer) => {
        const p = paragraphText(peer, 0);
        return spliceParagraph(peer, 0, p.length, p.length, " now");
      },
    });
    expect(alone.patch[0]).toBe("Status 😄 ready now");
    expect(hasLoneSurrogate(alone.patchMd)).toBe(false);

    const combo = comparePatchVsMain({
      initial: "Status 😀 middle tailOld",
      target: "Status 😄 middle tailNew",
      peerEdit: (peer) => {
        const p = paragraphText(peer, 0);
        const at = p.indexOf("middle");
        return spliceParagraph(peer, 0, at, at + 6, "LIVE");
      },
    });
    // Without authored ranges the writer cannot know the middle word was kept.
    expect(combo.patch).toEqual(combo.main);
    expect(combo.patch[0]).toBe("Status LIVE😄 middle tailNew");
    expect(hasLoneSurrogate(combo.patchMd)).toBe(false);
  });

  it("patches a long paragraph deterministically across two distant edits with concurrent typing between them", () => {
    // ~3,800 chars each (~7,600 combined), within MAX_GRANULAR_TEXT_CHARS (10,000).
    const filler = Array.from({ length: 250 }, (_, i) => `word${i}`).join(" ");
    const initial = `startOld ${filler} middleKeep ${filler} endOld`;
    const target = `startNew ${filler} middleKeep ${filler} endNew`;
    expect(initial.length).toBeGreaterThan(3000);
    expect(initial.length + target.length).toBeLessThan(10_000);

    const res = comparePatchVsMain({
      initial,
      target,
      peerEdit: (peer) => {
        const p = paragraphText(peer, 0);
        const at = p.indexOf("middleKeep");
        return spliceParagraph(
          peer,
          0,
          at,
          at + "middleKeep".length,
          "CONCURRENT",
        );
      },
    });
    // An unchanged interior passage alone cannot prove the writer kept it.
    expect(res.patch).toEqual(res.main);
    expect(res.patch).toEqual([
      target.replace("startNew", "startCONCURRENTNew"),
    ]);
  });

  it("preserves formatting, links, code marks, comments anchor text, mentions, and table cells", async () => {
    const source = [
      "Intro **bold** and *italic* and `code` and [Builder](https://builder.io) tail",
      "",
      "| Name | Status |",
      "| --- | --- |",
      "| Alpha | one keep two |",
    ].join("\n");
    const seed = await runTask("liveCopy.seed", { state: null, source });
    expect(seed.kind).toBe("changed");

    const candidate = source
      .replace("Intro", "Opening")
      .replace("tail", "ending")
      .replace("one keep two", "1 keep 2");
    const res = await runTask("liveCopy.edit", {
      state: must(seed.state, "seed.state"),
      edit: "rebase-body",
      input: { base: source, candidate },
    });
    expect(res.kind).toBe("changed");
    expect(res.text).toBe(canonicalizeNfm(candidate));
    expect(res.text).toContain(
      "Opening **bold** and *italic* and `code` and [Builder](https://builder.io) ending",
    );
    expect(res.text).toContain("<td>1 keep 2</td>");

    const doc = new Y.Doc();
    Y.applyUpdate(doc, must(res.state, "res.state"));
    const anchor = commentAnchorTextOf(
      yXmlFragmentToProseMirrorRootNode(
        doc.getXmlFragment(LIVE_BODY_FIELD),
        schema,
      ).toJSON(),
    );
    expect(anchor).toContain("bold and italic and code and Builder");
    expect(anchor).toContain("1 keep 2");

    // Real inline mentions (`notionInlineAtom`: <mention-page>, <mention-user>)
    // and real block-level `<ContentReference ... />` survive BEFORE patch,
    // AFTER plain updateYFragment, and AFTER patchYFragment (including via rebase-body).
    const mentionSource = [
      'left1 keepL <mention-page url="https://www.notion.so/abc">A Page</mention-page> keepR right1',
      'Cc <mention-user url="user://dana@example.com">Dana</mention-user> tail1',
      '<ContentReference sourcePath="docs/example.md" title="Example" />',
      "Closing line1",
    ].join("\n");
    const mentionTarget = [
      'LEFT2 keepL <mention-page url="https://www.notion.so/abc">A Page</mention-page> keepR RIGHT2',
      'Cc <mention-user url="user://dana@example.com">Dana</mention-user> tail2',
      '<ContentReference sourcePath="docs/example.md" title="Example" />',
      "Closing line2",
    ].join("\n");

    const runMentionCase = (usePatch: boolean) => {
      const mDoc = new Y.Doc();
      const mFrag = mDoc.getXmlFragment(LIVE_BODY_FIELD);
      const beforeNode = schema.nodeFromJSON(nfmToDoc(mentionSource));
      beforeNode.check();
      const { meta } = initProseMirrorDoc(mFrag, schema);
      updateYFragment(mDoc, mFrag, beforeNode, meta);
      const beforeMd = docMarkdown(mDoc);
      const beforeRoot = yXmlFragmentToProseMirrorRootNode(mFrag, schema);
      expect(beforeRoot.childCount).toBe(4);
      const contentRefBefore = mFrag.get(2);

      const afterNode = schema.nodeFromJSON(nfmToDoc(mentionTarget));
      afterNode.check();
      if (usePatch) {
        patchYFragment(mDoc, afterNode);
      } else {
        const { meta: m2 } = initProseMirrorDoc(mFrag, schema);
        updateYFragment(mDoc, mFrag, afterNode, m2);
      }
      const afterMd = docMarkdown(mDoc);
      const afterRoot = yXmlFragmentToProseMirrorRootNode(mFrag, schema);
      const keptRefIdentity = mFrag.get(2) === contentRefBefore;
      mDoc.destroy();
      return {
        beforeMd,
        afterMd,
        childCount: afterRoot.childCount,
        p0Text: afterRoot.child(0).textContent,
        keptRefIdentity,
      };
    };

    const plainMention = runMentionCase(false);
    const patchedMention = runMentionCase(true);
    expect(patchedMention.beforeMd).toBe(canonicalizeNfm(mentionSource));
    expect(patchedMention.afterMd).toBe(canonicalizeNfm(mentionTarget));
    expect(patchedMention.afterMd).toBe(plainMention.afterMd);
    expect(patchedMention.childCount).toBe(4);
    expect(patchedMention.p0Text).toBe("LEFT2 keepL  keepR RIGHT2");
    expect(patchedMention.keptRefIdentity).toBe(true);

    // Also verify rebase-body preserves real mentions end-to-end.
    const mSeed = await runTask("liveCopy.seed", {
      state: null,
      source: mentionSource,
    });
    expect(mSeed.kind).toBe("changed");
    const mEdit = await runTask("liveCopy.edit", {
      state: must(mSeed.state, "mSeed.state"),
      edit: "rebase-body",
      input: { base: mentionSource, candidate: mentionTarget },
    });
    expect(mEdit.kind).toBe("changed");
    expect(mEdit.text).toBe(canonicalizeNfm(mentionTarget));

    doc.destroy();
  });

  it("uses standard text replacements alongside an oversized block and a changed block type", () => {
    const huge = Array.from({ length: 800 }, (_, i) => `tok${i}`).join(" ");
    expect(huge.length * 2).toBeGreaterThan(10_000);

    const doc = new Y.Doc();
    const frag = doc.getXmlFragment(LIVE_BODY_FIELD);
    const initial = schema.nodeFromJSON(
      nfmToDoc(
        `aone ctwo btwo done dtwo\nUntouched middle block\n${huge} tailOld\n## Heading Before`,
      ),
    );
    patchYFragment(doc, initial);

    const peer = new Y.Doc();
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(doc));

    const btwoAt = "aone ctwo ".length;
    const uPeer = Y.mergeUpdates([
      spliceParagraph(peer, 0, btwoAt, btwoAt + 4, ""),
      spliceParagraph(peer, 0, btwoAt, btwoAt, "btwo"),
    ]);

    const block1Before = frag.get(1);
    const sv = Y.encodeStateVector(doc);
    const target = schema.nodeFromJSON(
      nfmToDoc(
        `aone AGENTx btwo AGENTy dtwo\nUntouched middle block\n${huge} tailNew\nConverted paragraph`,
      ),
    );
    patchYFragment(doc, target);
    const serverUpdate = Y.encodeStateAsUpdate(doc, sv);

    // Untouched block 1 kept exact Y.XmlElement identity; oversized block 2 and
    // type-changed block 3 both updated cleanly via Pass 2 updateYFragment.
    expect(frag.get(1)).toBe(block1Before);
    expect(paragraphText(doc, 2)).toBe(`${huge} tailNew`);
    expect(paragraphText(doc, 3)).toBe("Converted paragraph");

    Y.applyUpdate(doc, uPeer);
    Y.applyUpdate(peer, serverUpdate);
    // Without authored ranges the writer cannot know btwo was kept.
    expect(paragraphText(doc, 0)).toBe("aone btwoAGENTx btwo AGENTy dtwo");
    expect(paragraphText(peer, 0)).toBe("aone btwoAGENTx btwo AGENTy dtwo");
    expect(paragraphText(peer, 1)).toBe("Untouched middle block");
    expect(paragraphText(peer, 2)).toBe(`${huge} tailNew`);
    expect(paragraphText(peer, 3)).toBe("Converted paragraph");
    expect(docMarkdown(doc)).toBe(docMarkdown(peer));

    doc.destroy();
    peer.destroy();
  });

  it("matches plain updateYFragment behavior when a block holds a non-schema Y.XmlText embed", () => {
    const runWithEmbed = (usePatch: boolean) => {
      const doc = new Y.Doc();
      const frag = doc.getXmlFragment(LIVE_BODY_FIELD);
      const init = schema.nodeFromJSON(
        nfmToDoc("First block\nFallback block text"),
      );
      const { meta } = initProseMirrorDoc(frag, schema);
      updateYFragment(doc, frag, init, meta);
      const b1 = frag.get(1) as Y.XmlElement;
      const b1Text = b1.get(0) as Y.XmlText;
      doc.transact(() => {
        b1Text.insertEmbed(0, { customEmbed: "unmatchable" });
      });
      const target = schema.nodeFromJSON(
        nfmToDoc("First block updated\nFallback block updated"),
      );
      if (usePatch) {
        patchYFragment(doc, target);
      } else {
        const { meta: m2 } = initProseMirrorDoc(frag, schema);
        updateYFragment(doc, frag, target, m2);
      }
      const delta =
        (frag.get(1) as Y.XmlElement).get(0) instanceof Y.XmlText
          ? ((frag.get(1) as Y.XmlElement).get(0) as Y.XmlText).toDelta()
          : null;
      const para1 = paragraphText(doc, 1);
      doc.destroy();
      return { delta, para1 };
    };
    const plainRes = runWithEmbed(false);
    const patchRes = runWithEmbed(true);
    expect(patchRes).toEqual(plainRes);
  });

  // Each fixed seed reconstructs a distinct failing edit, including which
  // original text the user appended to. Neither alignment nor client IDs
  // determine the input.
  it.each([
    1000772, 1000853, 1000880, 1001132, 1001322, 1001570, 1001912, 1002371,
    1002376, 1002560, 2000229, 2001056, 2001446, 2001508, 2001914, 2002979,
    3000004, 3000838, 3000991, 3001333, 3001972, 3002159, 3002449, 4000119,
    4000312, 4000606, 4001005, 4001305, 4001373, 4001948, 4002696, 4002769,
    5000899, 5001008, 5001217, 5001476, 5001511, 5001995, 5002057, 5002147,
    5002412, 5002515, 5002522, 5002924, 6000037, 6001016, 6001954, 6002151,
    6002767,
  ])("keeps the typed word via the standard plan for seed %i", (seed) => {
    const stats = runComparativePatchVsMain(
      1,
      Math.floor(seed / 1_000_000),
      "mixed",
      seed % 1_000_000,
    );
    expect(stats.standardPlans).toBe(1);
    expect(stats.mainLost).toBe(0);
    expect(stats.patchLost).toBe(0);
    expect(stats.samples).toEqual([]);
  });

  it("publishes one complete plan even when only one leaf needs the fallback", () => {
    const doc = new Y.Doc();
    try {
      const frag = doc.getXmlFragment(LIVE_BODY_FIELD);
      const root = schema.nodeFromJSON(nfmToDoc("First\nSecond"));
      updateYFragment(doc, frag, root, initProseMirrorDoc(frag, schema).meta);
      const updates: Uint8Array[] = [];
      doc.on("update", (u: Uint8Array) => updates.push(u));
      const plans: string[] = [];
      const result = applyLiveEditPlan(doc, (scratch, plan) => {
        plans.push(plan);
        const first = must(leafTextNodes(scratch)[0], "first paragraph");
        first.insert(0, plan + " ");
        if (plan === "granular")
          scratch.getXmlFragment(LIVE_BODY_FIELD).delete(1, 1);
        return undefined;
      });
      expect(plans).toEqual(["granular", "standard"]);
      expect(result.standard).toBe(true);
      expect(updates).toHaveLength(1);
      expect(docMarkdown(doc)).toBe("standard First\nSecond");
    } finally {
      doc.destroy();
    }
  });

  it.each(["granular", "standard"] as const)(
    "publishes only the other plan when %s returns result differs",
    (rejected) => {
      const doc = new Y.Doc();
      try {
        const frag = doc.getXmlFragment(LIVE_BODY_FIELD);
        const root = schema.nodeFromJSON(nfmToDoc("First\nSecond"));
        updateYFragment(doc, frag, root, initProseMirrorDoc(frag, schema).meta);
        const plans: string[] = [];
        const updates: Uint8Array[] = [];
        doc.on("update", (update: Uint8Array) => updates.push(update));
        const result = applyLiveEditPlan(doc, (scratch, plan) => {
          plans.push(plan);
          must(leafTextNodes(scratch)[0], "first paragraph").insert(
            0,
            plan + " ",
          );
          // Force the comparison only when the first plan succeeded.
          if (rejected === "standard" && plan === "granular")
            scratch.getXmlFragment(LIVE_BODY_FIELD).delete(1, 1);
          return plan === rejected ? "result differs" : undefined;
        });
        expect(plans).toEqual(["granular", "standard"]);
        expect(result).toEqual({ standard: rejected === "granular" });
        expect(updates).toHaveLength(1);
        expect(docMarkdown(doc)).toBe(
          rejected === "granular" ? "standard First\nSecond" : "granular First",
        );
      } finally {
        doc.destroy();
      }
    },
  );

  it("discards both partial edits when both plans are refused", () => {
    const doc = new Y.Doc();
    try {
      const result = applyLiveEditPlan(doc, (scratch, plan) => {
        scratch
          .getXmlFragment(LIVE_BODY_FIELD)
          .insert(0, [new Y.XmlText(plan)]);
        return plan + " refused";
      });
      expect(result.stopped).toBe("granular refused");
      expect(doc.getXmlFragment(LIVE_BODY_FIELD).length).toBe(0);
    } finally {
      doc.destroy();
    }
  });

  it("uses the whole standard plan when a gap exceeds the word comparison budget", () => {
    const doc = new Y.Doc();
    try {
      const rows = Array.from(
        { length: 200 },
        (_, index) => `row${index} one two three four five six`,
      );
      const frag = doc.getXmlFragment(LIVE_BODY_FIELD);
      const root = schema.nodeFromJSON(nfmToDoc(rows.join("\n")));
      updateYFragment(doc, frag, root, initProseMirrorDoc(frag, schema).meta);
      const target = rows
        .map((row) => row.replace("two", "changed"))
        .join("\n");
      const updates: Uint8Array[] = [];
      doc.on("update", (update: Uint8Array) => updates.push(update));
      const result = patchYFragment(doc, schema.nodeFromJSON(nfmToDoc(target)));
      expect(result.standard).toBe(true);
      expect(updates).toHaveLength(1);
      expect(docMarkdown(doc)).toBe(target);
    } finally {
      doc.destroy();
    }
  });

  it("does not run the standard plan for an in-place edit", () => {
    const doc = new Y.Doc();
    try {
      const plans: string[] = [];
      applyLiveEditPlan(doc, (_, plan) => {
        plans.push(plan);
        return undefined;
      });
      expect(plans).toEqual(["granular"]);
    } finally {
      doc.destroy();
    }
  });

  it("keeps quiet deletes identical to main and exposes the concurrent deletion limit", () => {
    const stats = runComparativePatchVsMain(100, 1, "delete-typed-block");
    expect(stats.wrongWithoutTyping).toBe(0);
    expect(stats.mainLost).toBe(100);
    expect(stats.patchLost).toBe(stats.mainLost);
    expect(stats.lostAlthoughMainKeepsIt).toBe(0);
  });

  it("never loses an append that main keeps on a full block rewrite", () => {
    const stats = runComparativePatchVsMain(100, 1, "rewrite-typed-block");
    expect(stats.wrongWithoutTyping).toBe(0);
    expect(stats.mainLost).toBeGreaterThan(0);
    expect(stats.lostAlthoughMainKeepsIt).toBe(0);
  });
  it("passes 150 generated multi-tab, delayed/repeated, stale-base, structural, restore, close, and flag-off chains", async () => {
    const stats = await runGeneratedLiveCopyChains(150, 1);
    expect({
      failures: stats.failures,
      samples: stats.failureSamples,
    }).toEqual({ failures: 0, samples: {} });
    expect(stats.runs).toBe(150);
    expect(stats.agentApplied).toBeGreaterThan(0);
    expect(stats.structuralApplied).toBeGreaterThan(0);
    expect(stats.appendsApplied).toBeGreaterThan(0);
    expect(stats.flagOffSwitches).toBeGreaterThan(0);
    expect(stats.tabsClosed).toBeGreaterThan(0);
  });

  it("beats main on 200 comparative structural chains across paragraphs, headings, lists, and tables", () => {
    const stats = runComparativePatchVsMain(200, 1);
    expect({
      wrongWithoutTyping: stats.wrongWithoutTyping,
      lost: stats.lostAlthoughMainKeepsIt,
      samples: stats.samples,
    }).toEqual({ wrongWithoutTyping: 0, lost: 0, samples: [] });
    expect(stats.patchLost).toBeLessThanOrEqual(stats.mainLost);
    expect(stats.patchWrongBlock).toBeLessThanOrEqual(stats.mainWrongBlock);
  });
});
