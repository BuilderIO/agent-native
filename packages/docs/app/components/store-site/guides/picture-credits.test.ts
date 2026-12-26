import { expect, it } from "vitest";

import { needsCredit, pictureCredit } from "./picture-credits";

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
