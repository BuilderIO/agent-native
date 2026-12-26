// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { ImageRow } from "./store-image-row";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

const image = (label: string) => ({
  label,
  src: `/store-preview/guides/${label}.webp`,
  alt: label,
});

it("stacks the pictures beside a workflow on phones and pairs them from there up", () => {
  // Only a finished build has the smaller copies a browser picks from.
  vi.stubEnv("PROD", true);
  const view = render(<ImageRow beside images={[image("a"), image("b")]} />);
  const picture = view.getByAltText("a");
  const row = picture.closest("figure")?.parentElement;
  expect(row?.classList.contains("sm:grid-cols-2")).toBe(true);
  expect(row?.classList.contains("grid-cols-2")).toBe(false);
  // A stacked picture is as wide as the page, so phones load it at that size.
  expect(picture.getAttribute("sizes")).toBe(
    "(min-width: 1280px) 400px, (min-width: 640px) 46vw, 92vw",
  );
});
