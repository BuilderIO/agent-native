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

  it("does not roll the authored base back when a peer retypes a deleted word in Yjs", () => {
    const tracker = createAuthoredContentBase();
    const beforeDelete = {
      revision: "body:6",
      content: "Delta paragraph. B6x",
    };
    const afterDelete = { revision: "body:7", content: "Delta paragraph." };
    tracker.edited(afterDelete.content);
    tracker.saved({
      saved: afterDelete,
      sentContent: afterDelete.content,
      authoredOn: beforeDelete,
    });
    // Tab B retyped B6x via Yjs after seeing Tab A's deletion.
    tracker.observed("Delta paragraph. B6x", afterDelete);
    expect(tracker.base(afterDelete)).toEqual(afterDelete);
  });

  it("keeps the held base across multiple acknowledgements while an unseen agent edit is still absent", () => {
    const tracker = createAuthoredContentBase();
    const base1 = { revision: "body:1", content: "red fox over the hill" };
    const saved3 = { revision: "body:3", content: "red dog over the hill a" };
    const saved4 = { revision: "body:4", content: "red dog over the hill ab" };
    const saved5 = { revision: "body:5", content: "red dog over the hill abc" };
    tracker.edited("red fox over the hill a");
    tracker.saved({
      saved: saved3,
      sentContent: "red fox over the hill a",
      authoredOn: base1,
    });
    expect(tracker.base(saved3)).toEqual(base1);

    tracker.edited("red fox over the hill ab");
    tracker.saved({
      saved: saved4,
      sentContent: "red fox over the hill ab",
      authoredOn: base1,
    });
    expect(tracker.base(saved4)).toEqual(base1);

    tracker.edited("red fox over the hill abc");
    tracker.saved({
      saved: saved5,
      sentContent: "red fox over the hill abc",
      authoredOn: base1,
    });
    expect(tracker.base(saved5)).toEqual(base1);

    // Base advances only once the editor actually holds the agent's edit.
    tracker.observed("red dog over the hill abc", saved5);
    expect(tracker.base(saved5)).toEqual(saved5);
  });

  it("does not release an unseen agent deletion when a peer appends text in Yjs", () => {
    const tracker = createAuthoredContentBase();
    const base1 = { revision: "body:1", content: "red fox" };
    const agentDeleted = { revision: "body:2", content: "red" };
    tracker.edited("red fox");
    tracker.adopted(agentDeleted, base1);
    expect(tracker.base(agentDeleted)).toEqual(base1);

    // A peer who also has not seen the agent's deletion appends "!" in Yjs.
    tracker.observed("red fox!", agentDeleted);
    expect(tracker.base(agentDeleted)).toEqual(base1);

    // Only once the deletion reaches the editor does the base move on.
    tracker.observed("red", agentDeleted);
    expect(tracker.base(agentDeleted)).toEqual(agentDeleted);
  });

  it("keeps the original held base across repeated poll adoptions before the editor holds the agent edits", () => {
    const tracker = createAuthoredContentBase();
    const base1 = { revision: "body:1", content: "Red\nGreen\nBlue" };
    const agent1 = { revision: "body:2", content: "Red\nGreen AGENT1\nBlue" };
    const agent2 = {
      revision: "body:3",
      content: "Red\nGreen AGENT1\nBlue AGENT2",
    };
    tracker.edited(base1.content);
    tracker.adopted(agent1, base1);
    expect(tracker.base(agent1)).toEqual(base1);

    // Even if a second poll passes `agent1` (lastSaved) instead of `base1`,
    // the tracker preserves `base1` until the editor holds the agent edits.
    tracker.adopted(agent2, agent1);
    expect(tracker.base(agent2)).toEqual(base1);

    tracker.observed(agent2.content, agent2);
    expect(tracker.base(agent2)).toEqual(agent2);
  });
});
