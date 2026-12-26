import { expect, it } from "vitest";

import { needsCredit, pictureCredit } from "./picture-credits";
import { studyPictures } from "./study-pictures";

it("keeps a picture's credit when its address gets a version", () => {
  const kdenlive = "/store-preview/guides/kdenlive/main-kdenlive.webp";
  expect(pictureCredit(kdenlive)?.suffix).toContain("anotherview");
  expect(pictureCredit(kdenlive + "?v=2")).toBe(pictureCredit(kdenlive));
  expect(needsCredit(kdenlive + "?v=2")).toBe(true);
  // DBeaver's credit belongs to one version of its picture.
  const dbeaver = "/store-preview/apps/dbeaver.webp";
  expect(pictureCredit(dbeaver + "?v=0d06dbc19cd9")?.maker).toContain(
    "Postgres Professional",
  );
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
