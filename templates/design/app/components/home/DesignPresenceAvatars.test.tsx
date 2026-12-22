// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DesignPresenceAvatars } from "./DesignPresenceAvatars";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, values?: { count?: number }) =>
    `${key}:${values?.count ?? ""}`,
}));

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const people = ["ada", "bo", "cy", "di", "ed"].map((name) => ({
  email: `${name}@example.test`,
  name: name.toUpperCase(),
}));

describe("DesignPresenceAvatars", () => {
  let container: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("renders nothing when nobody is active", async () => {
    await act(async () => root.render(<DesignPresenceAvatars people={[]} />));
    expect(container.innerHTML).toBe("");
  });

  it("shows three people, an overflow count and a group name", async () => {
    await act(async () =>
      root.render(<DesignPresenceAvatars people={people} />),
    );
    const group = container.querySelector('[role="group"]');
    expect(group?.getAttribute("aria-label")).toBe("home.presenceActive:5");
    const labels = [...container.querySelectorAll("[aria-label]")]
      .filter((el) => el !== group)
      .map((el) => el.getAttribute("aria-label"));
    expect(labels).toEqual(["ADA", "BO", "CY", "presence.overflow:2"]);
  });
});
