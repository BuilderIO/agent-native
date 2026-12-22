// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { Credits } from "./store-guide-parts";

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
