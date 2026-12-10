// @vitest-environment jsdom
// oracle-change: beta apps are unlabeled and the explicit status prop is gone.

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AppStatusBadge } from "./app-status-badge";

afterEach(() => {
  cleanup();
});

describe("AppStatusBadge", () => {
  it.each(["clips", "design"])("renders nothing for beta app %s", (appId) => {
    const { container } = render(<AppStatusBadge appId={appId} />);

    expect(container.innerHTML).toBe("");
  });

  it("renders the shadcn badge, inverted against the page surface", () => {
    render(<AppStatusBadge appId="slides" />);

    const badge = screen.getByText("alpha");
    expect(badge.dataset.slot).toBe("badge");
    expect(badge.className).toContain("bg-primary");
    expect(badge.className).toContain("text-primary-foreground");
    expect(badge.className).toContain("rounded-[6px]");
  });
});
