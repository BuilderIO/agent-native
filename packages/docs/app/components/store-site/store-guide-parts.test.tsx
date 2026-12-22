// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { Credits } from "./store-guide-parts";
import { InterfaceGallery } from "./store-interface-gallery";

afterEach(cleanup);

it("links each credited work and its license", () => {
  const view = render(
    <Credits
      items={[
        { text: "Heath: Kees, CC BY 4.0", href: "/photo", license: "/by-4" },
        { text: "Clips were trimmed." },
      ]}
    />,
  );
  expect(view.getAllByRole("listitem").map((item) => item.textContent)).toEqual(
    ["Heath: Kees, CC BY 4.0 · License", "Clips were trimmed."],
  );
  expect(
    view.getAllByRole("link").map((item) => item.getAttribute("href")),
  ).toEqual(["/photo", "/by-4"]);
});

it("credits a picture’s author instead of calling it a publisher screenshot", () => {
  const credit = { text: "Kees, CC BY-SA 4.0", href: "/photo", license: "/by" };
  const slide = { src: "/a.webp", alt: "A heath", caption: "A heath." };
  const view = render(
    <InterfaceGallery slides={[{ ...slide, source: "/photo", credit }]} />,
  );
  expect(view.queryByText("Publisher screenshot")).toBeNull();
  expect(
    view.getByRole("link", { name: "Kees, CC BY-SA 4.0" }).getAttribute("href"),
  ).toBe("/photo");
  expect(view.getByRole("link", { name: "License" })).toBeTruthy();
});
