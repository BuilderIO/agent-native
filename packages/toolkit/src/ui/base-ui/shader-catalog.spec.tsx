// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ShaderCatalog,
  ShaderCatalogItem,
  ShaderCatalogSection,
} from "./shader-catalog.js";

afterEach(cleanup);

describe("ShaderCatalog", () => {
  it("names sections by heading and items by name, marking the selected one", () => {
    const onClick = vi.fn();
    render(
      <ShaderCatalog columns="3">
        <ShaderCatalogSection heading="Presets">
          <ShaderCatalogItem name="Nebula" selected onClick={onClick} />
          <ShaderCatalogItem name="Clouds" />
        </ShaderCatalogSection>
      </ShaderCatalog>,
    );
    expect(screen.getByRole("region", { name: "Presets" })).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "Nebula" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      screen
        .getByRole("button", { name: "Clouds" })
        .getAttribute("aria-pressed"),
    ).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Nebula" }));
    expect(onClick).toHaveBeenCalled();
  });

  it("reports the search query", () => {
    const onQueryChange = vi.fn();
    render(<ShaderCatalog query="" onQueryChange={onQueryChange} />);
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Search shaders" }),
      {
        target: { value: "wave" },
      },
    );
    expect(onQueryChange).toHaveBeenCalledWith("wave");
  });
});
