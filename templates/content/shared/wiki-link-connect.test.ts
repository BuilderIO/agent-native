import { describe, expect, it } from "vitest";

import { resolveDocumentTextEdits } from "./document-text-edits";
import { connectedWikiLinkEdits } from "./wiki-link-connect";

const pages = new Map([
  ["plan b", "/page/planb"],
  ["daily log", "/page/log"],
]);

function pageHref(key: string): string | null {
  return pages.get(key) ?? null;
}

describe("connectedWikiLinkEdits", () => {
  it("WL-6: connects every greyed link to an arrived page, keeping headings", () => {
    const body = [
      "See [Plan B](/wiki/Plan%20B), [goals](/wiki/plan%20b#Big%20Goals)",
      "and [Plan B](/wiki/Plan%20B) again, [the log](/wiki/Notes%2FDaily%20Log).",
      "",
      "Still waiting: [Someday](/wiki/Someday).",
    ].join("\n");

    const connected = connectedWikiLinkEdits(body, pageHref);

    expect(connected?.links).toBe(4);
    expect(connected?.body).toBe(
      [
        "See [Plan B](/page/planb), [goals](/page/planb#Big%20Goals)",
        "and [Plan B](/page/planb) again, [the log](/page/log).",
        "",
        "Still waiting: [Someday](/wiki/Someday).",
      ].join("\n"),
    );
    const resolved = resolveDocumentTextEdits(body, connected?.edits ?? []);
    expect(resolved.ok && resolved.content).toBe(connected?.body);
    for (const edit of connected?.edits ?? []) {
      expect(body.split(edit.find)).toHaveLength(2);
    }
  });

  it("keeps a heading's encoding, parentheses included", () => {
    expect(
      connectedWikiLinkEdits(
        "[agenda](/wiki/Plan%20B#Agenda%20%28draft%29)",
        pageHref,
      )?.body,
    ).toBe("[agenda](/page/planb#Agenda%20%28draft%29)");
  });

  it("returns null when no greyed link has arrived", () => {
    expect(
      connectedWikiLinkEdits("[Someday](/wiki/Someday) [a](/page/a)", pageHref),
    ).toBeNull();
    expect(connectedWikiLinkEdits("No links.", pageHref)).toBeNull();
  });

  it("leaves the body alone when the address is also written in code", () => {
    expect(
      connectedWikiLinkEdits(
        "[Plan B](/wiki/Plan%20B) and `[x](/wiki/Plan%20B)`",
        pageHref,
      ),
    ).toBeNull();
  });
});
