import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { expect, it } from "vitest";

import { needsCredit, pictureCredit } from "./picture-credits";
import { studyPictures, withStudyPictures } from "./study-pictures";
import { creditParts, fullCredits, works } from "./works";

it("keeps a picture's credit when its address gets a version", () => {
  const kdenlive = "/store-preview/guides/kdenlive/main-kdenlive.webp";
  // oracle-change: Credits are short: the author and the license, both linked.
  expect(pictureCredit(kdenlive)?.credits).toEqual([works.fjords]);
  expect(pictureCredit(kdenlive + "?v=2")).toBe(pictureCredit(kdenlive));
  expect(needsCredit(kdenlive + "?v=2")).toBe(true);
  // DBeaver's credit belongs to one version of its picture.
  const dbeaver = "/store-preview/apps/dbeaver.webp";
  expect(pictureCredit(dbeaver + "?v=0d06dbc19cd9")?.credits).toEqual([
    works.airlines,
  ]);
  expect(pictureCredit(dbeaver)).toBeUndefined();
});

it("leaves the other app's source off a picture taken out of its pair", () => {
  const { placed } = studyPictures("cursor", [{ id: "zed", name: "Zed" }]);
  const sources = (id: string) =>
    (placed.get(id) ?? []).flatMap(({ credits = [] }) =>
      credits.flatMap((part) => (typeof part === "string" ? [] : [part.text])),
    );
  expect(sources("zed")).toEqual(["Zed"]);
  expect(new Set(sources("original"))).toEqual(new Set(["Cursor"]));
});

it("credits a picture once when its study credits the same work", () => {
  const slide = { src: "/color.webp", alt: "Color", credit: works.fjords };
  const study = (credits: ReturnType<typeof creditParts>) =>
    withStudyPictures([slide], [{ ...slide, credits }]).at(0)?.credits;
  const both = creditParts([works.fjords, works.macleod]);
  expect(study(creditParts([works.fjords]))).toBeUndefined();
  expect(study(both)).toEqual(both);
  expect(study(["Example data."])).toEqual(["Example data."]);
});

it("lists the source and license of every short credit in the full credits", () => {
  const list = readFileSync(
    resolve(import.meta.dirname, "../../../../public" + fullCredits),
    "utf8",
  );
  const licenses = Object.values(works).flatMap((work) =>
    "license" in work ? [work.license.href] : [],
  );
  for (const href of licenses) expect(list).toContain(href);
  for (const work of Object.values(works)) {
    expect(work.text.length).toBeLessThan(80);
    expect(list).toContain(work.href);
  }
});
