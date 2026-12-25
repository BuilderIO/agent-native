import { describe, expect, it } from "vitest";

import { createAuthoredContentBase } from "./authored-content-base";

const authoredOn = { revision: "r1", content: "Alpha.\nBravo." };
const merged = { revision: "r2", content: "Alpha. peer\nBravo. mine" };

function afterMergedSave() {
  const tracker = createAuthoredContentBase();
  tracker.edited("Alpha.\nBravo. mine");
  tracker.saved({
    saved: merged,
    sentContent: "Alpha.\nBravo. mine",
    authoredOn,
  });
  return tracker;
}

describe("authored content base", () => {
  it("authors on the saved body when the editor already holds it", () => {
    const tracker = createAuthoredContentBase();
    tracker.observed(merged.content, authoredOn);
    // An earlier answer starts a new save; the editor still holds the text.
    tracker.saved({
      saved: authoredOn,
      sentContent: authoredOn.content,
      authoredOn,
    });
    tracker.saved({
      saved: merged,
      sentContent: "Alpha.\nBravo. mine",
      authoredOn,
    });
    expect(tracker.base(merged)).toEqual(merged);
  });

  it("authors on the saved body when the peer's text and more typing arrived before the answer", () => {
    const tracker = createAuthoredContentBase();
    tracker.observed("Alpha. peer\nBravo. mine", authoredOn);
    tracker.edited("Alpha. peer\nBravo. mine and more");
    tracker.saved({
      saved: merged,
      sentContent: "Alpha.\nBravo. mine",
      authoredOn,
    });
    expect(tracker.base(merged)).toEqual(merged);
  });

  it("authors on the saved body when the peer's text arrived and was deleted before the answer", () => {
    const tracker = createAuthoredContentBase();
    tracker.observed("Alpha. peer\nBravo. mine", authoredOn);
    tracker.edited("Alpha.\nBravo. mine");
    tracker.saved({
      saved: merged,
      sentContent: "Alpha.\nBravo. mine",
      authoredOn,
    });
    expect(tracker.base(merged)).toEqual(merged);
  });

  it("keeps what the editor showed for a save queued behind an earlier one", () => {
    const tracker = createAuthoredContentBase();
    tracker.edited("Alpha.\nBravo. mine");
    // The first save is out; more typing queues a second one behind it.
    tracker.edited("Alpha.\nBravo. mine more");
    tracker.observed("Alpha. peer\nBravo. mine more", authoredOn);
    tracker.edited("Alpha.\nBravo. mine more");
    const first = { revision: "r2", content: "Alpha.\nBravo. mine" };
    tracker.saved({ saved: first, sentContent: first.content, authoredOn });
    const second = { revision: "r3", content: "Alpha. peer\nBravo. mine more" };
    tracker.saved({
      saved: second,
      sentContent: "Alpha.\nBravo. mine more",
      authoredOn,
    });
    // The peer's text was shown and deleted here, so the deletion sticks.
    expect(tracker.base(second)).toEqual(second);
  });

  it("authors on the winner a displaced save adopted", () => {
    const tracker = createAuthoredContentBase();
    const winner = { revision: "r2", content: "Alpha. peer\nBravo." };
    tracker.observed(winner.content, authoredOn);
    tracker.saved({
      saved: winner,
      sentContent: "Alpha.\nBravo. mine",
      authoredOn,
    });
    expect(tracker.base(winner)).toEqual(winner);
  });

  it("keeps the merged save's own base while the editor lacks the peer's text", () => {
    const tracker = afterMergedSave();
    expect(tracker.base(merged)).toEqual(authoredOn);
    tracker.observed("Alpha.\nBravo. mine more", merged);
    expect(tracker.base(merged)).toEqual(authoredOn);
  });

  it("keeps an acknowledged edit off the base after a stale collaboration snapshot drops it", () => {
    const tracker = createAuthoredContentBase();
    const first = { revision: "r2", content: "Alpha. mine\nBravo." };
    const acknowledged = {
      revision: "r3",
      content: "Alpha. mine first second\nBravo.",
    };
    tracker.edited(first.content);
    tracker.saved({
      saved: first,
      sentContent: first.content,
      authoredOn,
    });
    tracker.edited(acknowledged.content);
    tracker.saved({
      saved: acknowledged,
      sentContent: acknowledged.content,
      authoredOn: first,
    });

    tracker.observed("Alpha. mine first\nBravo. peer", acknowledged);
    expect(tracker.base(acknowledged)).toEqual(first);
  });

  it("keeps an external SQL snapshot off the authored base until the editor holds it", () => {
    const tracker = createAuthoredContentBase();
    tracker.edited(authoredOn.content);
    const external = {
      revision: "r2",
      content: "Alpha. agent\\nBravo.",
    };

    tracker.adopted(external, authoredOn);

    expect(tracker.base(external)).toEqual(authoredOn);
    tracker.observed(external.content, external);
    expect(tracker.base(external)).toEqual(external);
  });

  it("keeps the merged save's own base when the editor reports its unchanged text again", () => {
    const tracker = afterMergedSave();
    // The page's local copy took the saved body with the answer, so the page
    // saves this report as an edit. Authored on the saved body, that edit
    // deletes the peer's text.
    tracker.edited("Alpha.\nBravo. mine");
    expect(tracker.base(merged)).toEqual(authoredOn);
  });

  it("releases the held base when the peer's text arrives alongside typing here", () => {
    const tracker = afterMergedSave();
    tracker.observed("Alpha. peer\nBravo. mine more", merged);
    expect(tracker.base(merged)).toEqual(merged);
  });

  it("releases the held base on a page an agent stored as blank-line Markdown", () => {
    const tracker = createAuthoredContentBase();
    const agentBody = { revision: "r1", content: "Alpha.\n\nBravo." };
    tracker.edited("Alpha.\nBravo. mine");
    tracker.saved({
      saved: merged,
      sentContent: "Alpha.\nBravo. mine",
      authoredOn: agentBody,
    });
    expect(tracker.base(merged)).toEqual(agentBody);
    tracker.observed("Alpha. peer\nBravo. mine more", merged);
    expect(tracker.base(merged)).toEqual(merged);
  });

  it("releases the base once the editor holds a blank-line body saved outside it", () => {
    const tracker = createAuthoredContentBase();
    const agentBody = { revision: "r1", content: "Alpha.\n\nBravo." };
    const accepted = { revision: "r2", content: "Alpha.\n\nBravo. accepted" };
    tracker.edited("Alpha.\nBravo.");

    tracker.adopted(accepted, agentBody);

    expect(tracker.base(accepted)).toEqual(agentBody);
    tracker.observed("Alpha.\nBravo. accepted", accepted);
    expect(tracker.base(accepted)).toEqual(accepted);
  });

  it("authors a later deletion of the peer's text on the body that held it", () => {
    const tracker = afterMergedSave();
    // The peer's text arrives through collaboration, so no reconcile runs.
    tracker.observed(merged.content, merged);
    // Removing " peer" now reads as a deletion against the saved body, not as
    // an edit that never touched the paragraph the peer changed.
    expect(tracker.base(merged)).toEqual(merged);
  });

  it("releases the held base once the reconcile merges that revision", () => {
    const tracker = afterMergedSave();
    tracker.merged("r9");
    expect(tracker.base(merged)).toEqual(authoredOn);
    tracker.merged("r2");
    expect(tracker.base(merged)).toEqual(merged);
  });

  it("does not re-arm a reconciled base when a stale snapshot arrives later", () => {
    const tracker = afterMergedSave();
    tracker.merged("r2");
    tracker.observed("Alpha.\nBravo. mine", merged);

    expect(tracker.base(merged)).toEqual(merged);
  });

  it("follows the saved body once a later save moves past the held one", () => {
    const tracker = afterMergedSave();
    const later = { revision: "r3", content: "Alpha. peer\nBravo. mine!" };
    expect(tracker.base(later)).toEqual(later);
    tracker.reset();
    expect(tracker.base(merged)).toEqual(merged);
  });

  it("forgets the editor's text with the page it belonged to", () => {
    const tracker = createAuthoredContentBase();
    tracker.observed(merged.content, authoredOn);
    tracker.reset();
    tracker.saved({
      saved: merged,
      sentContent: "Alpha.\nBravo. mine",
      authoredOn,
    });
    expect(tracker.base(merged)).toEqual(authoredOn);
  });

  it("never confirms a saved revision from an unverified local copy", () => {
    const tracker = createAuthoredContentBase();
    const older = { revision: "body:1:aaa", content: "Older agent text" };
    const kept = { revision: "body:2:bbb", content: "Kept version" };

    tracker.observed(kept.content, kept, { synced: false });
    tracker.observed(older.content, kept, {
      adoptedBase: older,
      synced: true,
    });

    expect(tracker.base(kept)).toEqual(older);

    tracker.observed(kept.content, kept, {
      adoptedBase: kept,
      synced: true,
    });
    expect(tracker.base(kept)).toEqual(kept);
  });

  it("withholds the saved revision when the editor shows a lagging body without an adoption marker", () => {
    const tracker = createAuthoredContentBase();
    const kept = { revision: "body:2:bbb", content: "Kept version" };

    tracker.observed("Initial page text", kept, {
      adoptedBase: null,
      synced: true,
    });

    expect(tracker.base(kept)).toEqual({ content: "Initial page text" });
  });

  it("moves the save base back to an earlier known revision when the editor flips back to it", () => {
    const tracker = createAuthoredContentBase();
    const body1 = { revision: "body:1:aaa", content: "First saved body" };
    const body2 = { revision: "body:2:bbb", content: "Second saved body" };

    tracker.observed(body1.content, body1, { synced: true });
    tracker.saved({
      saved: body2,
      sentContent: body2.content,
      authoredOn: body1,
    });
    tracker.observed(body2.content, body2, { synced: true });
    expect(tracker.base(body2)).toEqual(body2);

    tracker.observed(body1.content, body2, { synced: true });
    expect(tracker.base(body2)).toEqual(body1);
  });

  it("keeps the saved revision when a peer types ahead of an older adoption marker", () => {
    const tracker = createAuthoredContentBase();
    const marker5 = { revision: "body:5:m5", content: "Alpha v5.\nBravo." };
    const saved8 = { revision: "body:8:s8", content: "Alpha v8.\nBravo." };

    tracker.observed(saved8.content, saved8, {
      adoptedBase: marker5,
      synced: true,
    });
    expect(tracker.base(saved8)).toEqual(saved8);

    // One letter arrives from a peer in the same paragraph that changed 5 -> 8.
    tracker.observed("Alpha v8. p\nBravo.", saved8, {
      adoptedBase: marker5,
      synced: true,
    });
    expect(tracker.base(saved8)).toEqual(saved8);

    // Even typing right at the replacement boundary stays on 8 once 8 was shown.
    tracker.observed("Alpha v8p.\nBravo.", saved8, {
      adoptedBase: marker5,
      synced: true,
    });
    expect(tracker.base(saved8)).toEqual(saved8);

    // Opening directly on the peer's ahead body with the old marker keeps 8
    // when bodyHoldsChanges proves the live text holds 5 -> 8.
    const fresh = createAuthoredContentBase();
    fresh.observed("Alpha v8. p\nBravo.", saved8, {
      adoptedBase: marker5,
      synced: true,
    });
    expect(fresh.base(saved8)).toEqual(saved8);

    // A genuinely lagging doc at body 5 still falls back to marker 5.
    const lagging = createAuthoredContentBase();
    lagging.observed(marker5.content, saved8, {
      adoptedBase: marker5,
      synced: true,
    });
    expect(lagging.base(saved8)).toEqual(marker5);
  });

  it("omits the saved revision when opening on a mismatched body with no marker or known base", () => {
    const tracker = createAuthoredContentBase();
    const saved8 = { revision: "body:8:s8", content: "Alpha v8\nBravo." };

    tracker.observed("Alpha v8 p\nBravo.", saved8, {
      adoptedBase: null,
      synced: true,
    });
    expect(tracker.base(saved8)).toEqual({ content: "Alpha v8 p\nBravo." });

    const lagging = createAuthoredContentBase();
    lagging.observed("Alpha v5\nBravo.", saved8, {
      adoptedBase: null,
      synced: true,
    });
    expect(lagging.base(saved8)).toEqual({ content: "Alpha v5\nBravo." });
  });

  it("never treats an older pre-deletion body as holding the newer saved revision", () => {
    const body1 = { revision: "body:1:aaa", content: "A\nB\nC" };
    const body2 = { revision: "body:2:bbb", content: "A\nC" };

    // 1. Marker 1, editor still shows old pre-deletion body.
    const t1 = createAuthoredContentBase();
    t1.observed(body1.content, body2, { adoptedBase: body1, synced: true });
    expect(t1.base(body2)).toEqual(body1);

    // 2. Marker 1, old pre-deletion body plus peer typing in A.
    const t2 = createAuthoredContentBase();
    t2.observed("A p\nB\nC", body2, { adoptedBase: body1, synced: true });
    expect(t2.base(body2)).toEqual(body1);

    // 3. No marker, editor still shows old pre-deletion body.
    const t3 = createAuthoredContentBase();
    t3.observed(body1.content, body2, { adoptedBase: null, synced: true });
    expect(t3.base(body2)).toEqual({ content: body1.content });

    // 4. One word removed ("do not ship" -> "do ship"), marker 1.
    const word1 = { revision: "body:1:aaa", content: "do not ship" };
    const word2 = { revision: "body:2:bbb", content: "do ship" };
    const t4 = createAuthoredContentBase();
    t4.observed(word1.content, word2, { adoptedBase: word1, synced: true });
    expect(t4.base(word2)).toEqual(word1);

    // 5. No marker involved, ordinary tab: observed(old, rev 1), edited(old),
    //    adopted(rev 2, rev 1), observed(old, rev 2).
    const t5 = createAuthoredContentBase();
    t5.observed(body1.content, body1, { synced: true });
    t5.edited(body1.content);
    t5.adopted(body2, body1);
    t5.observed(body1.content, body2, { synced: true });
    expect(t5.base(body2)).toEqual(body1);
  });

  it("does not let typing before the first observation hide a lagging body", () => {
    const tracker = createAuthoredContentBase();
    const saved2 = { revision: "body:2:bbb", content: "A\nC" };

    tracker.edited("Typed before observe");
    tracker.observed("A\nB\nC", saved2, { adoptedBase: null, synced: true });
    expect(tracker.base(saved2)).toEqual({ content: "A\nB\nC" });

    // Even if the lagging body matches what was typed before observation, no
    // local copy ever matched saved2 so the base revision stays omitted.
    const sameText = createAuthoredContentBase();
    sameText.edited("A\nB\nC");
    sameText.observed("A\nB\nC", saved2, { adoptedBase: null, synced: true });
    expect(sameText.base(saved2)).toEqual({ content: "A\nB\nC" });
  });

  it("keeps the saved revision when local typing happens on a matching local copy before server sync settles", () => {
    const tracker = createAuthoredContentBase();
    const saved0 = { revision: "body:0:s0", content: "Initial line" };

    tracker.observed(saved0.content, saved0, { synced: false });
    tracker.edited("Edited line");
    tracker.observed("Edited line", saved0, { synced: true });
    expect(tracker.base(saved0)).toEqual(saved0);

    // If the server sync instead flips the doc back to an older body, the base still moves back.
    const flipped = createAuthoredContentBase();
    const older = { revision: "body:1:old", content: "Older agent text" };
    const kept = { revision: "body:2:kept", content: "Kept version" };
    flipped.observed(kept.content, kept, { synced: false });
    flipped.edited("Kept version!");
    flipped.observed(older.content, kept, {
      adoptedBase: older,
      synced: true,
    });
    expect(flipped.base(kept)).toEqual(older);
  });
});
